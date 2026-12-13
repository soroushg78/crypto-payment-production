package usecase

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"wallet-observer/internal/domain"
	"wallet-observer/pkg/evmrpc"
	"wallet-observer/pkg/tonrpc"
)

// SettlementUseCase handles on-chain deposit detection and payment verification
type SettlementUseCase struct {
	invoiceRepo     domain.InvoiceRepository
	transactionRepo domain.ObservedTransactionRepository
	bscClient       *evmrpc.Client
	ethClient       *evmrpc.Client
	tonClient       *tonrpc.Client
}

// NewSettlementUseCase creates a new SettlementUseCase
func NewSettlementUseCase(
	invoiceRepo domain.InvoiceRepository,
	transactionRepo domain.ObservedTransactionRepository,
	bscClient *evmrpc.Client,
	ethClient *evmrpc.Client,
	tonClient *tonrpc.Client,
) *SettlementUseCase {
	return &SettlementUseCase{
		invoiceRepo:     invoiceRepo,
		transactionRepo: transactionRepo,
		bscClient:       bscClient,
		ethClient:       ethClient,
		tonClient:       tonClient,
	}
}

// VerifyOnChainSettlement verifies live on-chain deposit balances and settles pending invoices
func (u *SettlementUseCase) VerifyOnChainSettlement(ctx context.Context, inv *domain.Invoice) {
	if inv == nil || inv.Status != domain.StatusPending {
		return
	}

	isSettled := false

	// 1. EVM on-chain check (BSC or ETH)
	var evmClient *evmrpc.Client
	if inv.NetworkID == "bsc" {
		evmClient = u.bscClient
	} else if inv.NetworkID == "eth" {
		evmClient = u.ethClient
	}

	if evmClient != nil {
		checkCtx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()

		var liveBalance float64
		var err error

		if strings.EqualFold(inv.CurrencySymbol, "BNB") || strings.EqualFold(inv.CurrencySymbol, "ETH") {
			liveBalance, err = evmClient.GetNativeBalance(checkCtx, inv.PayAddress)
		} else if strings.Contains(strings.ToUpper(inv.CurrencySymbol), "USDT") {
			liveBalance, err = evmClient.GetUSDTBalance(checkCtx, inv.PayAddress)
		}

		if err == nil && liveBalance > 0 {
			threshold := inv.CryptoAmount * 0.98
			if threshold <= 0 {
				threshold = 0.000001
			}

			if liveBalance >= threshold {
				now := time.Now()
				if err := u.invoiceRepo.UpdateStatus(ctx, inv.ID, domain.StatusPaid, &now); err == nil {
					inv.Status = domain.StatusPaid
					inv.PaidAt = &now
					isSettled = true
					slog.Info("🎉 Invoice SETTLED on-chain by live balance detector!",
						"invoice", inv.InvoiceNumber,
						"address", inv.PayAddress,
						"network", inv.NetworkID,
						"balance", liveBalance,
						"required", inv.CryptoAmount,
					)

					if u.transactionRepo != nil {
						txHash := fmt.Sprintf("%s-settled-%s-%d", inv.NetworkID, inv.InvoiceNumber, now.Unix())
						_ = u.transactionRepo.RecordTransaction(ctx, &domain.ObservedTransaction{
							InvoiceID:     &inv.ID,
							NetworkID:     inv.NetworkID,
							TxHash:        txHash,
							ToAddress:     inv.PayAddress,
							Amount:        liveBalance,
							Confirmations: 1,
							Status:        "CONFIRMED",
							DetectedAt:    now,
							ConfirmedAt:   &now,
						})
					}
				}
			}
		} else {
			nonce, nonceErr := evmClient.GetNonce(checkCtx, inv.PayAddress)
			if nonceErr == nil && nonce > 0 {
				now := time.Now()
				if err := u.invoiceRepo.UpdateStatus(ctx, inv.ID, domain.StatusPaid, &now); err == nil {
					inv.Status = domain.StatusPaid
					inv.PaidAt = &now
					isSettled = true
					slog.Info("🎉 Invoice SETTLED because deposit address was SWEPT (nonce > 0)!",
						"invoice", inv.InvoiceNumber,
						"network", inv.NetworkID,
						"address", inv.PayAddress,
						"nonce", nonce,
					)
				}
			}
		}
	}

	// 2. TON on-chain check
	if !isSettled && inv.NetworkID == "ton" && u.tonClient != nil && inv.PayMemo != nil && *inv.PayMemo != "" {
		checkCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		match, err := u.tonClient.CheckPayment(checkCtx, inv.PayAddress, *inv.PayMemo, inv.CryptoAmount, inv.CreatedAt)
		if err == nil && match != nil {
			now := time.Now()
			if err := u.invoiceRepo.UpdateStatus(ctx, inv.ID, domain.StatusPaid, &now); err == nil {
				inv.Status = domain.StatusPaid
				inv.PaidAt = &now
				slog.Info("🎉 TON Invoice SETTLED on-chain by live memo & amount detector!",
					"invoice", inv.InvoiceNumber,
					"memo", *inv.PayMemo,
					"amount", match.Amount,
					"required", inv.CryptoAmount,
					"tx_hash", match.TxHash,
					"from", match.FromAddress,
				)

				if u.transactionRepo != nil {
					_ = u.transactionRepo.RecordTransaction(ctx, &domain.ObservedTransaction{
						InvoiceID:     &inv.ID,
						NetworkID:     "ton",
						TxHash:        match.TxHash,
						ToAddress:     inv.PayAddress,
						Amount:        match.Amount,
						Memo:          inv.PayMemo,
						Confirmations: 1,
						Status:        "CONFIRMED",
						DetectedAt:    match.Timestamp,
						ConfirmedAt:   &now,
					})
				}
			}
		} else if err != nil {
			slog.Warn("TON on-chain check error", "memo", *inv.PayMemo, "address", inv.PayAddress, "err", err)
		}
	}

	// 3. If not settled and past expiration time, mark as expired
	if !isSettled && time.Now().After(inv.ExpiresAt) {
		_ = u.invoiceRepo.UpdateStatus(ctx, inv.ID, domain.StatusExpired, nil)
		inv.Status = domain.StatusExpired
	}
}

// StartBackgroundObserver starts a background loop to verify pending invoices on-chain periodically
func (u *SettlementUseCase) StartBackgroundObserver(ctx context.Context, interval time.Duration) {
	ticker := time.NewTicker(interval)
	go func() {
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				pending, err := u.invoiceRepo.ListPending(ctx)
				if err != nil {
					continue
				}
				for _, inv := range pending {
					u.VerifyOnChainSettlement(ctx, inv)
				}
			}
		}
	}()
	slog.Info("🚀 Background payment observer started (BSC, ETH & TON)", "interval", interval.String())
}
