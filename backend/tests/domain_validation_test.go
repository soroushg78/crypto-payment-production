package tests

import (
	"testing"
	"wallet-observer/internal/domain"
)

func TestLoginInput_Validate(t *testing.T) {
	// Valid
	valid := &domain.LoginInput{Username: "admin", Password: "supersecretpassword"}
	if err := valid.Validate(); err != nil {
		t.Fatalf("expected valid login input, got error: %v", err)
	}

	// Empty username
	emptyUser := &domain.LoginInput{Username: "", Password: "password123"}
	if err := emptyUser.Validate(); err == nil {
		t.Fatal("expected error for empty username, got nil")
	}

	// Empty password
	emptyPass := &domain.LoginInput{Username: "admin", Password: ""}
	if err := emptyPass.Validate(); err == nil {
		t.Fatal("expected error for empty password, got nil")
	}

	// Short password
	shortPass := &domain.LoginInput{Username: "admin", Password: "123"}
	if err := shortPass.Validate(); err == nil {
		t.Fatal("expected error for short password, got nil")
	}
}

func TestCreateInvoiceInput_Validate(t *testing.T) {
	tgID := int64(12345678)

	// Valid with TelegramID
	validTg := &domain.CreateInvoiceInput{
		NetworkID:  "bsc",
		CurrencyID: "usdt",
		AmountUSD:  50.0,
		TelegramID: &tgID,
	}
	if err := validTg.Validate(); err != nil {
		t.Fatalf("expected valid invoice input, got error: %v", err)
	}

	// Valid with Username & fallback field names
	validUser := &domain.CreateInvoiceInput{
		Network:   "ton",
		Currency:  "gram",
		AmountUSD: 25.0,
		Username:  "crypto_trader",
	}
	if err := validUser.Validate(); err != nil {
		t.Fatalf("expected valid invoice input, got error: %v", err)
	}

	// Missing Network
	noNet := &domain.CreateInvoiceInput{
		Currency:  "usdt",
		AmountUSD: 10.0,
		Username:  "user1",
	}
	if err := noNet.Validate(); err == nil {
		t.Fatal("expected error for missing network, got nil")
	}

	// Missing Currency
	noCurr := &domain.CreateInvoiceInput{
		Network:   "bsc",
		AmountUSD: 10.0,
		Username:  "user1",
	}
	if err := noCurr.Validate(); err == nil {
		t.Fatal("expected error for missing currency, got nil")
	}

	// Zero or Negative Amount
	zeroAmt := &domain.CreateInvoiceInput{
		Network:   "bsc",
		Currency:  "usdt",
		AmountUSD: 0,
		Username:  "user1",
	}
	if err := zeroAmt.Validate(); err == nil {
		t.Fatal("expected error for zero amount, got nil")
	}

	// Missing Telegram identifier
	noTg := &domain.CreateInvoiceInput{
		Network:   "bsc",
		Currency:  "usdt",
		AmountUSD: 100.0,
	}
	if err := noTg.Validate(); err == nil {
		t.Fatal("expected error for missing telegram id / username, got nil")
	}
}

func TestSweepRequest_Validate(t *testing.T) {
	// Valid
	valid := &domain.SweepRequest{
		DerivationIndex: 1,
		Asset:           "USDT",
		VaultSplits: []domain.VaultSplit{
			{Address: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e", Percentage: 100},
		},
	}
	if err := valid.Validate(); err != nil {
		t.Fatalf("expected valid sweep request, got error: %v", err)
	}

	// Invalid Derivation Index (< 1)
	invalidIdx := &domain.SweepRequest{
		DerivationIndex: 0,
		Asset:           "USDT",
	}
	if err := invalidIdx.Validate(); err == nil {
		t.Fatal("expected error for derivation index < 1, got nil")
	}

	// Empty Asset
	emptyAsset := &domain.SweepRequest{
		DerivationIndex: 2,
		Asset:           "",
	}
	if err := emptyAsset.Validate(); err == nil {
		t.Fatal("expected error for empty asset, got nil")
	}

	// Invalid Vault Splits (e.g. sum != 100)
	badSplits := &domain.SweepRequest{
		DerivationIndex: 1,
		Asset:           "USDT",
		VaultSplits: []domain.VaultSplit{
			{Address: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e", Percentage: 70},
		},
	}
	if err := badSplits.Validate(); err == nil {
		t.Fatal("expected error for splits sum != 100, got nil")
	}
}

func TestBatchSweepRequest_Validate(t *testing.T) {
	// Valid
	valid := &domain.BatchSweepRequest{
		DerivationIndexes: []int{1, 2, 3},
		VaultSplits: []domain.VaultSplit{
			{Address: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e", Percentage: 100},
		},
	}
	if err := valid.Validate(); err != nil {
		t.Fatalf("expected valid batch sweep request, got error: %v", err)
	}

	// Invalid index in list
	invalidList := &domain.BatchSweepRequest{
		DerivationIndexes: []int{1, 0, 3},
	}
	if err := invalidList.Validate(); err == nil {
		t.Fatal("expected error for index 0 in batch list, got nil")
	}
}

func TestValidateVaultSplits(t *testing.T) {
	validAddr1 := "0x742d35Cc6634C0532925a3b844Bc454e4438f44e"
	validAddr2 := "0x2170Ed0880ac9A755fd29B2688956BD959F933F8"
	validAddr3 := "0xafF24acd08c51cDaACeD358533A01f37634580c5"
	validAddr4 := "0x1111111111111111111111111111111111111111"
	validAddr5 := "0x2222222222222222222222222222222222222222"
	validAddr6 := "0x3333333333333333333333333333333333333333"

	// 1. Valid 3 vaults: 20%, 30%, 50% (Sum = 100)
	splits3 := []domain.VaultSplit{
		{Address: validAddr1, Percentage: 20, Label: "خزانه ۱"},
		{Address: validAddr2, Percentage: 30, Label: "خزانه ۲"},
		{Address: validAddr3, Percentage: 50, Label: "خزانه ۳"},
	}
	if err := domain.ValidateVaultSplits(splits3); err != nil {
		t.Fatalf("expected valid 3 splits, got error: %v", err)
	}

	// 2. Valid 1 vault: 100%
	splits1 := []domain.VaultSplit{
		{Address: validAddr1, Percentage: 100, Label: "خزانه تک"},
	}
	if err := domain.ValidateVaultSplits(splits1); err != nil {
		t.Fatalf("expected valid 1 split, got error: %v", err)
	}

	// 3. Valid 5 vaults: 20% each
	splits5 := []domain.VaultSplit{
		{Address: validAddr1, Percentage: 20},
		{Address: validAddr2, Percentage: 20},
		{Address: validAddr3, Percentage: 20},
		{Address: validAddr4, Percentage: 20},
		{Address: validAddr5, Percentage: 20},
	}
	if err := domain.ValidateVaultSplits(splits5); err != nil {
		t.Fatalf("expected valid 5 splits, got error: %v", err)
	}

	// 4. Invalid: More than 5 vaults
	splits6 := []domain.VaultSplit{
		{Address: validAddr1, Percentage: 10},
		{Address: validAddr2, Percentage: 10},
		{Address: validAddr3, Percentage: 20},
		{Address: validAddr4, Percentage: 20},
		{Address: validAddr5, Percentage: 20},
		{Address: validAddr6, Percentage: 20},
	}
	if err := domain.ValidateVaultSplits(splits6); err == nil {
		t.Fatal("expected error for > 5 vaults, got nil")
	}

	// 5. Invalid: Sum != 100
	splitsLess := []domain.VaultSplit{
		{Address: validAddr1, Percentage: 30},
		{Address: validAddr2, Percentage: 40},
	}
	if err := domain.ValidateVaultSplits(splitsLess); err == nil {
		t.Fatal("expected error for sum < 100, got nil")
	}
}

