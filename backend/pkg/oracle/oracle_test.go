package oracle

import (
	"context"
	"testing"
	"time"
)

func TestOracleLiveFetching(t *testing.T) {
	client := NewClient()

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// 1. Test USDT peg
	usdtPrice, err := client.GetPriceUSD(ctx, "USDT")
	if err != nil || usdtPrice != 1.0 {
		t.Fatalf("expected USDT price 1.0, got %f, err: %v", usdtPrice, err)
	}

	// 2. Test live query returns positive rates
	currencies := []string{"BNB", "ETH", "GRAM"}
	for _, cur := range currencies {
		price, err := client.GetPriceUSD(ctx, cur)
		if err != nil {
			t.Errorf("error querying %s: %v", cur, err)
		}
		if price <= 0 {
			t.Errorf("expected positive price for %s, got %f", cur, price)
		}
	}

	// 3. Test GetAllRates
	rates := client.GetAllRates(ctx)
	if len(rates) < 4 {
		t.Errorf("expected 4 rates, got %d", len(rates))
	}
	if rates["USDT"] != 1.0 {
		t.Errorf("expected USDT rate 1.0, got %f", rates["USDT"])
	}
}

func TestOracleCascadeToFallback(t *testing.T) {
	// Create client with dummy invalid URLs to simulate provider failures
	client := &Client{
		wallex: &WallexProvider{
			httpClient: NewWallexProvider().httpClient,
			baseURL:    "http://127.0.0.1:59999/invalid",
		},
		nobitex: &NobitexProvider{
			httpClient: NewNobitexProvider().httpClient,
			baseURL:    "http://127.0.0.1:59999/invalid",
		},
		ramzinex: &RamzinexProvider{
			httpClient: NewRamzinexProvider().httpClient,
			baseURL:    "http://127.0.0.1:59999/invalid",
		},
		cache:    make(map[string]CachedPrice),
		cacheTTL: 45 * time.Second,
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	price, err := client.GetPriceUSD(ctx, "BNB")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if price != 745.0 {
		t.Errorf("expected fallback price 745.0, got %f", price)
	}

	ethPrice, err := client.GetPriceUSD(ctx, "ETH")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if ethPrice != 2650.0 {
		t.Errorf("expected fallback price 2650.0, got %f", ethPrice)
	}
}
