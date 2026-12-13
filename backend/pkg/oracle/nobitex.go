package oracle

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

// NobitexProvider fetches cryptocurrency exchange rates from Nobitex public API
type NobitexProvider struct {
	httpClient *http.Client
	baseURL    string
}

func NewNobitexProvider() *NobitexProvider {
	baseURL := "https://apiv2.nobitex.ir/market/stats"
	if v := os.Getenv("ORACLE_NOBITEX_URL"); v != "" {
		baseURL = v
	}

	timeout := 4 * time.Second
	if v := os.Getenv("ORACLE_NOBITEX_TIMEOUT_SECONDS"); v != "" {
		if sec, err := strconv.Atoi(v); err == nil && sec > 0 {
			timeout = time.Duration(sec) * time.Second
		}
	}

	return &NobitexProvider{
		httpClient: &http.Client{
			Timeout: timeout,
		},
		baseURL: baseURL,
	}
}

type NobitexStatsResponse struct {
	Status string `json:"status"`
	Stats  map[string]struct {
		Latest string `json:"latest"`
		Mark   string `json:"mark"`
	} `json:"stats"`
}

// FetchPrice retrieves live USD/USDT rate for a symbol from Nobitex
func (n *NobitexProvider) FetchPrice(ctx context.Context, symbol string) (float64, error) {
	symLower := strings.ToLower(symbol)
	apiURL := fmt.Sprintf("%s?srcCurrency=%s&dstCurrency=usdt", n.baseURL, url.QueryEscape(symLower))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, apiURL, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "CryptoPaymentGateway/1.0")
	req.Header.Set("Accept", "application/json")

	resp, err := n.httpClient.Do(req)
	if err != nil {
		return 0, fmt.Errorf("nobitex request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return 0, fmt.Errorf("nobitex non-200 status code: %d", resp.StatusCode)
	}

	var data NobitexStatsResponse
	if err := json.NewDecoder(resp.Body).Decode(&data); err != nil {
		return 0, fmt.Errorf("nobitex json decode failed: %w", err)
	}

	pairKey := fmt.Sprintf("%s-usdt", symLower)
	if pair, exists := data.Stats[pairKey]; exists && pair.Latest != "" {
		price, err := strconv.ParseFloat(pair.Latest, 64)
		if err == nil && price > 0 {
			return price, nil
		}
	}

	return 0, fmt.Errorf("nobitex returned no price for symbol %s", symbol)
}
