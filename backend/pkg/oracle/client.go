package oracle

import (
	"context"
	"log/slog"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

// CachedPrice stores rate and timestamp in memory
type CachedPrice struct {
	Price     float64
	Source    string
	UpdatedAt time.Time
}

// Client coordinates live exchange rate fetching with a multi-exchange cascade fallback:
// 1. Wallex -> 2. Nobitex -> 3. Ramzinex -> 4. Static Fallback
type Client struct {
	wallex   *WallexProvider
	nobitex  *NobitexProvider
	ramzinex *RamzinexProvider
	cache    map[string]CachedPrice
	cacheMu  sync.RWMutex
	cacheTTL time.Duration
}

// NewClient creates a new Multi-Exchange Price Oracle
func NewClient() *Client {
	ttl := 45 * time.Second
	if v := os.Getenv("ORACLE_CACHE_TTL_SECONDS"); v != "" {
		if sec, err := strconv.Atoi(v); err == nil && sec > 0 {
			ttl = time.Duration(sec) * time.Second
		}
	}

	return &Client{
		wallex:   NewWallexProvider(),
		nobitex:  NewNobitexProvider(),
		ramzinex: NewRamzinexProvider(),
		cache:    make(map[string]CachedPrice),
		cacheTTL: ttl,
	}
}

// GetPriceUSD queries the live USD rate of a cryptocurrency through the fallback cascade
func (c *Client) GetPriceUSD(ctx context.Context, symbol string) (float64, error) {
	sym := strings.ToUpper(strings.TrimSpace(symbol))

	// USDT is pegged to USD (1.0)
	if sym == "USDT" || sym == "USD" {
		return 1.0, nil
	}

	// Legacy TON coin has migrated completely to GRAM
	if sym == "TON" || sym == "TONCOIN" {
		sym = "GRAM"
	}

	// 1. Check in-memory cache
	c.cacheMu.RLock()
	cached, found := c.cache[sym]
	c.cacheMu.RUnlock()

	if found && time.Since(cached.UpdatedAt) < c.cacheTTL && cached.Price > 0 {
		return cached.Price, nil
	}

	// 2. Cascade Step 1: Wallex API
	price, err := c.wallex.FetchPrice(ctx, sym)
	if err == nil && price > 0 {
		c.updateCache(sym, price, "Wallex")
		slog.Info("Fetched live rate from Wallex", "symbol", sym, "priceUSD", price)
		return price, nil
	}
	slog.Warn("Wallex oracle unavailable, cascading to Nobitex", "symbol", sym, "error", err)

	// 3. Cascade Step 2: Nobitex API
	price, err = c.nobitex.FetchPrice(ctx, sym)
	if err == nil && price > 0 {
		c.updateCache(sym, price, "Nobitex")
		slog.Info("Fetched live rate from Nobitex", "symbol", sym, "priceUSD", price)
		return price, nil
	}
	slog.Warn("Nobitex oracle unavailable, cascading to Ramzinex", "symbol", sym, "error", err)

	// 4. Cascade Step 3: Ramzinex API
	price, err = c.ramzinex.FetchPrice(ctx, sym)
	if err == nil && price > 0 {
		c.updateCache(sym, price, "Ramzinex")
		slog.Info("Fetched live rate from Ramzinex", "symbol", sym, "priceUSD", price)
		return price, nil
	}
	slog.Warn("Ramzinex oracle unavailable, resorting to fallback", "symbol", sym, "error", err)

	// 5. If we have any cached price (even if expired), prefer it over hardcoded fallback
	if found && cached.Price > 0 {
		slog.Info("Using stale cached rate as safety fallback", "symbol", sym, "priceUSD", cached.Price, "source", cached.Source)
		return cached.Price, nil
	}

	// 6. Cascade Step 4: Hardcoded Static Fallback
	fallback := c.getFallbackPrice(sym)
	slog.Warn("Using hardcoded fallback exchange rate", "symbol", sym, "fallbackPriceUSD", fallback)
	return fallback, nil
}

// GetAllRates returns live rates for all supported currencies
func (c *Client) GetAllRates(ctx context.Context) map[string]float64 {
	symbols := []string{"USDT", "BNB", "ETH", "GRAM"}
	rates := make(map[string]float64)

	var wg sync.WaitGroup
	var mu sync.Mutex

	for _, s := range symbols {
		wg.Add(1)
		go func(sym string) {
			defer wg.Done()
			p, _ := c.GetPriceUSD(ctx, sym)
			mu.Lock()
			rates[sym] = p
			mu.Unlock()
		}(s)
	}

	wg.Wait()
	return rates
}

func (c *Client) updateCache(symbol string, price float64, source string) {
	c.cacheMu.Lock()
	defer c.cacheMu.Unlock()
	c.cache[symbol] = CachedPrice{
		Price:     price,
		Source:    source,
		UpdatedAt: time.Now(),
	}
}

func (c *Client) getFallbackPrice(sym string) float64 {
	switch sym {
	case "BNB":
		if v := os.Getenv("ORACLE_FALLBACK_PRICE_BNB"); v != "" {
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 {
				return f
			}
		}
		return 745.0
	case "ETH":
		if v := os.Getenv("ORACLE_FALLBACK_PRICE_ETH"); v != "" {
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 {
				return f
			}
		}
		return 2650.0
	case "GRAM":
		if v := os.Getenv("ORACLE_FALLBACK_PRICE_GRAM"); v != "" {
			if f, err := strconv.ParseFloat(v, 64); err == nil && f > 0 {
				return f
			}
		}
		return 1.39
	case "USDT":
		return 1.0
	default:
		return 1.0
	}
}
