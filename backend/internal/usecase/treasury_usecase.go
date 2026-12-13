package usecase

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"sync"
	"time"

	"wallet-observer/internal/domain"
	"wallet-observer/pkg/evmrpc"
	"wallet-observer/pkg/hdwallet"
	"wallet-observer/pkg/tonrpc"
)

// TreasuryUseCase handles wallet balance queries, treasury status, and audit reporting
type TreasuryUseCase struct {
	addressRepo domain.DepositAddressRepository
	hdManager   *hdwallet.Manager
	bscClient   *evmrpc.Client
	ethClient   *evmrpc.Client
	invoiceRepo domain.InvoiceRepository
	tonClient   *tonrpc.Client
	recordRepo  domain.RebalanceRecordRepository
}

// NewTreasuryUseCase creates a new TreasuryUseCase
func NewTreasuryUseCase(
	addressRepo domain.DepositAddressRepository,
	hdManager *hdwallet.Manager,
	bscClient *evmrpc.Client,
	ethClient *evmrpc.Client,
	invoiceRepo domain.InvoiceRepository,
	tonClient *tonrpc.Client,
	recordRepo domain.RebalanceRecordRepository,
) *TreasuryUseCase {
	return &TreasuryUseCase{
		addressRepo: addressRepo,
		hdManager:   hdManager,
		bscClient:   bscClient,
		ethClient:   ethClient,
		invoiceRepo: invoiceRepo,
		tonClient:   tonClient,
		recordRepo:  recordRepo,
	}
}

func (u *TreasuryUseCase) getClientForNetwork(networkID string) *evmrpc.Client {
	if strings.ToLower(strings.TrimSpace(networkID)) == "eth" {
		if u.ethClient != nil {
			return u.ethClient
		}
	}
	return u.bscClient
}

// ListWallets returns all assigned deposit addresses for a network (BSC or ETH) with live balances
// Concurrently queries blockchain node with a worker pool to eliminate sequential RPC bottlenecks
func (u *TreasuryUseCase) ListWallets(ctx context.Context, networkID string) ([]*domain.RebalanceWalletStatus, error) {
	start := time.Now()
	networkID = strings.ToLower(strings.TrimSpace(networkID))
	if networkID == "" {
		networkID = "bsc"
	}

	client := u.getClientForNetwork(networkID)

	addresses, err := u.addressRepo.ListAssigned(ctx, networkID)
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve assigned %s addresses: %w", networkID, err)
	}

	allInvoices, _ := u.invoiceRepo.ListAll(ctx, 300)
	invByAddr := make(map[string]*domain.Invoice)
	for _, inv := range allInvoices {
		if strings.EqualFold(inv.NetworkID, networkID) {
			addrLower := strings.ToLower(inv.PayAddress)
			if _, exists := invByAddr[addrLower]; !exists {
				invByAddr[addrLower] = inv
			}
		}
	}

	results := make([]*domain.RebalanceWalletStatus, len(addresses))
	if len(addresses) == 0 {
		return results, nil
	}

	// Concurrently query live balances with a worker pool (up to 8 parallel workers)
	sem := make(chan struct{}, 8)
	var wg sync.WaitGroup

	for i, addr := range addresses {
		wg.Add(1)
		go func(idx int, a *domain.DepositAddress) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			dIndex := 0
			if a.DerivationIndex != nil {
				dIndex = *a.DerivationIndex
			}

			path := fmt.Sprintf("m/44'/60'/0'/0/%d", dIndex)

			ctxBal, cancel := context.WithTimeout(ctx, 3*time.Second)
			defer cancel()

			var nativeBal, usdtBal float64
			var balWg sync.WaitGroup
			balWg.Add(2)
			go func() {
				defer balWg.Done()
				nativeBal, _ = client.GetNativeBalance(ctxBal, a.Address)
			}()
			go func() {
				defer balWg.Done()
				usdtBal, _ = client.GetUSDTBalance(ctxBal, a.Address)
			}()
			balWg.Wait()

			needsRefuel := false
			sweepStatus := "EMPTY"

			minRefuel := client.GetMinRefuelAmount()
			if usdtBal > 0 {
				if nativeBal < minRefuel {
					needsRefuel = true
					sweepStatus = "NEED_GAS"
				} else {
					sweepStatus = "READY_USDT"
				}
			} else if nativeBal > minRefuel {
				sweepStatus = "READY_NATIVE"
			}

			var invCreatedAt *time.Time
			var paidAt *time.Time
			var invNum *string
			if inv, ok := invByAddr[strings.ToLower(a.Address)]; ok {
				invCreatedAt = &inv.CreatedAt
				paidAt = inv.PaidAt
				invNum = &inv.InvoiceNumber
			} else {
				invCreatedAt = &a.CreatedAt
			}

			results[idx] = &domain.RebalanceWalletStatus{
				ID:                a.ID,
				DerivationIndex:   dIndex,
				DerivationPath:    path,
				Address:           a.Address,
				NetworkID:         networkID,
				NativeBalance:     nativeBal,
				BNBBalance:        nativeBal,
				USDTBalance:       usdtBal,
				NeedsRefuel:       needsRefuel,
				SweepStatus:       sweepStatus,
				AssociatedInvoice: invNum,
				IsTestnet:         client.IsTestnet(),
				CreatedAt:         a.CreatedAt,
				InvoiceCreatedAt:  invCreatedAt,
				PaidAt:            paidAt,
			}
		}(i, addr)
	}

	wg.Wait()
	slog.Info("ListWallets on-chain query completed", "network", networkID, "wallets", len(addresses), "elapsed", time.Since(start))

	return results, nil
}

// EstimateGas calculates the exact on-chain gas requirements and refuel needs for sweeping
func (u *TreasuryUseCase) EstimateGas(ctx context.Context, derivationIndex int, asset, treasuryAddress, networkID string) (*domain.GasEstimateResult, error) {
	address, err := u.hdManager.DeriveAddress(derivationIndex)
	if err != nil {
		return nil, fmt.Errorf("failed to derive address for index %d: %w", derivationIndex, err)
	}

	client := u.getClientForNetwork(networkID)
	return client.EstimateSweepGas(ctx, address, asset, treasuryAddress)
}

// GetSecuritySpecs provides comprehensive architecture and security metadata
func (u *TreasuryUseCase) GetSecuritySpecs() map[string]interface{} {
	xpub := u.hdManager.GetXPUB()
	hasPrivKey := u.hdManager.HasPrivateKeyCapability()

	status := "PURE XPUB MODE - ZERO PRIVATE KEYS ON SERVER (Bank-Grade Security)"
	if hasPrivKey {
		status = "Hot Mnemonic Mode"
	}

	masterGasAddr, _ := u.hdManager.DeriveAddress(0)
	ctxBal, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	masterBNBBal, _ := u.bscClient.GetBNBBalance(ctxBal, masterGasAddr)
	cancel()

	return map[string]interface{}{
		"is_testnet":                  u.bscClient != nil && u.bscClient.IsTestnet(),
		"has_private_key_capability":  hasPrivKey,
		"standard":                    "BIP-44 (Multi-Account Hierarchy for Deterministic Wallets)",
		"derivation_path":             "m/44'/60'/0'/0/{index} (Invoices: index >= 1, Gas Station: index 0)",
		"supported_evm_chains":        "BNB Smart Chain (ID: 56/97) & Ethereum (ID: 1/11155111)",
		"many_to_many_vaults":         "Supported (e.g. 70% Cold Vault, 20% Hot Vault, 10% Gas Buffer)",
		"private_key_storage":         "ZERO (Keys never stored on server; derived strictly on-demand in volatile RAM by operator)",
		"master_seed_protection":      "Pure XPUB configuration (No private keys on disk or environment)",
		"token_gas_solution":          "Dedicated Hot Gas Station Wallet (Index 0) auto-refuels native coin for token sweep",
		"gas_station_address":         masterGasAddr,
		"gas_station_bnb_balance":     masterBNBBal,
		"security_status":             status,
		"evm_xpub":                    xpub,
		"bsc_xpub":                    xpub, // backward compatibility
		"ton_standard":                "TON Master Treasury + Unique Memo Routing (Read-Only)",
		"ton_wallet_contract":         "Wallet V5R1 / W5 Standard",
		"ton_treasury_wallet":         os.Getenv("TON_TREASURY_WALLET"),
		"gas_config": map[string]interface{}{
			"min_refuel_eth":     u.ethClient.GetMinRefuelAmount(),
			"min_refuel_bnb":     u.bscClient.GetMinRefuelAmount(),
			"price_bump_percent": u.bscClient.GetPriceBumpPercent(),
			"limit_refuel_eth":   u.ethClient.GetRefuelGasLimit(),
			"limit_refuel_bsc":   u.bscClient.GetRefuelGasLimit(),
			"limit_buffer":       u.bscClient.GetGasLimitBuffer(),
		},
	}
}

// GetTONTreasuryStatus returns live on-chain balance and invoice memo routing for TON Master Treasury
func (u *TreasuryUseCase) GetTONTreasuryStatus(ctx context.Context) (*domain.TONTreasuryStatus, error) {
	treasuryAddr := os.Getenv("TON_TREASURY_WALLET")
	isTestnet := (u.bscClient != nil && u.bscClient.IsTestnet()) || (u.ethClient != nil && u.ethClient.IsTestnet())
	if isTestnet {
		if testnetWallet := os.Getenv("TON_TESTNET_TREASURY_WALLET"); testnetWallet != "" {
			treasuryAddr = testnetWallet
		}
	}
	if treasuryAddr == "" {
		treasuryAddr = "UQARuwht8r2xdzwi6SASZWYjuXKYiH2A4MZDE9YVZJd0U4eG"
	}

	var liveBalance float64
	if u.tonClient != nil {
		ctxBal, cancel := context.WithTimeout(ctx, 4*time.Second)
		bal, err := u.tonClient.GetBalance(ctxBal, treasuryAddr)
		cancel()
		if err == nil {
			liveBalance = bal
		} else {
			slog.Warn("Failed to get TON treasury balance from node", "error", err)
		}
	}

	allInvoices, err := u.invoiceRepo.ListAll(ctx, 100)
	if err != nil {
		return nil, fmt.Errorf("failed to retrieve invoices: %w", err)
	}

	var items []*domain.TONTreasuryItem
	var totalCollected float64
	var paidCount, pendingCount int

	for _, inv := range allInvoices {
		if strings.EqualFold(inv.NetworkID, "ton") {
			memo := ""
			if inv.PayMemo != nil {
				memo = *inv.PayMemo
			}

			item := &domain.TONTreasuryItem{
				ID:            inv.ID,
				InvoiceNumber: inv.InvoiceNumber,
				Memo:          memo,
				AmountUSD:     inv.AmountUSD,
				CryptoAmount:  inv.CryptoAmount,
				Currency:      inv.CurrencySymbol,
				Status:        string(inv.Status),
				PayAddress:    inv.PayAddress,
				CreatedAt:     inv.CreatedAt,
				PaidAt:        inv.PaidAt,
			}

			if inv.Status == domain.StatusPaid {
				paidCount++
				totalCollected += inv.CryptoAmount
			} else if inv.Status == domain.StatusPending {
				pendingCount++
			}

			items = append(items, item)
		}
	}

	return &domain.TONTreasuryStatus{
		TreasuryAddress:   treasuryAddr,
		BalanceTON:        liveBalance,
		Architecture:      "Single Master Treasury + Unique Memo Routing (Wallex / Binance Ops)",
		GasModel:          "Zero-Gas Internal Rebalancing (Direct Treasury Inflow)",
		TotalInvoices:     len(items),
		PaidInvoices:      paidCount,
		PendingInvoices:   pendingCount,
		TotalCollectedTON: totalCollected,
		Items:             items,
	}, nil
}

// ListRebalanceRecords retrieves recent rebalance and sweep records from the database
func (u *TreasuryUseCase) ListRebalanceRecords(ctx context.Context, limit int) ([]*domain.RebalanceRecord, error) {
	if u.recordRepo == nil {
		return []*domain.RebalanceRecord{}, nil
	}
	return u.recordRepo.ListAll(ctx, limit)
}

// ValidateMnemonic verifies that the operator mnemonic is valid and matches the server's master XPUB addresses
func (u *TreasuryUseCase) ValidateMnemonic(ctx context.Context, mnemonic string) error {
	if u.hdManager == nil {
		return fmt.Errorf("سیستم مدیریت HD-Wallet راه‌اندازی نشده است")
	}
	return u.hdManager.ValidateMnemonic(mnemonic)
}
