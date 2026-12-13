package usecase

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"wallet-observer/internal/domain"
)

// RebalanceUseCase handles multi-vault many-to-many sweep & batch sweep execution.
// It embeds TreasuryUseCase to inherit wallet balance inspection, gas estimation,
// and audit logging methods with zero code duplication.
type RebalanceUseCase struct {
	*TreasuryUseCase
}

// NewRebalanceUseCase creates a new RebalanceUseCase with embedded Treasury capabilities
func NewRebalanceUseCase(treasuryUC *TreasuryUseCase) *RebalanceUseCase {
	return &RebalanceUseCase{
		TreasuryUseCase: treasuryUC,
	}
}

// ExecuteSweep performs sweeping with support for Multi-Vault Many-to-Many splits
func (u *RebalanceUseCase) ExecuteSweep(ctx context.Context, req domain.SweepRequest) (*domain.SweepResult, error) {
	// 1. Validate Multi-Vault Splits (1 to 5 vaults, sum strictly 100%, integer percentages)
	if err := domain.ValidateVaultSplits(req.VaultSplits); err != nil {
		return nil, fmt.Errorf("خطای اعتبارسنجی مقاصد ریبالانسینگ: %w", err)
	}

	// 2. Validate Operator Mnemonic in Pure XPUB mode or if mnemonic is supplied
	if !u.hdManager.HasPrivateKeyCapability() || strings.TrimSpace(req.Mnemonic) != "" {
		if err := u.hdManager.ValidateMnemonic(req.Mnemonic); err != nil {
			return nil, fmt.Errorf("اعتبارسنجی عبارت بازیابی: %w", err)
		}
	}

	networkID := strings.ToLower(strings.TrimSpace(req.NetworkID))
	if networkID == "" {
		if strings.EqualFold(req.Asset, "ETH") {
			networkID = "eth"
		} else {
			networkID = "bsc"
		}
	}

	client := u.getClientForNetwork(networkID)

	// 1. Derive target address
	address, err := u.hdManager.DeriveAddress(req.DerivationIndex)
	if err != nil {
		return nil, fmt.Errorf("failed to derive address at index %d: %w", req.DerivationIndex, err)
	}

	// 2. Execute sweep sequence via EVM client (supports Multi-Vault splits)
	res, err := client.ExecuteOrSimulateSweep(
		ctx,
		req.DerivationIndex,
		address,
		req.Asset,
		req.TreasuryAddress,
		req.Mnemonic,
		req.VaultSplits,
	)
	if err != nil {
		return nil, err
	}

	// 3. Mark pending invoice as PAID
	if u.invoiceRepo != nil {
		_ = u.invoiceRepo.MarkPaidByAddress(ctx, address)
	}

	// 4. Save audit log record to rebalance_records table
	if u.recordRepo != nil && res != nil {
		idx := req.DerivationIndex
		txHashStr := res.SweepTxHash
		if txHashStr == "" {
			txHashStr = res.RefuelTxHash
		}
		status := "COMPLETED"

		toAddrDesc := res.TreasuryAddress
		if len(res.Splits) > 1 {
			// Save structured JSON with full details (vault_address, label, percentage, amount, tx_hash)
			if splitJson, err := json.Marshal(res.Splits); err == nil {
				toAddrDesc = string(splitJson)
			} else {
				var parts []string
				for i, s := range res.Splits {
					lbl := s.Label
					if strings.TrimSpace(lbl) == "" {
						lbl = fmt.Sprintf("مقصد #%d", i+1)
					}
					parts = append(parts, fmt.Sprintf("%s [%s] (%d%%:%.4f)", lbl, s.VaultAddress, s.Percentage, s.Amount))
				}
				toAddrDesc = fmt.Sprintf("Multi-Vault: %s", strings.Join(parts, ", "))
			}

			// If txHashStr only had 1 hash but splits have distinct hashes, combine them
			var splitHashes []string
			for _, s := range res.Splits {
				if s.TxHash != "" {
					splitHashes = append(splitHashes, s.TxHash)
				}
			}
			if len(splitHashes) > 1 {
				txHashStr = strings.Join(splitHashes, ", ")
			}
		}

		_ = u.recordRepo.Create(ctx, &domain.RebalanceRecord{
			NetworkID:       networkID,
			DerivationIndex: &idx,
			FromAddress:     res.DepositAddress,
			ToAddress:       toAddrDesc,
			Asset:           res.AssetSwept,
			Amount:          res.AmountSwept,
			GasFeeBNB:       res.GasFeeBNB,
			TxHash:          &txHashStr,
			Status:          status,
			IsSimulated:     false,
			CreatedAt:       time.Now(),
		})
	}

	return res, nil
}

// ExecuteBatchSweep sweeps multiple wallets sequentially with Multi-Vault splits (Many-to-Many)
func (u *RebalanceUseCase) ExecuteBatchSweep(ctx context.Context, req domain.BatchSweepRequest) ([]*domain.SweepResult, error) {
	// Validate Multi-Vault Splits (1 to 5 vaults, sum strictly 100%, integer percentages)
	if err := domain.ValidateVaultSplits(req.VaultSplits); err != nil {
		return nil, fmt.Errorf("خطای اعتبارسنجی مقاصد ریبالانسینگ: %w", err)
	}

	// Validate Operator Mnemonic in Pure XPUB mode or if mnemonic is supplied
	if !u.hdManager.HasPrivateKeyCapability() || strings.TrimSpace(req.Mnemonic) != "" {
		if err := u.hdManager.ValidateMnemonic(req.Mnemonic); err != nil {
			return nil, fmt.Errorf("اعتبارسنجی عبارت بازیابی: %w", err)
		}
	}
	networkID := strings.ToLower(strings.TrimSpace(req.NetworkID))
	if networkID == "" {
		if strings.EqualFold(req.Asset, "ETH") {
			networkID = "eth"
		} else {
			networkID = "bsc"
		}
	}

	wallets, err := u.ListWallets(ctx, networkID)
	if err != nil {
		return nil, fmt.Errorf("failed to list wallets for batch sweep on %s: %w", networkID, err)
	}

	targetIndexMap := make(map[int]bool)
	for _, idx := range req.DerivationIndexes {
		targetIndexMap[idx] = true
	}

	client := u.getClientForNetwork(networkID)
	nativeCoin := client.NativeSymbol()

	var results []*domain.SweepResult
	for _, w := range wallets {
		if w.DerivationIndex == 0 {
			continue // skip gas station
		}
		if len(req.DerivationIndexes) > 0 && !targetIndexMap[w.DerivationIndex] {
			continue
		}
		if len(req.DerivationIndexes) == 0 && w.NativeBalance <= 0.0005 && w.USDTBalance <= 0 {
			continue
		}

		asset := req.Asset
		if asset == "" || strings.EqualFold(asset, "ALL") {
			if w.USDTBalance > 0 {
				asset = "USDT"
			} else if w.NativeBalance > 0.0005 {
				asset = nativeCoin
			} else {
				continue
			}
		}

		res, err := u.ExecuteSweep(ctx, domain.SweepRequest{
			NetworkID:       networkID,
			DerivationIndex: w.DerivationIndex,
			Asset:           asset,
			TreasuryAddress: req.TreasuryAddress,
			VaultSplits:     req.VaultSplits,
			RealBroadcast:   req.RealBroadcast,
			Mnemonic:        req.Mnemonic,
		})
		if err != nil {
			slog.Warn("Batch sweep failed for wallet index", "network", networkID, "index", w.DerivationIndex, "error", err)
			continue
		}
		results = append(results, res)
	}

	return results, nil
}
