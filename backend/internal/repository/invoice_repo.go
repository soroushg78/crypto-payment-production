package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"wallet-observer/internal/domain"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type InvoiceRepository struct {
	pool      *pgxpool.Pool
	isTestnet bool
}

func NewInvoiceRepository(pool *pgxpool.Pool, isTestnet bool) *InvoiceRepository {
	return &InvoiceRepository{
		pool:      pool,
		isTestnet: isTestnet,
	}
}

func (r *InvoiceRepository) Create(ctx context.Context, inv *domain.Invoice) error {
	query := `
		INSERT INTO invoices (
			invoice_number, user_id, currency_id, network_id,
			amount_usd, crypto_amount, exchange_rate, pay_address, pay_memo,
			status, expires_at, is_testnet, created_at, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
		)
		RETURNING id, created_at, updated_at
	`
	inv.IsTestnet = r.isTestnet
	err := r.pool.QueryRow(ctx, query,
		inv.InvoiceNumber, inv.UserID, inv.CurrencyID, inv.NetworkID,
		inv.AmountUSD, inv.CryptoAmount, inv.ExchangeRate, inv.PayAddress, inv.PayMemo,
		string(inv.Status), inv.ExpiresAt, r.isTestnet, inv.CreatedAt, inv.UpdatedAt,
	).Scan(&inv.ID, &inv.CreatedAt, &inv.UpdatedAt)

	if err != nil {
		return fmt.Errorf("failed to insert invoice: %w", err)
	}
	return nil
}

func (r *InvoiceRepository) GetByID(ctx context.Context, id string) (*domain.Invoice, error) {
	query := `
		SELECT i.id, i.invoice_number, i.user_id, i.currency_id, i.network_id,
		       i.amount_usd, i.crypto_amount, i.exchange_rate, i.pay_address, i.pay_memo,
		       i.status, i.expires_at, i.paid_at, i.is_testnet, i.created_at, i.updated_at,
		       c.symbol, n.name, u.username, u.telegram_id
		FROM invoices i
		LEFT JOIN currencies c ON i.currency_id = c.id
		LEFT JOIN networks n ON i.network_id = n.id
		LEFT JOIN users u ON i.user_id = u.id
		WHERE i.id = $1
	`
	return r.scanInvoice(r.pool.QueryRow(ctx, query, id))
}

func (r *InvoiceRepository) GetByNumber(ctx context.Context, number string) (*domain.Invoice, error) {
	query := `
		SELECT i.id, i.invoice_number, i.user_id, i.currency_id, i.network_id,
		       i.amount_usd, i.crypto_amount, i.exchange_rate, i.pay_address, i.pay_memo,
		       i.status, i.expires_at, i.paid_at, i.is_testnet, i.created_at, i.updated_at,
		       c.symbol, n.name, u.username, u.telegram_id
		FROM invoices i
		LEFT JOIN currencies c ON i.currency_id = c.id
		LEFT JOIN networks n ON i.network_id = n.id
		LEFT JOIN users u ON i.user_id = u.id
		WHERE i.invoice_number = $1
	`
	return r.scanInvoice(r.pool.QueryRow(ctx, query, number))
}

func (r *InvoiceRepository) UpdateStatus(ctx context.Context, id string, status domain.InvoiceStatus, paidAt *time.Time) error {
	query := `
		UPDATE invoices 
		SET status = $1, paid_at = $2, updated_at = NOW() 
		WHERE id = $3
	`
	tag, err := r.pool.Exec(ctx, query, string(status), paidAt, id)
	if err != nil {
		return fmt.Errorf("failed to update invoice status: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *InvoiceRepository) ListPending(ctx context.Context) ([]*domain.Invoice, error) {
	query := `
		SELECT i.id, i.invoice_number, i.user_id, i.currency_id, i.network_id,
		       i.amount_usd, i.crypto_amount, i.exchange_rate, i.pay_address, i.pay_memo,
		       i.status, i.expires_at, i.paid_at, i.is_testnet, i.created_at, i.updated_at,
		       c.symbol, n.name, u.username, u.telegram_id
		FROM invoices i
		LEFT JOIN currencies c ON i.currency_id = c.id
		LEFT JOIN networks n ON i.network_id = n.id
		LEFT JOIN users u ON i.user_id = u.id
		WHERE i.status = 'PENDING' AND i.is_testnet = $1
		ORDER BY i.created_at ASC
	`
	rows, err := r.pool.Query(ctx, query, r.isTestnet)
	if err != nil {
		return nil, fmt.Errorf("failed to list pending invoices: %w", err)
	}
	defer rows.Close()

	var invoices []*domain.Invoice
	for rows.Next() {
		var inv domain.Invoice
		var statusStr string
		var currSymbol, netName, telegramUsername *string
		var telegramID *int64

		err := rows.Scan(
			&inv.ID, &inv.InvoiceNumber, &inv.UserID, &inv.CurrencyID, &inv.NetworkID,
			&inv.AmountUSD, &inv.CryptoAmount, &inv.ExchangeRate, &inv.PayAddress, &inv.PayMemo,
			&statusStr, &inv.ExpiresAt, &inv.PaidAt, &inv.IsTestnet, &inv.CreatedAt, &inv.UpdatedAt,
			&currSymbol, &netName, &telegramUsername, &telegramID,
		)
		if err != nil {
			return nil, err
		}

		inv.Status = domain.InvoiceStatus(statusStr)
		if currSymbol != nil {
			inv.CurrencySymbol = *currSymbol
		}
		if netName != nil {
			inv.NetworkName = *netName
		}
		if telegramUsername != nil {
			inv.TelegramUsername = *telegramUsername
		}
		if telegramID != nil {
			inv.TelegramID = telegramID
		}
		invoices = append(invoices, &inv)
	}
	return invoices, nil
}

func (r *InvoiceRepository) scanInvoice(row pgx.Row) (*domain.Invoice, error) {
	var inv domain.Invoice
	var statusStr string
	var currSymbol, netName, telegramUsername *string
	var telegramID *int64

	err := row.Scan(
		&inv.ID, &inv.InvoiceNumber, &inv.UserID, &inv.CurrencyID, &inv.NetworkID,
		&inv.AmountUSD, &inv.CryptoAmount, &inv.ExchangeRate, &inv.PayAddress, &inv.PayMemo,
		&statusStr, &inv.ExpiresAt, &inv.PaidAt, &inv.IsTestnet, &inv.CreatedAt, &inv.UpdatedAt,
		&currSymbol, &netName, &telegramUsername, &telegramID,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("scan invoice error: %w", err)
	}

	inv.Status = domain.InvoiceStatus(statusStr)
	if currSymbol != nil {
		inv.CurrencySymbol = *currSymbol
	}
	if netName != nil {
		inv.NetworkName = *netName
	}
	if telegramUsername != nil {
		inv.TelegramUsername = *telegramUsername
	}
	if telegramID != nil {
		inv.TelegramID = telegramID
	}
	return &inv, nil
}

// ListAll returns all invoices ordered by created_at DESC with limit filtered by environment
func (r *InvoiceRepository) ListAll(ctx context.Context, limit int) ([]*domain.Invoice, error) {
	if limit <= 0 || limit > 200 {
		limit = 100
	}
	query := `
		SELECT i.id, i.invoice_number, i.user_id, i.currency_id, i.network_id,
		       i.amount_usd, i.crypto_amount, i.exchange_rate, i.pay_address, i.pay_memo,
		       i.status, i.expires_at, i.paid_at, i.is_testnet, i.created_at, i.updated_at,
		       c.symbol, n.name, u.username, u.telegram_id
		FROM invoices i
		LEFT JOIN currencies c ON i.currency_id = c.id
		LEFT JOIN networks n ON i.network_id = n.id
		LEFT JOIN users u ON i.user_id = u.id
		WHERE i.is_testnet = $1
		ORDER BY i.created_at DESC
		LIMIT $2
	`
	rows, err := r.pool.Query(ctx, query, r.isTestnet, limit)
	if err != nil {
		return nil, fmt.Errorf("failed to list all invoices: %w", err)
	}
	defer rows.Close()

	var invoices []*domain.Invoice
	for rows.Next() {
		var inv domain.Invoice
		var statusStr string
		var currSymbol, netName, telegramUsername *string
		var telegramID *int64

		err := rows.Scan(
			&inv.ID, &inv.InvoiceNumber, &inv.UserID, &inv.CurrencyID, &inv.NetworkID,
			&inv.AmountUSD, &inv.CryptoAmount, &inv.ExchangeRate, &inv.PayAddress, &inv.PayMemo,
			&statusStr, &inv.ExpiresAt, &inv.PaidAt, &inv.IsTestnet, &inv.CreatedAt, &inv.UpdatedAt,
			&currSymbol, &netName, &telegramUsername, &telegramID,
		)
		if err != nil {
			return nil, err
		}

		inv.Status = domain.InvoiceStatus(statusStr)
		if currSymbol != nil {
			inv.CurrencySymbol = *currSymbol
		}
		if netName != nil {
			inv.NetworkName = *netName
		}
		if telegramUsername != nil {
			inv.TelegramUsername = *telegramUsername
		}
		if telegramID != nil {
			inv.TelegramID = telegramID
		}
		invoices = append(invoices, &inv)
	}
	return invoices, nil
}

// MarkPaidByAddress updates any pending invoice for a given pay_address to PAID
func (r *InvoiceRepository) MarkPaidByAddress(ctx context.Context, address string) error {
	now := time.Now()
	query := `
		UPDATE invoices
		SET status = 'PAID', paid_at = $1, updated_at = $1
		WHERE pay_address ILIKE $2 AND status = 'PENDING' AND is_testnet = $3
	`
	_, err := r.pool.Exec(ctx, query, now, address, r.isTestnet)
	return err
}
