package usecase

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"log/slog"
	"math"
	"strings"
	"time"

	"wallet-observer/internal/domain"
	"wallet-observer/pkg/oracle"
)

// InvoiceUseCase handles core invoice lifecycle and pricing oracle interactions
type InvoiceUseCase struct {
	invoiceRepo  domain.InvoiceRepository
	currencyRepo domain.CurrencyRepository
	networkRepo  domain.NetworkRepository
	userRepo     domain.UserRepository
	addressRepo  domain.DepositAddressRepository
	priceOracle  *oracle.Client
	settlementUC *SettlementUseCase
}

// NewInvoiceUseCase creates a new InvoiceUseCase
func NewInvoiceUseCase(
	invoiceRepo domain.InvoiceRepository,
	currencyRepo domain.CurrencyRepository,
	networkRepo domain.NetworkRepository,
	userRepo domain.UserRepository,
	addressRepo domain.DepositAddressRepository,
	priceOracle *oracle.Client,
	settlementUC *SettlementUseCase,
) *InvoiceUseCase {
	return &InvoiceUseCase{
		invoiceRepo:  invoiceRepo,
		currencyRepo: currencyRepo,
		networkRepo:  networkRepo,
		userRepo:     userRepo,
		addressRepo:  addressRepo,
		priceOracle:  priceOracle,
		settlementUC: settlementUC,
	}
}

// CreateInvoice orchestrates user registration, pricing calculation, address assignment, and invoice creation
func (u *InvoiceUseCase) CreateInvoice(ctx context.Context, input domain.CreateInvoiceInput) (*domain.Invoice, error) {
	// 1. Resolve Pricing
	amountUSD := input.AmountUSD
	if amountUSD <= 0 && input.CustomAmount > 0 {
		amountUSD = input.CustomAmount
	}
	if amountUSD <= 0 {
		return nil, fmt.Errorf("amount_usd must be greater than 0")
	}

	// 2. Resolve Network
	networkID := strings.ToLower(strings.TrimSpace(input.NetworkID))
	if networkID == "" && input.Network != "" {
		networkID = strings.ToLower(strings.TrimSpace(input.Network))
	}
	if networkID == "" {
		return nil, fmt.Errorf("network is required (e.g. bsc, eth, ton)")
	}

	net, err := u.networkRepo.GetByID(ctx, networkID)
	if err != nil {
		return nil, fmt.Errorf("network not found: %w", err)
	}

	// 3. Resolve Currency
	var curr *domain.Currency
	if input.CurrencyID != "" {
		curr, err = u.currencyRepo.GetByID(ctx, input.CurrencyID)
		if err != nil {
			return nil, fmt.Errorf("currency not found: %w", err)
		}
	} else if input.Currency != "" {
		curSymbol := strings.ToUpper(strings.TrimSpace(input.Currency))
		if curSymbol == "TON" || curSymbol == "TONCOIN" {
			curSymbol = "GRAM"
		}
		curr, err = u.currencyRepo.GetBySymbolAndNetwork(ctx, curSymbol, net.ID)
		if err != nil {
			return nil, fmt.Errorf("currency '%s' not supported on network '%s': %w", input.Currency, net.ID, err)
		}
	} else {
		return nil, fmt.Errorf("currency is required (e.g. usdt, bnb, eth, gram)")
	}

	// 4. Resolve / Create User
	if input.TelegramID == nil && strings.TrimSpace(input.Username) == "" {
		return nil, fmt.Errorf("وارد کردن شناسه یا نام‌کاربری تلگرام الزامی است")
	}

	var userID *string
	var telegramUsername string
	var telegramID *int64
	if input.TelegramID != nil {
		user, err := u.userRepo.GetOrCreateByTelegramID(ctx, *input.TelegramID, input.Username, input.Username)
		if err == nil && user != nil {
			userID = &user.ID
			telegramUsername = user.Username
			telegramID = user.TelegramID
		}
	} else if input.Username != "" {
		cleanUsername := strings.TrimPrefix(strings.TrimSpace(input.Username), "@")
		user, err := u.userRepo.GetOrCreateByUsername(ctx, cleanUsername, cleanUsername)
		if err == nil && user != nil {
			userID = &user.ID
			telegramUsername = user.Username
			telegramID = user.TelegramID
		}
	}

	// 5. Calculate Crypto Pricing (Multi-Exchange Oracle)
	exchangeRate, err := u.priceOracle.GetPriceUSD(ctx, curr.Symbol)
	if err != nil || exchangeRate <= 0 {
		exchangeRate = 1.0
	}
	cryptoAmount := amountUSD / exchangeRate
	multiplier := math.Pow(10, float64(curr.Decimals))
	cryptoAmount = math.Round(cryptoAmount*multiplier) / multiplier

	// 6. Assign Deposit Address & Memo
	depositAddr, err := u.addressRepo.AssignAddress(ctx, net.ID, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to assign deposit address: %w", err)
	}

	// 7. Generate Invoice Number & Save
	invNumBytes := make([]byte, 3)
	_, _ = rand.Read(invNumBytes)
	invoiceNumber := fmt.Sprintf("INV-%d-%s", time.Now().Year(), hex.EncodeToString(invNumBytes))

	now := time.Now()
	invoice := &domain.Invoice{
		InvoiceNumber:    invoiceNumber,
		UserID:           userID,
		CurrencyID:       curr.ID,
		NetworkID:        net.ID,
		AmountUSD:        amountUSD,
		CryptoAmount:     cryptoAmount,
		ExchangeRate:     exchangeRate,
		PayAddress:       depositAddr.Address,
		PayMemo:          depositAddr.Memo,
		Status:           domain.StatusPending,
		ExpiresAt:        now.Add(30 * time.Minute),
		CreatedAt:        now,
		UpdatedAt:        now,
		CurrencySymbol:   curr.Symbol,
		NetworkName:      net.Name,
		TelegramUsername: telegramUsername,
		TelegramID:       telegramID,
	}

	if err := u.invoiceRepo.Create(ctx, invoice); err != nil {
		return nil, fmt.Errorf("failed to save invoice: %w", err)
	}

	slog.Info("Invoice created", "number", invoice.InvoiceNumber, "usd", invoice.AmountUSD, "crypto", invoice.CryptoAmount)
	return invoice, nil
}

// GetInvoice retrieves an invoice by ID and verifies live on-chain settlement
func (u *InvoiceUseCase) GetInvoice(ctx context.Context, id string) (*domain.Invoice, error) {
	inv, err := u.invoiceRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if u.settlementUC != nil {
		u.settlementUC.VerifyOnChainSettlement(ctx, inv)
	}
	return inv, nil
}

// GetInvoiceByNumber retrieves an invoice by its invoice number
func (u *InvoiceUseCase) GetInvoiceByNumber(ctx context.Context, num string) (*domain.Invoice, error) {
	inv, err := u.invoiceRepo.GetByNumber(ctx, num)
	if err != nil {
		return nil, err
	}
	if u.settlementUC != nil {
		u.settlementUC.VerifyOnChainSettlement(ctx, inv)
	}
	return inv, nil
}

// ListInvoices lists recent invoices and verifies on-chain settlement for pending ones
func (u *InvoiceUseCase) ListInvoices(ctx context.Context, limit int) ([]*domain.Invoice, error) {
	invoices, err := u.invoiceRepo.ListAll(ctx, limit)
	if err != nil {
		return nil, err
	}
	if u.settlementUC != nil {
		for _, inv := range invoices {
			if inv.Status == domain.StatusPending {
				u.settlementUC.VerifyOnChainSettlement(ctx, inv)
			}
		}
	}
	return invoices, nil
}

// GetLiveRates returns dynamic crypto exchange rates from Multi-Exchange Oracle
func (u *InvoiceUseCase) GetLiveRates(ctx context.Context) map[string]float64 {
	return u.priceOracle.GetAllRates(ctx)
}
