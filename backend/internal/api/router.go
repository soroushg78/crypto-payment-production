package api

import (
	"net/http"
	"time"

	"wallet-observer/internal/api/handler"
	"wallet-observer/internal/api/middleware"
	"wallet-observer/internal/usecase"
)

// NewRouter constructs the HTTP handler with registered routes and middlewares
func NewRouter(
	healthH *handler.HealthHandler,
	catalogH *handler.CatalogHandler,
	invoiceH *handler.InvoiceHandler,
	authH *handler.AuthHandler,
	rebalanceH *handler.RebalanceHandler,
	authUC *usecase.AuthUseCase,
) http.Handler {
	mux := http.NewServeMux()

	authMiddleware := middleware.RequireAuth(authUC)

	// 1. Health check (Public)
	mux.HandleFunc("GET /health", healthH.HealthCheck)

	// 2. Authentication routes
	loginLimiter := middleware.NewRateLimiter(5, 1*time.Minute)
	mux.Handle("POST /api/v1/auth/login", loginLimiter(http.HandlerFunc(authH.Login)))
	mux.Handle("POST /api/v1/auth/logout", authMiddleware(http.HandlerFunc(authH.Logout)))
	mux.Handle("GET /api/v1/auth/sessions", authMiddleware(http.HandlerFunc(authH.ListSessions)))
	mux.Handle("POST /api/v1/auth/sessions/{id}/revoke", authMiddleware(http.HandlerFunc(authH.RevokeSession)))
	mux.Handle("POST /api/v1/auth/sessions/terminate-others", authMiddleware(http.HandlerFunc(authH.TerminateOtherSessions)))

	// 3. Catalog routes (Networks, Currencies - Public)
	mux.HandleFunc("GET /api/v1/networks", catalogH.ListNetworks)
	mux.HandleFunc("GET /api/v1/networks/{network_id}/currencies", catalogH.ListCurrencies)

	// 4. Invoice & Rates routes
	mux.HandleFunc("GET /api/v1/rates", invoiceH.GetRates)                              // Public (Ticker)
	mux.HandleFunc("POST /api/v1/invoices", invoiceH.CreateInvoice)                    // Public (Checkout)
	mux.HandleFunc("GET /api/v1/invoices/{id}", invoiceH.GetInvoice)                   // Public (Checkout)
	mux.HandleFunc("GET /api/v1/invoices/number/{number}", invoiceH.GetInvoiceByNumber) // Public (Checkout)
	mux.Handle("GET /api/v1/invoices", authMiddleware(http.HandlerFunc(invoiceH.ListInvoices))) // Protected

	// 5. HD-Wallet & Rebalancing routes (All Protected)
	mux.Handle("GET /api/v1/rebalance/wallets", authMiddleware(http.HandlerFunc(rebalanceH.ListWallets)))
	mux.Handle("GET /api/v1/rebalance/ton", authMiddleware(http.HandlerFunc(rebalanceH.GetTONTreasury)))
	mux.Handle("POST /api/v1/rebalance/sweep", authMiddleware(http.HandlerFunc(rebalanceH.SweepWallet)))
	mux.Handle("POST /api/v1/rebalance/sweep-batch", authMiddleware(http.HandlerFunc(rebalanceH.SweepBatch)))
	mux.Handle("GET /api/v1/rebalance/estimate", authMiddleware(http.HandlerFunc(rebalanceH.EstimateGas)))
	mux.Handle("GET /api/v1/rebalance/security", authMiddleware(http.HandlerFunc(rebalanceH.SecuritySpecs)))
	mux.Handle("GET /api/v1/rebalance/records", authMiddleware(http.HandlerFunc(rebalanceH.ListRecords)))

	// Apply Middlewares in chain (Outer to Inner)
	var h http.Handler = mux
	h = middleware.Cors(h)
	h = middleware.Logging(h)
	h = middleware.Recovery(h)

	return h
}

