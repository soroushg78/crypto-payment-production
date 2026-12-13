package middleware

import (
	"context"
	"net"
	"net/http"
	"strings"

	"wallet-observer/internal/domain"
	"wallet-observer/internal/usecase"
)

type contextKey string

const (
	AdminContextKey   contextKey = "auth_admin"
	SessionContextKey contextKey = "auth_session"
	TokenContextKey   contextKey = "auth_token"
)

// ExtractToken retrieves the session token from Authorization header or Cookie
func ExtractToken(r *http.Request) string {
	// 1. Authorization: Bearer <token>
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		return strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
	}

	// 2. Cookie crypto_admin_session
	if cookie, err := r.Cookie("crypto_admin_session"); err == nil && cookie.Value != "" {
		return strings.TrimSpace(cookie.Value)
	}

	return ""
}

// GetClientIP extracts real client IP even behind proxies/Cloudflare
func GetClientIP(r *http.Request) string {
	if cfIP := r.Header.Get("CF-Connecting-IP"); cfIP != "" {
		return strings.TrimSpace(cfIP)
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		return strings.TrimSpace(parts[0])
	}
	if xri := r.Header.Get("X-Real-IP"); xri != "" {
		return strings.TrimSpace(xri)
	}
	ip := r.RemoteAddr
	if host, _, err := net.SplitHostPort(ip); err == nil {
		return host
	}
	return ip
}

// RequireAuth ensures the request originates from an active, non-revoked admin session
func RequireAuth(authUC *usecase.AuthUseCase) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := ExtractToken(r)
			if token == "" {
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(http.StatusUnauthorized)
				_, _ = w.Write([]byte(`{"error":"احراز هویت الزامی است. لطفاً وارد حساب خود شوید."}`))
				return
			}

			admin, session, err := authUC.ValidateSession(r.Context(), token)
			if err != nil {
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(http.StatusUnauthorized)
				_, _ = w.Write([]byte(`{"error":"نشست شما منقضی شده یا از دستگاه دیگر خارج شده‌اید."}`))
				return
			}

			ctx := context.WithValue(r.Context(), AdminContextKey, admin)
			ctx = context.WithValue(ctx, SessionContextKey, session)
			ctx = context.WithValue(ctx, TokenContextKey, token)

			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// GetAdminFromContext retrieves the authenticated admin from context
func GetAdminFromContext(ctx context.Context) *domain.Admin {
	if a, ok := ctx.Value(AdminContextKey).(*domain.Admin); ok {
		return a
	}
	return nil
}

// GetSessionFromContext retrieves the authenticated session from context
func GetSessionFromContext(ctx context.Context) *domain.AdminSession {
	if s, ok := ctx.Value(SessionContextKey).(*domain.AdminSession); ok {
		return s
	}
	return nil
}

// GetTokenFromContext retrieves raw token string from context
func GetTokenFromContext(ctx context.Context) string {
	if t, ok := ctx.Value(TokenContextKey).(string); ok {
		return t
	}
	return ""
}

