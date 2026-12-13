package repository

import (
	"context"
	"errors"
	"fmt"

	"wallet-observer/internal/domain"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AdminSessionRepository struct {
	pool *pgxpool.Pool
}

func NewAdminSessionRepository(pool *pgxpool.Pool) *AdminSessionRepository {
	return &AdminSessionRepository{pool: pool}
}

func (r *AdminSessionRepository) Create(ctx context.Context, s *domain.AdminSession) error {
	query := `
		INSERT INTO admin_sessions (admin_id, token_hash, ip_address, user_agent, device_name, is_revoked, created_at, last_active_at, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id
	`
	return r.pool.QueryRow(ctx, query,
		s.AdminID,
		s.TokenHash,
		s.IPAddress,
		s.UserAgent,
		s.DeviceName,
		s.IsRevoked,
		s.CreatedAt,
		s.LastActiveAt,
		s.ExpiresAt,
	).Scan(&s.ID)
}

func (r *AdminSessionRepository) GetByTokenHash(ctx context.Context, tokenHash string) (*domain.AdminSession, error) {
	query := `
		SELECT id, admin_id, token_hash, ip_address, user_agent, device_name, is_revoked, created_at, last_active_at, expires_at
		FROM admin_sessions
		WHERE token_hash = $1 AND is_revoked = FALSE AND expires_at > NOW()
	`
	var s domain.AdminSession
	err := r.pool.QueryRow(ctx, query, tokenHash).Scan(
		&s.ID,
		&s.AdminID,
		&s.TokenHash,
		&s.IPAddress,
		&s.UserAgent,
		&s.DeviceName,
		&s.IsRevoked,
		&s.CreatedAt,
		&s.LastActiveAt,
		&s.ExpiresAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("failed to fetch admin session: %w", err)
	}

	return &s, nil
}

func (r *AdminSessionRepository) TouchLastActive(ctx context.Context, sessionID string) error {
	query := `
		UPDATE admin_sessions
		SET last_active_at = NOW()
		WHERE id = $1 AND last_active_at < NOW() - INTERVAL '30 seconds'
	`
	_, err := r.pool.Exec(ctx, query, sessionID)
	return err
}

func (r *AdminSessionRepository) ListByAdminID(ctx context.Context, adminID string) ([]*domain.AdminSession, error) {
	query := `
		SELECT id, admin_id, token_hash, ip_address, user_agent, device_name, is_revoked, created_at, last_active_at, expires_at
		FROM admin_sessions
		WHERE admin_id = $1 AND is_revoked = FALSE AND expires_at > NOW()
		ORDER BY last_active_at DESC
	`
	rows, err := r.pool.Query(ctx, query, adminID)
	if err != nil {
		return nil, fmt.Errorf("failed to list admin sessions: %w", err)
	}
	defer rows.Close()

	var sessions []*domain.AdminSession
	for rows.Next() {
		var s domain.AdminSession
		if err := rows.Scan(
			&s.ID,
			&s.AdminID,
			&s.TokenHash,
			&s.IPAddress,
			&s.UserAgent,
			&s.DeviceName,
			&s.IsRevoked,
			&s.CreatedAt,
			&s.LastActiveAt,
			&s.ExpiresAt,
		); err != nil {
			return nil, fmt.Errorf("failed to scan session row: %w", err)
		}
		sessions = append(sessions, &s)
	}

	return sessions, nil
}

func (r *AdminSessionRepository) RevokeByID(ctx context.Context, sessionID string, adminID string) error {
	query := `
		UPDATE admin_sessions
		SET is_revoked = TRUE
		WHERE id = $1 AND admin_id = $2
	`
	cmd, err := r.pool.Exec(ctx, query, sessionID, adminID)
	if err != nil {
		return err
	}
	if cmd.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *AdminSessionRepository) RevokeOthers(ctx context.Context, adminID string, currentSessionID string) (int64, error) {
	query := `
		UPDATE admin_sessions
		SET is_revoked = TRUE
		WHERE admin_id = $1 AND id != $2 AND is_revoked = FALSE
	`
	cmd, err := r.pool.Exec(ctx, query, adminID, currentSessionID)
	if err != nil {
		return 0, err
	}
	return cmd.RowsAffected(), nil
}

func (r *AdminSessionRepository) RevokeAll(ctx context.Context, adminID string) error {
	query := `
		UPDATE admin_sessions
		SET is_revoked = TRUE
		WHERE admin_id = $1 AND is_revoked = FALSE
	`
	_, err := r.pool.Exec(ctx, query, adminID)
	return err
}

