package handler

import (
	"net/http"

	"wallet-observer/internal/api/middleware"
	"wallet-observer/internal/domain"
	"wallet-observer/internal/usecase"
)

type AuthHandler struct {
	authUC *usecase.AuthUseCase
}

func NewAuthHandler(authUC *usecase.AuthUseCase) *AuthHandler {
	return &AuthHandler{authUC: authUC}
}

// Login handles POST /api/v1/auth/login
func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req domain.LoginInput
	if err := readJSON(r, &req); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	ip := middleware.GetClientIP(r)
	userAgent := r.UserAgent()

	res, err := h.authUC.Login(r.Context(), req, ip, userAgent)
	if err != nil {
		writeError(w, http.StatusUnauthorized, err.Error())
		return
	}

	// Set 24-hour HTTP cookie for browser session persistence
	http.SetCookie(w, &http.Cookie{
		Name:     "crypto_admin_session",
		Value:    res.Token,
		Path:     "/",
		MaxAge:   86400, // 24 hours in seconds
		Expires:  res.ExpiresAt,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	writeOK(w, res)
}

// ListSessions handles GET /api/v1/auth/sessions (Protected)
func (h *AuthHandler) ListSessions(w http.ResponseWriter, r *http.Request) {
	admin := middleware.GetAdminFromContext(r.Context())
	token := middleware.GetTokenFromContext(r.Context())
	if admin == nil || token == "" {
		writeError(w, http.StatusUnauthorized, "احراز هویت الزامی است")
		return
	}

	sessions, err := h.authUC.ListSessions(r.Context(), admin.ID, token)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeOK(w, sessions)
}

// RevokeSession handles POST /api/v1/auth/sessions/{id}/revoke (Protected)
func (h *AuthHandler) RevokeSession(w http.ResponseWriter, r *http.Request) {
	admin := middleware.GetAdminFromContext(r.Context())
	sessionID := r.PathValue("id")
	if sessionID == "" {
		writeError(w, http.StatusBadRequest, "شناسه نشست الزامی است")
		return
	}

	if err := h.authUC.RevokeSession(r.Context(), sessionID, admin.ID); err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeOK(w, map[string]string{
		"message": "نشست با موفقیت باطل شد",
	})
}

// TerminateOtherSessions handles POST /api/v1/auth/sessions/terminate-others (Protected)
func (h *AuthHandler) TerminateOtherSessions(w http.ResponseWriter, r *http.Request) {
	admin := middleware.GetAdminFromContext(r.Context())
	token := middleware.GetTokenFromContext(r.Context())
	if admin == nil || token == "" {
		writeError(w, http.StatusUnauthorized, "احراز هویت الزامی است")
		return
	}

	count, err := h.authUC.TerminateOtherSessions(r.Context(), admin.ID, token)
	if err != nil {
		writeError(w, http.StatusInternalServerError, err.Error())
		return
	}

	writeOK(w, map[string]interface{}{
		"message":       "تمام نشست‌های دیگر با موفقیت باطل شدند",
		"revoked_count": count,
	})
}

// Logout handles POST /api/v1/auth/logout (Protected)
func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	token := middleware.GetTokenFromContext(r.Context())
	if token != "" {
		_ = h.authUC.Logout(r.Context(), token)
	}

	// Expire cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "crypto_admin_session",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	writeOK(w, map[string]string{
		"message": "خروج با موفقیت انجام شد",
	})
}
