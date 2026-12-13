package domain

import (
	"errors"
	"strings"
	"time"
)

// User represents a customer (from Web or Telegram Bot)
type User struct {
	ID         string    `json:"id"`
	TelegramID *int64    `json:"telegram_id,omitempty"`
	Username   string    `json:"username,omitempty"`
	FirstName  string    `json:"first_name,omitempty"`
	CreatedAt  time.Time `json:"created_at"`
}

// Admin represents a dashboard administrator
type Admin struct {
	ID          string     `json:"id"`
	Username    string     `json:"username"`
	Role        string     `json:"role"`
	TelegramID  *int64     `json:"telegram_id,omitempty"`
	IsActive    bool       `json:"is_active"`
	CreatedAt   time.Time  `json:"created_at"`
	LastLoginAt *time.Time `json:"last_login_at,omitempty"`
}

type LoginInput struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// Validate validates login credentials
func (in *LoginInput) Validate() error {
	if strings.TrimSpace(in.Username) == "" {
		return errors.New("نام کاربری الزامی است")
	}
	if strings.TrimSpace(in.Password) == "" {
		return errors.New("رمز عبور الزامی است")
	}
	if len(in.Password) < 6 {
		return errors.New("رمز عبور باید حداقل ۶ کاراکتر باشد")
	}
	return nil
}

type LoginResponse struct {
	Token     string    `json:"token"`
	Admin     *Admin    `json:"admin"`
	ExpiresAt time.Time `json:"expires_at"`
	ExpiresIn int       `json:"expires_in"` // in seconds: 86400 (24 hours)
}

// AdminSession represents an active login session with device and security metadata
type AdminSession struct {
	ID           string    `json:"id"`
	AdminID      string    `json:"admin_id"`
	TokenHash    string    `json:"-"`
	IPAddress    string    `json:"ip_address"`
	UserAgent    string    `json:"user_agent"`
	DeviceName   string    `json:"device_name"`
	IsRevoked    bool      `json:"is_revoked"`
	CreatedAt    time.Time `json:"created_at"`
	LastActiveAt time.Time `json:"last_active_at"`
	ExpiresAt    time.Time `json:"expires_at"`
	IsCurrent    bool      `json:"is_current,omitempty"`
}

