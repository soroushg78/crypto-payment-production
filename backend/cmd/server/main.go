package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"wallet-observer/internal/api"
	"wallet-observer/internal/api/handler"
	"wallet-observer/internal/config"
	"wallet-observer/internal/database"
	"wallet-observer/internal/repository"
	"wallet-observer/internal/usecase"
	"wallet-observer/pkg/evmrpc"
	"wallet-observer/pkg/hdwallet"
	"wallet-observer/pkg/logger"
	"wallet-observer/pkg/oracle"
	"wallet-observer/pkg/tonrpc"
)

func main() {
	// 1. Load Configurations
	cfg := config.Load()

	// 2. Initialize Structured Logger
	_ = logger.Init(cfg.Server.Env, cfg.Server.LogLevel)
	slog.Info("Starting Crypto Service...", "env", cfg.Server.Env)

	// 3. Setup Root Context with Graceful Shutdown Signals
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// 4. Initialize PostgreSQL Connection Pool
	pool, err := database.NewPool(ctx, cfg.Database)
	if err != nil {
		slog.Error("Failed to initialize database pool", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	// 5. Run Database Migrations, Seeds & Sync
	isTestnet := os.Getenv("IS_TESTNET") == "true"
	if err := database.AutoMigrate(ctx, pool, isTestnet); err != nil {
		slog.Warn("Failed running database auto-migrations", "error", err)
	}

	// 5.5. Initialize EVM (BSC & ETH) HD Wallet Manager (BIP-44: Supports XPUB and Mnemonic)
	evmXPUB := os.Getenv("EVM_XPUB")
	if evmXPUB == "" {
		evmXPUB = os.Getenv("BSC_XPUB") // backward compatibility
	}
	masterMnemonic := os.Getenv("EVM_MASTER_MNEMONIC")
	if masterMnemonic == "" {
		masterMnemonic = os.Getenv("BSC_MASTER_MNEMONIC") // backward compatibility
	}
	hdManager, err := hdwallet.NewManagerFromConfig(evmXPUB, masterMnemonic)
	if err != nil {
		slog.Error("Failed to initialize HD wallet manager", "error", err)
		os.Exit(1)
	}
	if evmXPUB != "" {
		slog.Info("EVM HD-Wallet Manager initialized in PURE XPUB MODE (Zero-Key Security: m/44'/60'/0'/0)")
	} else {
		slog.Info("EVM HD-Wallet Manager initialized (BIP-44 standard)")
	}

	// 6. Initialize Separated Repositories (SOLID - SRP)
	networkRepo := repository.NewNetworkRepository(pool)
	currencyRepo := repository.NewCurrencyRepository(pool)
	userRepo := repository.NewUserRepository(pool)
	adminRepo := repository.NewAdminRepository(pool)
	sessionRepo := repository.NewAdminSessionRepository(pool)
	addressRepo := repository.NewDepositAddressRepository(pool, hdManager, isTestnet)
	invoiceRepo := repository.NewInvoiceRepository(pool, isTestnet)
	transactionRepo := repository.NewObservedTransactionRepository(pool, isTestnet)
	rebalanceRecordRepo := repository.NewRebalanceRecordRepository(pool, isTestnet)

	// 6.5 Initialize BSC & ETH RPC Clients (Direct Node Connector with Dynamic Testnet Support)
	isTestnet = os.Getenv("IS_TESTNET") == "true"
	bscRPC := cfg.GetBSCRPCEndpoint(isTestnet)
	bscClient := evmrpc.NewEVMClient("bsc", bscRPC, hdManager, isTestnet)
	if isTestnet {
		slog.Warn("BSC RPC Client initialized in TESTNET MODE", "endpoint", bscRPC, "chain_id", 97)
	} else {
		slog.Info("BSC RPC Client initialized in MAINNET MODE", "endpoint", bscRPC, "chain_id", 56)
	}

	ethRPC := cfg.GetETHRPCEndpoint(isTestnet)
	ethClient := evmrpc.NewEVMClient("eth", ethRPC, hdManager, isTestnet)
	if isTestnet {
		slog.Warn("Ethereum RPC Client initialized in TESTNET MODE", "endpoint", ethRPC, "chain_id", 11155111)
	} else {
		slog.Info("Ethereum RPC Client initialized in MAINNET MODE", "endpoint", ethRPC, "chain_id", 1)
	}

	// 6.6 Initialize TON RPC Client (Toncenter Direct Node Connector with Dynamic Testnet Support)
	tonEndpoint := cfg.GetTONEndpoint(isTestnet)
	tonAPIKey := os.Getenv("TON_API_KEY")
	tonClient := tonrpc.NewClient(tonEndpoint, tonAPIKey)
	if isTestnet {
		slog.Warn("TON RPC Client initialized in TESTNET MODE", "endpoint", tonEndpoint)
	} else {
		slog.Info("TON RPC Client initialized in MAINNET MODE", "endpoint", tonEndpoint)
	}

	// 6.7 Initialize Multi-Exchange Price Oracle (Wallex -> Nobitex -> Ramzinex -> Fallback)
	priceOracle := oracle.NewClient()
	slog.Info("Multi-Exchange Price Oracle initialized (Wallex -> Nobitex -> Ramzinex -> Fallback)")

	// 7. Initialize Separated Use Cases (SOLID - SRP)
	settlementUC := usecase.NewSettlementUseCase(
		invoiceRepo,
		transactionRepo,
		bscClient,
		ethClient,
		tonClient,
	)
	settlementUC.StartBackgroundObserver(ctx, 10*time.Second)

	catalogUC := usecase.NewCatalogUseCase(networkRepo, currencyRepo)
	invoiceUC := usecase.NewInvoiceUseCase(
		invoiceRepo,
		currencyRepo,
		networkRepo,
		userRepo,
		addressRepo,
		priceOracle,
		settlementUC,
	)
	authUC := usecase.NewAuthUseCase(adminRepo, sessionRepo)
	treasuryUC := usecase.NewTreasuryUseCase(
		addressRepo,
		hdManager,
		bscClient,
		ethClient,
		invoiceRepo,
		tonClient,
		rebalanceRecordRepo,
	)
	rebalanceUC := usecase.NewRebalanceUseCase(treasuryUC)

	// 8. Initialize Separated HTTP Handlers (SOLID - SRP)
	healthHandler := handler.NewHealthHandler()
	catalogHandler := handler.NewCatalogHandler(catalogUC)
	invoiceHandler := handler.NewInvoiceHandler(invoiceUC)
	authHandler := handler.NewAuthHandler(authUC)
	rebalanceHandler := handler.NewRebalanceHandler(rebalanceUC)

	// 9. Wire Router with Handlers & Middlewares
	router := api.NewRouter(healthHandler, catalogHandler, invoiceHandler, authHandler, rebalanceHandler, authUC)

	addr := fmt.Sprintf("%s:%s", cfg.Server.Host, cfg.Server.Port)
	server := &http.Server{
		Addr:         addr,
		Handler:      router,
		ReadTimeout:  cfg.Server.ReadTimeout,
		WriteTimeout: cfg.Server.WriteTimeout,
	}

	// 10. Start Server asynchronously
	go func() {
		slog.Info("HTTP server listening", "address", addr)
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("HTTP server failed", "error", err)
			stop()
		}
	}()

	// 11. Wait for Shutdown Signal
	<-ctx.Done()
	slog.Info("Shutdown signal received, shutting down gracefully...")

	// 12. Graceful Shutdown HTTP Server with 10s Timeout
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()

	if err := server.Shutdown(shutdownCtx); err != nil {
		slog.Error("HTTP server forced to shutdown", "error", err)
	}

	slog.Info("Service gracefully stopped.")
}
