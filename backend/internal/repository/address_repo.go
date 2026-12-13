package repository

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"time"

	"wallet-observer/internal/domain"
	"wallet-observer/pkg/hdwallet"

	"github.com/jackc/pgx/v5/pgxpool"
)

type DepositAddressRepository struct {
	pool      *pgxpool.Pool
	hdManager *hdwallet.Manager
	isTestnet bool
}

func NewDepositAddressRepository(pool *pgxpool.Pool, hdManager *hdwallet.Manager, isTestnet bool) *DepositAddressRepository {
	return &DepositAddressRepository{
		pool:      pool,
		hdManager: hdManager,
		isTestnet: isTestnet,
	}
}

func (r *DepositAddressRepository) AssignAddress(ctx context.Context, networkID string, userID *string) (*domain.DepositAddress, error) {
	if networkID == "bsc" || networkID == "eth" {
		tx, err := r.pool.Begin(ctx)
		if err != nil {
			return nil, fmt.Errorf("failed to start transaction for address assignment: %w", err)
		}
		defer tx.Rollback(ctx)

		// Acquire transaction-scoped advisory lock to prevent race conditions during sequential index allocation across EVM networks
		_, _ = tx.Exec(ctx, "SELECT pg_advisory_xact_lock(4460)")

		// 1. Calculate next derivation index deterministically across ALL EVM networks (shared counter)
		// Index 0 is strictly reserved for Master Gas Station; user deposit wallets start at index >= 1.
		// By sharing the index pool across BSC and Ethereum, each invoice receives a globally unique address
		// and cross-network address collision is eliminated.
		// Index isolation: testnet derivation indexes start at 1 separately from mainnet!
		var nextIndex int
		err = tx.QueryRow(ctx, "SELECT COALESCE(MAX(derivation_index), 0) + 1 FROM deposit_addresses WHERE derivation_index > 0 AND is_testnet = $1", r.isTestnet).Scan(&nextIndex)
		if err != nil || nextIndex < 1 {
			nextIndex = 1
		}

		// 2. Derive unique EVM address at index (m/44'/60'/0'/0/{index}) - Standard for both BSC and ETH
		evmAddress, err := r.hdManager.DeriveAddress(nextIndex)
		if err != nil {
			return nil, fmt.Errorf("failed to derive %s address at index %d: %w", networkID, nextIndex, err)
		}

		addr := &domain.DepositAddress{
			UserID:          userID,
			NetworkID:       networkID,
			Address:         evmAddress,
			DerivationIndex: &nextIndex,
			IsAssigned:      true,
			IsTestnet:       r.isTestnet,
			CreatedAt:       time.Now(),
		}

		query := `
			INSERT INTO deposit_addresses (user_id, network_id, address, derivation_index, is_assigned, is_testnet)
			VALUES ($1, $2, $3, $4, true, $5)
			RETURNING id, created_at
		`
		err = tx.QueryRow(ctx, query, userID, networkID, addr.Address, addr.DerivationIndex, r.isTestnet).Scan(&addr.ID, &addr.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to record assigned %s address: %w", networkID, err)
		}

		if err := tx.Commit(ctx); err != nil {
			return nil, fmt.Errorf("failed to commit address assignment: %w", err)
		}

		return addr, nil
	}

	// Default / TON: Single Master Treasury Wallet + Unique Memo
	treasuryWallet := os.Getenv("TON_TREASURY_WALLET")
	if r.isTestnet {
		if testnetWallet := os.Getenv("TON_TESTNET_TREASURY_WALLET"); testnetWallet != "" {
			treasuryWallet = testnetWallet
		}
	}
	if treasuryWallet == "" {
		treasuryWallet = "UQARuwht8r2xdzwi6SASZWYjuXKYiH2A4MZDE9YVZJd0U4eG"
	}
	memoBytes := make([]byte, 4)
	_, _ = rand.Read(memoBytes)
	uniqueMemo := fmt.Sprintf("ORD-%s", hex.EncodeToString(memoBytes))

	addr := &domain.DepositAddress{
		UserID:     userID,
		NetworkID:  networkID,
		Address:    treasuryWallet,
		Memo:       &uniqueMemo,
		IsAssigned: true,
		IsTestnet:  r.isTestnet,
		CreatedAt:  time.Now(),
	}

	query := `
		INSERT INTO deposit_addresses (user_id, network_id, address, memo, is_assigned, is_testnet)
		VALUES ($1, $2, $3, $4, true, $5)
		RETURNING id, created_at
	`
	err := r.pool.QueryRow(ctx, query, userID, networkID, addr.Address, addr.Memo, r.isTestnet).Scan(&addr.ID, &addr.CreatedAt)
	if err != nil {
		return nil, fmt.Errorf("failed to record assigned TON address: %w", err)
	}

	return addr, nil
}

func (r *DepositAddressRepository) ListAssigned(ctx context.Context, networkID string) ([]*domain.DepositAddress, error) {
	query := `
		SELECT id, user_id, network_id, address, memo, derivation_index, is_assigned, is_testnet, created_at
		FROM deposit_addresses
		WHERE network_id = $1 AND is_assigned = true AND is_testnet = $2 AND (derivation_index IS NULL OR derivation_index > 0)
		ORDER BY derivation_index ASC NULLS LAST, created_at DESC
	`
	rows, err := r.pool.Query(ctx, query, networkID, r.isTestnet)
	if err != nil {
		return nil, fmt.Errorf("failed to list assigned deposit addresses: %w", err)
	}
	defer rows.Close()

	var result []*domain.DepositAddress
	for rows.Next() {
		var a domain.DepositAddress
		err := rows.Scan(
			&a.ID,
			&a.UserID,
			&a.NetworkID,
			&a.Address,
			&a.Memo,
			&a.DerivationIndex,
			&a.IsAssigned,
			&a.IsTestnet,
			&a.CreatedAt,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan deposit address: %w", err)
		}
		result = append(result, &a)
	}

	return result, nil
}
