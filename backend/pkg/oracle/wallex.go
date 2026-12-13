package oracle

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"time"
)

// WallexProvider fetches cryptocurrency exchange rates from Wallex public API
type WallexProvider struct {
	httpClient *http.Client
	baseURL    string
}

func NewWallexProvider() *WallexProvider {
	baseURL := "https://api.wallex.ir/v1/currencies/stats"
	if v := os.Getenv("ORACLE_WALLEX_URL"); v != "" {
		baseURL = v
	}

	timeout := 4 * time.Second
	if v := os.Getenv("ORACLE_WALLEX_TIMEOUT_SECONDS"); v != "" {
		if sec, err := strconv.Atoi(v); err == nil && sec > 0 {
			timeout = time.Duration(sec) * time.Second
		}
	}

	return &WallexProvider{
		httpClient: &http.Client{
			Timeout: timeout,
		},
		baseURL: baseURL,
	}
}

type WallexStatsResponse struct {
	Success bool `json:"success"`
	Result  []struct {
		Key   string  `json:"key"`
		Name  string  `json:"name"`
		Price float64 `json:"price"`
	} `json:"result"`
}

// FetchPrice retrieves live USD rate for a symbol from Wallex
func (w *WallexProvider) FetchPrice(ctx context.Context, symbol string) (float64, error) {
	apiURL := fmt.Sprintf("%s?key=%s", w.baseURL, url.QueryEscape(symbol))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, apiURL, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "CryptoPaymentGateway/1.0")
	req.Header.Set("Accept", "application/json")

	resp, err := w.httpClient.Do(req)
	if err != nil {
		return 0, fmt.Errorf("wallex request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("wallex non-200 status code: %d", resp.StatusCode)
	}

	var stats WallexStatsResponse
	if err := json.NewDecoder(resp.Body).Decode(&stats); err != nil {
		return 0, fmt.Errorf("wallex json decode failed: %w", err)
	}

	if stats.Success && len(stats.Result) > 0 && stats.Result[0].Price > 0 {
		return stats.Result[0].Price, nil
	}

	return 0, fmt.Errorf("wallex returned no price for symbol %s", symbol)
}
