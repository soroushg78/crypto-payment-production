package oracle

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
)

// RamzinexProvider fetches cryptocurrency exchange rates from Ramzinex public API
type RamzinexProvider struct {
	httpClient *http.Client
	baseURL    string
}

func NewRamzinexProvider() *RamzinexProvider {
	baseURL := "https://publicapi.ramzinex.com/exchange/api/v1.0/exchange/prices"
	if v := os.Getenv("ORACLE_RAMZINEX_URL"); v != "" {
		baseURL = v
	}

	timeout := 4 * time.Second
	if v := os.Getenv("ORACLE_RAMZINEX_TIMEOUT_SECONDS"); v != "" {
		if sec, err := strconv.Atoi(v); err == nil && sec > 0 {
			timeout = time.Duration(sec) * time.Second
		}
	}

	return &RamzinexProvider{
		httpClient: &http.Client{
			Timeout: timeout,
		},
		baseURL: baseURL,
	}
}

type RamzinexPricesResponse struct {
	Status int `json:"status"`
	Data   map[string]struct {
		Buy  interface{} `json:"buy"`
		Sell interface{} `json:"sell"`
		Financial struct {
			Last24h struct {
				Close interface{} `json:"close"`
			} `json:"last24h"`
		} `json:"financial"`
	} `json:"data"`
}

// FetchPrice retrieves live USD/USDT rate for a symbol from Ramzinex
func (r *RamzinexProvider) FetchPrice(ctx context.Context, symbol string) (float64, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, r.baseURL, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "CryptoPaymentGateway/1.0")
	req.Header.Set("Accept", "application/json")

	resp, err := r.httpClient.Do(req)
	if err != nil {
		return 0, fmt.Errorf("ramzinex request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("ramzinex non-200 status code: %d", resp.StatusCode)
	}

	var pricesResp RamzinexPricesResponse
	if err := json.NewDecoder(resp.Body).Decode(&pricesResp); err != nil {
		return 0, fmt.Errorf("ramzinex json decode failed: %w", err)
	}

	symLower := strings.ToLower(symbol)
	pairKey := fmt.Sprintf("%susdt", symLower)

	if pair, exists := pricesResp.Data[pairKey]; exists {
		// Prefer sell price, then close price, then buy price
		if price := extractFloat(pair.Sell); price > 0 {
			return price, nil
		}
		if price := extractFloat(pair.Financial.Last24h.Close); price > 0 {
			return price, nil
		}
		if price := extractFloat(pair.Buy); price > 0 {
			return price, nil
		}
	}

	return 0, fmt.Errorf("ramzinex returned no price for symbol %s", symbol)
}

func extractFloat(v interface{}) float64 {
	if v == nil {
		return 0
	}
	switch val := v.(type) {
	case float64:
		return val
	case float32:
		return float64(val)
	case int:
		return float64(val)
	case int64:
		return float64(val)
	case string:
		f, _ := strconv.ParseFloat(val, 64)
		return f
	default:
		return 0
	}
}
