package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"wallet-observer/internal/domain"

	"golang.org/x/crypto/bcrypt"
)

type AuthUseCase struct {
	adminRepo   domain.AdminRepository
	sessionRepo domain.AdminSessionRepository
}

func NewAuthUseCase(adminRepo domain.AdminRepository, sessionRepo domain.AdminSessionRepository) *AuthUseCase {
	return &AuthUseCase{
		adminRepo:   adminRepo,
		sessionRepo: sessionRepo,
	}
}

func hashToken(token string) string {
	h := sha256.Sum256([]byte(token))
	return hex.EncodeToString(h[:])
}

func parseDeviceName(ua string) string {
	if ua == "" {
		return "دستگاه نامشخص"
	}
	os := "سیستم‌عامل نامشخص"
	browser := "مرورگر نامشخص"

	uaLower := strings.ToLower(ua)

	// OS Detection
	if strings.Contains(uaLower, "windows") {
		os = "Windows"
	} else if strings.Contains(uaLower, "macintosh") || strings.Contains(uaLower, "mac os") {
		os = "macOS"
	} else if strings.Contains(uaLower, "iphone") {
		os = "iPhone"
	} else if strings.Contains(uaLower, "ipad") {
		os = "iPad"
	} else if strings.Contains(uaLower, "android") {
		os = "Android"
	} else if strings.Contains(uaLower, "linux") {
		os = "Linux"
	}

	// Browser Detection
	if strings.Contains(uaLower, "edg/") {
		browser = "Edge"
	} else if strings.Contains(uaLower, "chrome/") && !strings.Contains(uaLower, "chromium") {
		browser = "Chrome"
	} else if strings.Contains(uaLower, "firefox/") {
		browser = "Firefox"
	} else if strings.Contains(uaLower, "safari/") && !strings.Contains(uaLower, "chrome") {
		browser = "Safari"
	} else if strings.Contains(uaLower, "opr/") || strings.Contains(uaLower, "opera") {
		browser = "Opera"
	}

	return fmt.Sprintf("%s روی %s", browser, os)
}

// Login validates admin credentials, generates a cryptographically secure token, and registers a stateful session in DB
func (u *AuthUseCase) Login(ctx context.Context, input domain.LoginInput, ip, userAgent string) (*domain.LoginResponse, error) {
	username := strings.TrimSpace(input.Username)
	if username == "" || input.Password == "" {
		return nil, errors.New("نام کاربری و رمز عبور الزامی است")
	}

	admin, passwordHash, err := u.adminRepo.GetByUsername(ctx, username)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil, errors.New("نام کاربری یا رمز عبور اشتباه است")
		}
		return nil, fmt.Errorf("خطا در بررسی مشخصات: %w", err)
	}

	if !admin.IsActive {
		return nil, errors.New("این حساب کاربری غیرفعال شده است")
	}

	// Compare bcrypt hash
	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(input.Password)); err != nil {
		slog.Warn("Failed admin login attempt", "username", username)
		return nil, errors.New("نام کاربری یا رمز عبور اشتباه است")
	}

	// Update last login timestamp in admins table
	_ = u.adminRepo.UpdateLastLogin(ctx, admin.ID)

	// Generate secure session token with 24-hour expiration
	tokenBytes := make([]byte, 32)
	_, _ = rand.Read(tokenBytes)
	sessionToken := fmt.Sprintf("adm_tok_%s", hex.EncodeToString(tokenBytes))
	tokenHash := hashToken(sessionToken)
	expiresAt := time.Now().Add(24 * time.Hour)

	deviceName := parseDeviceName(userAgent)

	// Persist active session in database
	session := &domain.AdminSession{
		AdminID:      admin.ID,
		TokenHash:    tokenHash,
		IPAddress:    ip,
		UserAgent:    userAgent,
		DeviceName:   deviceName,
		IsRevoked:    false,
		CreatedAt:    time.Now(),
		LastActiveAt: time.Now(),
		ExpiresAt:    expiresAt,
	}

	if err := u.sessionRepo.Create(ctx, session); err != nil {
		slog.Error("Failed to persist admin session", "error", err)
		return nil, fmt.Errorf("خطا در ثبت نشست کاربری: %w", err)
	}

	slog.Info("Admin logged in successfully",
		"username", admin.Username,
		"ip", ip,
		"device", deviceName,
		"expires_at", expiresAt,
	)

	return &domain.LoginResponse{
		Token:     sessionToken,
		Admin:     admin,
		ExpiresAt: expiresAt,
		ExpiresIn: 86400, // 24 hours in seconds
	}, nil
}

// ValidateSession verifies if the provided token exists, is not revoked, and is not expired
func (u *AuthUseCase) ValidateSession(ctx context.Context, token string) (*domain.Admin, *domain.AdminSession, error) {
	token = strings.TrimSpace(token)
	if token == "" {
		return nil, nil, errors.New("توکن سشن ارائه نشده است")
	}

	tokenHash := hashToken(token)
	session, err := u.sessionRepo.GetByTokenHash(ctx, tokenHash)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil, nil, errors.New("نشست نامعتبر است، منقضی شده یا باطل گردیده است")
		}
		return nil, nil, fmt.Errorf("خطا در بررسی نشست: %w", err)
	}

	// Throttle touch update to once every 30s
	_ = u.sessionRepo.TouchLastActive(ctx, session.ID)

	admin, err := u.adminRepo.GetByID(ctx, session.AdminID)
	if err != nil {
		return nil, nil, errors.New("حساب ادمین یافت نشد")
	}
	if !admin.IsActive {
		return nil, nil, errors.New("این حساب کاربری غیرفعال شده است")
	}

	return admin, session, nil
}

// ListSessions returns all active, non-expired sessions for this admin, marking the current one
func (u *AuthUseCase) ListSessions(ctx context.Context, adminID string, currentToken string) ([]*domain.AdminSession, error) {
	sessions, err := u.sessionRepo.ListByAdminID(ctx, adminID)
	if err != nil {
		return nil, err
	}

	currentHash := hashToken(strings.TrimSpace(currentToken))
	for _, s := range sessions {
		if s.TokenHash == currentHash {
			s.IsCurrent = true
		}
	}

	return sessions, nil
}

// RevokeSession revokes a specific session by ID
func (u *AuthUseCase) RevokeSession(ctx context.Context, sessionID string, adminID string) error {
	return u.sessionRepo.RevokeByID(ctx, sessionID, adminID)
}

// TerminateOtherSessions revokes all sessions for the admin except the currently active one
func (u *AuthUseCase) TerminateOtherSessions(ctx context.Context, adminID string, currentToken string) (int64, error) {
	currentHash := hashToken(strings.TrimSpace(currentToken))
	session, err := u.sessionRepo.GetByTokenHash(ctx, currentHash)
	if err != nil {
		return 0, errors.New("نشست فعلی معتبر نیست")
	}

	return u.sessionRepo.RevokeOthers(ctx, adminID, session.ID)
}

// Logout revokes the current session
func (u *AuthUseCase) Logout(ctx context.Context, token string) error {
	currentHash := hashToken(strings.TrimSpace(token))
	session, err := u.sessionRepo.GetByTokenHash(ctx, currentHash)
	if err != nil {
		return nil
	}
	return u.sessionRepo.RevokeByID(ctx, session.ID, session.AdminID)
}
