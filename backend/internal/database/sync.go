package database

import (
	"context"
	"fmt"
	"log/slog"

	"wallet-observer/internal/config"

	"github.com/jackc/pgx/v5/pgxpool"
)

// SyncNetworkMode synchronizes RPC endpoints and token contracts based on IS_TESTNET and environment variables
func SyncNetworkMode(ctx context.Context, pool *pgxpool.Pool, isTestnet bool) error {
	bscRPC := config.GetBSCRPCEndpoint(isTestnet)
	ethRPC := config.GetETHRPCEndpoint(isTestnet)
	tonEndpoint := config.GetTONEndpoint(isTestnet)
	bscUSDT := config.GetUSDTContract("bsc", isTestnet)
	ethUSDT := config.GetUSDTContract("eth", isTestnet)

	query := `
		UPDATE networks SET is_testnet = $1, rpc_endpoint = $2 WHERE id = 'bsc';
		UPDATE networks SET is_testnet = $1, rpc_endpoint = $3 WHERE id = 'ton';
		UPDATE networks SET is_testnet = $1, rpc_endpoint = $4 WHERE id = 'eth';
		UPDATE currencies SET contract_address = $5 WHERE network_id = 'bsc' AND symbol = 'USDT';
		UPDATE currencies SET contract_address = $6 WHERE network_id = 'eth' AND symbol = 'USDT';
	`

	if _, err := pool.Exec(ctx, query, isTestnet, bscRPC, tonEndpoint, ethRPC, bscUSDT, ethUSDT); err != nil {
		return fmt.Errorf("failed syncing network mode: %w", err)
	}

	if isTestnet {
		slog.Info("Database synced: TESTNET MODE ACTIVE", "bsc_rpc", bscRPC, "eth_rpc", ethRPC, "ton_rpc", tonEndpoint)
	} else {
		slog.Info("Database synced: MAINNET MODE ACTIVE", "bsc_rpc", bscRPC, "eth_rpc", ethRPC, "ton_rpc", tonEndpoint)
	}
	return nil
}
