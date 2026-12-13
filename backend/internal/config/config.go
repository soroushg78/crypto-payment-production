package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"time"
)

type ServerConfig struct {
	Port         string
	Host         string
	Env          string
	LogLevel     string
	ReadTimeout  time.Duration
	WriteTimeout time.Duration
}

type DatabaseConfig struct {
	URL             string
	MaxConns        int32
	MinConns        int32
	MaxConnLifetime time.Duration
	MaxConnIdleTime time.Duration
}

type GasConfig struct {
	MinRefuelETH         float64
	MinRefuelBNB         float64
	PriceBumpPercent     int
	LimitRefuelETH       uint64
	LimitRefuelBSC       uint64
	LimitBuffer          uint64
	ConfirmTimeoutETHSec int
	ConfirmTimeoutBSCSec int
	PriceFallbackETHGwei float64
	PriceFallbackBSCGwei float64
}

type RPCConfig struct {
	BSCMainnetRPC string
	BSCTestnetRPC string
	ETHMainnetRPC string
	ETHTestnetRPC string
	TONMainnetRPC string
	TONTestnetRPC string

	BSCDeprecatedRPC string
	ETHDeprecatedRPC string
	TONDeprecatedRPC string

	BSCMainnetUSDT string
	BSCTestnetUSDT string
	ETHMainnetUSDT string
	ETHTestnetUSDT string
}

type OracleConfig struct {
	WallexURL          string
	WallexTimeoutSec   int
	NobitexURL         string
	NobitexTimeoutSec  int
	RamzinexURL        string
	RamzinexTimeoutSec int
	CacheTTLSec        int
	FallbackPriceBNB   float64
	FallbackPriceETH   float64
	FallbackPriceGRAM  float64
}

type TimeoutConfig struct {
	EVMHTTPTimeoutSec int
	TONHTTPTimeoutSec int
}

type Config struct {
	Server   ServerConfig
	Database DatabaseConfig
	Gas      GasConfig
	RPC      RPCConfig
	Oracle   OracleConfig
	Timeouts TimeoutConfig
}

// Load reads configuration from crypto.env or .env file (if present) and environment variables with safe defaults.
func Load() *Config {
	candidates := []string{
		os.Getenv("ENV_FILE"),
		"crypto.env",
		".env",
		"../crypto.env",
		"../.env",
		"backend/crypto.env",
		"backend/.env",
	}

	for _, path := range candidates {
		if path != "" {
			if _, err := os.Stat(path); err == nil {
				loadDotEnv(path)
				break
			}
		}
	}

	return &Config{
		Server: ServerConfig{
			Port:         getEnv("PORT", "8080"),
			Host:         getEnv("HOST", "0.0.0.0"),
			Env:          getEnv("APP_ENV", "development"),
			LogLevel:     getEnv("LOG_LEVEL", "info"),
			ReadTimeout:  time.Duration(getEnvAsInt("READ_TIMEOUT_SECONDS", 30)) * time.Second,
			WriteTimeout: time.Duration(getEnvAsInt("WRITE_TIMEOUT_SECONDS", 300)) * time.Second,
		},
		Database: DatabaseConfig{
			URL:             getEnv("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:5432/wallet_ledger?sslmode=disable"),
			MaxConns:        int32(getEnvAsInt("DB_MAX_CONNS", 25)),
			MinConns:        int32(getEnvAsInt("DB_MIN_CONNS", 5)),
			MaxConnLifetime: time.Duration(getEnvAsInt("DB_MAX_CONN_LIFETIME_MINUTES", 60)) * time.Minute,
			MaxConnIdleTime: time.Duration(getEnvAsInt("DB_MAX_CONN_IDLE_MINUTES", 15)) * time.Minute,
		},
		Gas: GasConfig{
			MinRefuelETH:         getEnvAsFloat("GAS_MIN_REFUEL_ETH", 0.0003),
			MinRefuelBNB:         getEnvAsFloat("GAS_MIN_REFUEL_BNB", 0.0005),
			PriceBumpPercent:     getEnvAsInt("GAS_PRICE_BUMP_PERCENT", 15),
			LimitRefuelETH:       getEnvAsUint64("GAS_LIMIT_REFUEL_ETH", 250000),
			LimitRefuelBSC:       getEnvAsUint64("GAS_LIMIT_REFUEL_BSC", 50000),
			LimitBuffer:          getEnvAsUint64("GAS_LIMIT_BUFFER", 5000),
			ConfirmTimeoutETHSec: getEnvAsInt("GAS_CONFIRMATION_TIMEOUT_ETH", 50),
			ConfirmTimeoutBSCSec: getEnvAsInt("GAS_CONFIRMATION_TIMEOUT_BSC", 25),
			PriceFallbackETHGwei: getEnvAsFloat("GAS_PRICE_FALLBACK_ETH_GWEI", 20.0),
			PriceFallbackBSCGwei: getEnvAsFloat("GAS_PRICE_FALLBACK_BSC_GWEI", 3.0),
		},
		RPC: RPCConfig{
			BSCMainnetRPC:    getEnv("BSC_MAINNET_RPC_ENDPOINT", "https://bsc-dataseed.binance.org"),
			BSCTestnetRPC:    getEnv("BSC_TESTNET_RPC_ENDPOINT", "https://bsc-testnet.publicnode.com"),
			ETHMainnetRPC:    getEnv("ETH_MAINNET_RPC_ENDPOINT", "https://eth.llamarpc.com"),
			ETHTestnetRPC:    getEnv("ETH_TESTNET_RPC_ENDPOINT", "https://ethereum-sepolia.publicnode.com"),
			TONMainnetRPC:    getEnv("TON_MAINNET_ENDPOINT", "https://toncenter.com/api/v2"),
			TONTestnetRPC:    getEnv("TON_TESTNET_ENDPOINT", "https://testnet.toncenter.com/api/v2"),
			BSCDeprecatedRPC: getEnv("BSC_RPC_ENDPOINT", ""),
			ETHDeprecatedRPC: getEnv("ETH_RPC_ENDPOINT", ""),
			TONDeprecatedRPC: getEnv("TON_ENDPOINT", ""),
			BSCMainnetUSDT:   getEnv("BSC_USDT_CONTRACT", "0x55d398326f99059fF775485246999027B3197955"),
			BSCTestnetUSDT:   getEnv("BSC_TESTNET_USDT_CONTRACT", "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd"),
			ETHMainnetUSDT:   getEnv("ETH_USDT_CONTRACT", "0xdAC17F958D2ee523a2206206994597C13D831ec7"),
			ETHTestnetUSDT:   getEnv("ETH_TESTNET_USDT_CONTRACT", "0xaa8e23fb1079ea71e0a56f48a2aa51851d8433d0"),
		},
		Oracle: OracleConfig{
			WallexURL:          getEnv("ORACLE_WALLEX_URL", "https://api.wallex.ir/v1/currencies/stats"),
			WallexTimeoutSec:   getEnvAsInt("ORACLE_WALLEX_TIMEOUT_SECONDS", 4),
			NobitexURL:         getEnv("ORACLE_NOBITEX_URL", "https://apiv2.nobitex.ir/market/stats"),
			NobitexTimeoutSec:  getEnvAsInt("ORACLE_NOBITEX_TIMEOUT_SECONDS", 4),
			RamzinexURL:        getEnv("ORACLE_RAMZINEX_URL", "https://publicapi.ramzinex.com/exchange/api/v1.0/exchange/prices"),
			RamzinexTimeoutSec: getEnvAsInt("ORACLE_RAMZINEX_TIMEOUT_SECONDS", 4),
			CacheTTLSec:        getEnvAsInt("ORACLE_CACHE_TTL_SECONDS", 45),
			FallbackPriceBNB:   getEnvAsFloat("ORACLE_FALLBACK_PRICE_BNB", 745.0),
			FallbackPriceETH:   getEnvAsFloat("ORACLE_FALLBACK_PRICE_ETH", 2650.0),
			FallbackPriceGRAM:  getEnvAsFloat("ORACLE_FALLBACK_PRICE_GRAM", 1.39),
		},
		Timeouts: TimeoutConfig{
			EVMHTTPTimeoutSec: getEnvAsInt("EVM_HTTP_TIMEOUT_SECONDS", 15),
			TONHTTPTimeoutSec: getEnvAsInt("TON_HTTP_TIMEOUT_SECONDS", 10),
		},
	}
}

func (c *Config) GetBSCRPCEndpoint(isTestnet bool) string {
	return GetBSCRPCEndpoint(isTestnet)
}

func (c *Config) GetETHRPCEndpoint(isTestnet bool) string {
	return GetETHRPCEndpoint(isTestnet)
}

func (c *Config) GetTONEndpoint(isTestnet bool) string {
	return GetTONEndpoint(isTestnet)
}

func (c *Config) GetUSDTContract(networkID string, isTestnet bool) string {
	return GetUSDTContract(networkID, isTestnet)
}

func GetBSCRPCEndpoint(isTestnet bool) string {
	if isTestnet {
		if v := os.Getenv("BSC_TESTNET_RPC_ENDPOINT"); v != "" {
			return v
		}
	} else {
		if v := os.Getenv("BSC_MAINNET_RPC_ENDPOINT"); v != "" {
			return v
		}
	}
	if v := os.Getenv("BSC_RPC_ENDPOINT"); v != "" {
		return v
	}
	if isTestnet {
		return "https://bsc-testnet.publicnode.com"
	}
	return "https://bsc-dataseed.binance.org"
}

func GetETHRPCEndpoint(isTestnet bool) string {
	if isTestnet {
		if v := os.Getenv("ETH_TESTNET_RPC_ENDPOINT"); v != "" {
			return v
		}
	} else {
		if v := os.Getenv("ETH_MAINNET_RPC_ENDPOINT"); v != "" {
			return v
		}
	}
	if v := os.Getenv("ETH_RPC_ENDPOINT"); v != "" {
		return v
	}
	if isTestnet {
		return "https://ethereum-sepolia.publicnode.com"
	}
	return "https://eth.llamarpc.com"
}

func GetTONEndpoint(isTestnet bool) string {
	if isTestnet {
		if v := os.Getenv("TON_TESTNET_ENDPOINT"); v != "" {
			return v
		}
	} else {
		if v := os.Getenv("TON_MAINNET_ENDPOINT"); v != "" {
			return v
		}
	}
	if v := os.Getenv("TON_ENDPOINT"); v != "" {
		return v
	}
	if isTestnet {
		return "https://testnet.toncenter.com/api/v2"
	}
	return "https://toncenter.com/api/v2"
}

func GetUSDTContract(networkID string, isTestnet bool) string {
	net := strings.ToLower(strings.TrimSpace(networkID))
	if net == "eth" {
		if isTestnet {
			if v := os.Getenv("ETH_TESTNET_USDT_CONTRACT"); v != "" {
				return v
			}
			return "0xaa8e23fb1079ea71e0a56f48a2aa51851d8433d0"
		}
		if v := os.Getenv("ETH_USDT_CONTRACT"); v != "" {
			return v
		}
		return "0xdAC17F958D2ee523a2206206994597C13D831ec7"
	}
	// bsc
	if isTestnet {
		if v := os.Getenv("BSC_TESTNET_USDT_CONTRACT"); v != "" {
			return v
		}
		return "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd"
	}
	if v := os.Getenv("BSC_USDT_CONTRACT"); v != "" {
		return v
	}
	return "0x55d398326f99059fF775485246999027B3197955"
}

func getEnv(key, defaultVal string) string {
	if val, ok := os.LookupEnv(key); ok && strings.TrimSpace(val) != "" {
		return val
	}
	return defaultVal
}

func getEnvAsInt(key string, defaultVal int) int {
	valStr := getEnv(key, "")
	if val, err := strconv.Atoi(valStr); err == nil {
		return val
	}
	return defaultVal
}

func getEnvAsFloat(key string, defaultVal float64) float64 {
	valStr := getEnv(key, "")
	if val, err := strconv.ParseFloat(valStr, 64); err == nil {
		return val
	}
	return defaultVal
}

func getEnvAsUint64(key string, defaultVal uint64) uint64 {
	valStr := getEnv(key, "")
	if val, err := strconv.ParseUint(valStr, 10, 64); err == nil {
		return val
	}
	return defaultVal
}

// loadDotEnv reads key-value pairs from .env and sets them if not already in environment
func loadDotEnv(filepath string) {
	file, err := os.Open(filepath)
	if err != nil {
		return
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			k := strings.TrimSpace(parts[0])
			v := strings.TrimSpace(parts[1])
			v = strings.Trim(v, `"'`)
			if _, exists := os.LookupEnv(k); !exists {
				_ = os.Setenv(k, v)
			}
		}
	}
}
