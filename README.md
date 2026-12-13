# ⚡ Non-Custodial Crypto Payment Gateway & Multi-Vault Treasury Rebalancer

[![Go](https://img.shields.io/badge/Go-1.27+-00ADD8?style=flat-square&logo=go&logoColor=white)](https://go.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![Architecture](https://img.shields.io/badge/Architecture-Clean%20Architecture%20%26%20SOLID-10B981?style=flat-square)](#6-backend-architecture-go-clean-architecture)

An enterprise-grade, **100% in-house and non-custodial** cryptocurrency payment gateway, on-chain settlement observer, multi-exchange price oracle, and **Many-to-Many Multi-Vault Treasury Rebalancer** supporting **BNB Smart Chain (BSC)**, **Ethereum (ETH)**, and **The Open Network (TON)**.

Designed with **Pure XPUB** zero-private-key server architecture, ephemeral RAM-only transaction signing, stateful admin session management, and strict Mainnet/Testnet isolation.

---

## Table of Contents

1. [Core Capabilities & Architectural Highlights](#1-core-capabilities--architectural-highlights)
2. [Tri-Network Strategy (BSC, Ethereum & TON)](#2-tri-network-strategy-bsc-ethereum--ton)
3. [Key Security & Pure XPUB Architecture](#3-key-security--pure-xpub-architecture)
4. [Many-to-Many Multi-Vault Sweeper & Gas Station](#4-many-to-many-multi-vault-sweeper--gas-station)
5. [Background Observer, Price Oracle & Session Security](#5-background-observer-price-oracle--session-security)
6. [Backend Architecture (Go Clean Architecture)](#6-backend-architecture-go-clean-architecture)
7. [Database Schema & ER Diagram](#7-database-schema--er-diagram)
8. [Frontend SPA Overview (React 19 + Vite)](#8-frontend-spa-overview-react-19--vite)
9. [REST API Reference](#9-rest-api-reference)
10. [Configuration & Deployment](#10-configuration--deployment)

---

## 1. Core Capabilities & Architectural Highlights

* **Zero Third-Party Gateway Fees:** Eliminates intermediary fees (typically 0.5%–2% in hosted gateways); only native blockchain network gas is paid.
* **Pure XPUB Server Architecture:** The server holds **zero private keys** on disk or in the database. Deposit addresses are derived deterministically from an Extended Public Key (`EVM_XPUB`).
* **Ephemeral RAM-Only Signing:** During treasury rebalancing, the operator's mnemonic is processed strictly in volatile RAM to derive child keys (`secp256k1` / `EIP-155`), sign transactions, broadcast via `eth_sendRawTransaction`, and leave zero persistence footprint.
* **Many-to-Many Multi-Vault Sweeping:** Split funds from any deposit wallet across up to 5 configurable vaults (e.g., 70% Cold Storage, 20% Hot Pool, 10% Gas Tank) with automatic sequential nonce management.
* **Automated Gas Station (Index `0`):** Automatically detects native gas deficits on ERC-20/BEP-20 USDT deposit wallets, refuels from the reserved Index `0` wallet with configurable mempool priority bumps, and waits for on-chain confirmation before sweeping.
* **Block Finality & TVM Exit-Code Protection:** Queries `"finalized"` blocks on EVM Mainnet (with `"latest"` on Testnet for fast iteration) and strictly validates TON Compute (`exit_code == 0`) & Action (`result_code == 0`) phases to prevent reverted/bounced transaction spoofing.
* **4-Layer Multi-Exchange Price Oracle:** Sequential waterfall cascade (`Wallex` ➔ `Nobitex` ➔ `Ramzinex` ➔ Stale/Static Fallback) with a 45-second thread-safe in-memory cache and concurrent rate fetching.
* **Stateful Admin Session Management:** PostgreSQL-backed `admin_sessions` with SHA-256 token hashing, device/IP tracking, per-session revocation, and one-click *"Terminate All Other Sessions"*.

---

## 2. Tri-Network Strategy (BSC, Ethereum & TON)

Because EVM chains and TON differ fundamentally in account and fee models, the gateway implements a dual-strategy architecture:

| Component | BNB Smart Chain (BSC / BEP-20) | Ethereum (ETH / ERC-20) | The Open Network (TON / W5) |
| :--- | :--- | :--- | :--- |
| **Supported Assets** | `USDT` (BEP-20), `BNB` (Native) | `USDT` (ERC-20), `ETH` (Native) | `GRAM` (Native TON) |
| **Address Strategy** | Dynamic per-invoice BIP-44 (`0x...`) | Dynamic per-invoice BIP-44 (`0x...`) | Single Master Treasury Vault |
| **Derivation Standard** | `m/44'/60'/0'/0/{index}` (via `EVM_XPUB`) | `m/44'/60'/0'/0/{index}` (via `EVM_XPUB`) | Unique Memo / Comment Routing |
| **Payment Matching** | Unique destination `pay_address` | Unique destination `pay_address` | Unique `pay_memo` (e.g., `ORD-9a4f21`) |
| **USDT Decimals** | `18` | `6` | — |
| **Rebalancing** | Multi-Vault Sweep + Auto Gas Station | Multi-Vault Sweep + Auto Gas Station | Zero-Gas Direct Treasury Inflow |

### Mainnet vs. Testnet Isolation

| Environment Setting | BSC | Ethereum | TON |
| :--- | :--- | :--- | :--- |
| **Mainnet RPC** | `https://bsc-dataseed.binance.org` | `https://eth.llamarpc.com` | `https://toncenter.com/api/v2` |
| **Testnet RPC** | `https://bsc-testnet.publicnode.com` | `https://ethereum-sepolia.publicnode.com` | `https://testnet.toncenter.com/api/v2` |
| **Mainnet USDT** | `0x55d398326f99059fF775485246999027B3197955` | `0xdAC17F958D2ee523a2206206994597C13D831ec7` | — |
| **Testnet USDT** | `0x337610d27c682E347C9cD60BD4b3b107C9d34dDd` | `0xaa8e23fb1079ea71e0a56f48a2aa51851d8433d0` | — |
| **Finality Policy** | Mainnet: `finalized` / Testnet: `latest` | Mainnet: `finalized` / Testnet: `latest` | Toncenter v2 + `exit_code == 0` |

---

## 3. Key Security & Pure XPUB Architecture

1. **Zero Private Keys on Server:**
   * Only `EVM_XPUB` is configured in the environment. The `deposit_addresses` table stores only `address` and `derivation_index`—there is no `private_key` column anywhere in PostgreSQL.
2. **Cross-Chain EVM Index Unification:**
   * Both BSC and Ethereum share the `m/44'/60'/0'/0/{index}` derivation path. To prevent address collisions across chains under concurrent requests, `address_repo.go` acquires a PostgreSQL transaction-scoped advisory lock (`SELECT pg_advisory_xact_lock(4460)`), ensuring every invoice receives a globally unique address.
3. **Reserved Gas Station Index (`0`):**
   * Derivation index `0` is strictly reserved for the Gas Station master wallet. Customer deposit addresses always start at index `>= 1`.
4. **Environment-Aware Index Isolation:**
   * Mainnet and Testnet derivation counters and invoice queries are isolated via `is_testnet` flags (`WHERE derivation_index > 0 AND is_testnet = $1`).
5. **Pre-Flight Mnemonic Verification:**
   * Before executing any sweep or batch sweep, the operator's 12-word phrase is validated against the server's configured XPUB at index `0` so invalid phrases fail immediately before any on-chain step runs.

---

## 4. Many-to-Many Multi-Vault Sweeper & Gas Station

Instead of sweeping funds into a single address, treasury operators can split balances across multiple vaults in one workflow:

```text
[Customer Deposit Wallets] (Index 1..N)
        │
        ▼  (Live Node Balance & Gas Estimation + RAM-Only Key Derivation)
┌──────────────────────────────────────────────────────────┐
│        Multi-Vault Split Rebalance Engine (1..5 Vaults)  │
└──────────────────────────────────────────────────────────┘
        │                   │                   │
        ▼ (70%)             ▼ (20%)             ▼ (10%)
[Cold Storage Vault]  [Hot Withdrawal Pool]  [Gas Tank Buffer]
```

* **Concurrent Wallet Inspection:** `TreasuryUseCase.ListWallets` uses an **8-worker Goroutine pool** with per-wallet parallel native & USDT RPC queries to eliminate loading bottlenecks.
* **Dynamic Gas Engine:** Queries `eth_gasPrice` and `eth_estimateGas` live from the node, adds `GAS_LIMIT_BUFFER` to prevent out-of-gas reverts, applies `GAS_PRICE_BUMP_PERCENT` on refuel transactions for fast mempool inclusion, and protects Gas Station nonces with a dedicated mutex (`gasStationMu`).

---

## 5. Background Observer, Price Oracle & Session Security

### On-Chain Settlement Observer
Started in `main.go` (`settlementUC.StartBackgroundObserver(ctx, 10*time.Second)`), the observer polls pending invoices every 10 seconds:
* **EVM (BSC / ETH):** Checks live native or USDT balance against a 98% threshold (and checks `nonce > 0` in case funds were already swept), verifies finality on Mainnet, and performs a pre-expiry live balance check before marking an invoice `EXPIRED`.
* **TON:** Fetches recent transactions via Toncenter v2, validates `ComputePh.Success && ComputePh.ExitCode == 0` and `Action.Success && Action.ResultCode == 0`, matches `pay_memo` and `amount`, and records the transaction hash.

### 4-Layer Multi-Exchange Price Oracle
Implemented in `backend/pkg/oracle` with 4 concurrent goroutines for `GetAllRates` (`USDT`, `BNB`, `ETH`, `GRAM`) and sequential cascade per symbol:
`In-Memory Cache (45s TTL)` ➔ `Wallex` ➔ `Nobitex` ➔ `Ramzinex` ➔ `Stale Cache / Static Fallback`.

### Stateful Admin Authentication
* **Routes Protected:** All `/api/v1/rebalance/*`, `/api/v1/auth/sessions*`, `/api/v1/auth/logout`, and `GET /api/v1/invoices` endpoints are guarded by `middleware.RequireAuth(authUC)`.
* **Token Verification:** Bearer tokens are hashed with SHA-256 and verified against `admin_sessions` (`is_revoked = FALSE` and `expires_at > NOW()`).
* **Brute-Force Protection:** `POST /api/v1/auth/login` is protected by an IP rate limiter (`5 requests / minute`).

---

## 6. Backend Architecture (Go Clean Architecture)

```text
backend/
├── cmd/
│   ├── server/main.go               # API server entrypoint, RPC/Oracle wiring & background observer
│   └── seed/main.go                 # Database reset, auto-migration & seeding CLI
├── internal/
│   ├── api/
│   │   ├── handler/                 # HTTP handlers (auth, catalog, health, invoice, rebalance, json)
│   │   ├── middleware/              # RequireAuth, RateLimiter, CORS, Logging, Recovery
│   │   └── router.go                # Go 1.22+ ServeMux routing & middleware chain
│   ├── config/config.go             # .env loader & dynamic Mainnet/Testnet RPC/Contract resolution
│   ├── database/
│   │   ├── pool.go, migrator.go, seed.go, sync.go
│   │   └── schema/                  # Embedded SQL migrations (001_users.sql .. 010_admin_sessions.sql)
│   ├── domain/                      # Pure domain entities, errors & repository interfaces
│   ├── repository/                  # PostgreSQL repositories (pgxpool)
│   └── usecase/                     # Business logic (auth, catalog, invoice, settlement, treasury, rebalance)
└── pkg/
    ├── evmrpc/                      # EVM JSON-RPC client, Gas Station & Multi-Vault EIP-155 signer
    ├── hdwallet/                    # BIP-44 XPUB address derivation & RAM-only private key derivation
    ├── logger/                      # Structured slog configuration
    ├── oracle/                      # Multi-exchange price oracle (Wallex, Nobitex, Ramzinex)
    └── tonrpc/                      # Toncenter v2 client & TVM exit_code verifier
```

---

## 7. Database Schema & ER Diagram

All 10 sequential SQL migrations are embedded into the Go binary via `go:embed` and executed automatically on startup:

```mermaid
erDiagram
    users ||--o{ deposit_addresses : "owns"
    users ||--o{ invoices : "places"
    networks ||--o{ currencies : "supports"
    networks ||--o{ deposit_addresses : "hosts"
    networks ||--o{ invoices : "processes"
    networks ||--o{ observed_transactions : "tracks"
    currencies ||--o{ invoices : "denominated_in"
    invoices ||--o{ observed_transactions : "settles"
    admins ||--o{ admin_sessions : "authenticates"

    admins {
        uuid id PK
        varchar username UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz last_login_at
    }

    admin_sessions {
        uuid id PK
        uuid admin_id FK
        varchar token_hash UK
        varchar ip_address
        varchar device_name
        boolean is_revoked
        timestamptz last_active_at
        timestamptz expires_at
    }

    deposit_addresses {
        uuid id PK
        uuid user_id FK
        varchar network_id FK
        text address
        varchar memo
        int derivation_index
        boolean is_assigned
        boolean is_testnet
    }

    invoices {
        uuid id PK
        varchar invoice_number UK
        uuid user_id FK
        uuid currency_id FK
        varchar network_id FK
        numeric amount_usd
        numeric crypto_amount
        numeric exchange_rate
        text pay_address
        varchar pay_memo
        varchar status
        boolean is_testnet
        timestamptz expires_at
        timestamptz paid_at
    }

    observed_transactions {
        uuid id PK
        uuid invoice_id FK
        varchar network_id FK
        text tx_hash
        text to_address
        numeric amount
        text memo
        varchar status
        boolean is_testnet
    }

    rebalance_records {
        uuid id PK
        varchar network_id
        int derivation_index
        text from_address
        text to_address
        varchar asset
        numeric amount
        numeric gas_fee_bnb
        text tx_hash
        varchar status
        boolean is_simulated
    }
```

---

## 8. Frontend SPA Overview (React 19 + Vite)

Located in `frontend/src/`, built with **React 19**, **Tailwind CSS**, **Lucide Icons**, and a custom dark glassmorphism UI:

* **`CheckoutPage.jsx`:** Network & currency selection, live USD-to-crypto conversion, QR code & memo display, and real-time payment polling.
* **`RebalancePage.jsx`:** Segregated tabs for BSC, Ethereum, and TON; live on-chain balance & gas estimation; Many-to-Many Multi-Vault split builder (up to 5 vaults totaling 100%); single & batch sweep execution with pre-flight mnemonic validation and step-by-step execution logs.
* **`RebalanceHistoryPage.jsx`:** KPI summary cards, asset/network filters, multi-vault split breakdown, and transaction hash search.
* **`HistoryPage.jsx`:** Full invoice & settlement ledger with status badges and oracle rate details.
* **`SessionsModal.jsx` & `LoginPage.jsx`:** Admin authentication and active session management (device/IP list, individual session revocation, and *"Terminate All Other Sessions"*).
* **`ApiDocsPage.jsx`:** Interactive built-in API documentation page.

---

## 9. REST API Reference

Base URL: `http://localhost:8080`

### Public Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check |
| `POST` | `/api/v1/auth/login` | Admin login (rate-limited: 5 req/min) |
| `GET` | `/api/v1/networks` | List active blockchain networks |
| `GET` | `/api/v1/networks/{network_id}/currencies` | List supported currencies for a network |
| `GET` | `/api/v1/rates` | Live USD prices from the 4-layer Oracle |
| `POST` | `/api/v1/invoices` | Create a new payment invoice & assign deposit address |
| `GET` | `/api/v1/invoices/{id}` | Get invoice status by UUID |
| `GET` | `/api/v1/invoices/number/{number}` | Get invoice status by invoice number |

### Protected Admin Endpoints (`Authorization: Bearer <token>`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/auth/logout` | Revoke current session |
| `GET` | `/api/v1/auth/sessions` | List all active admin sessions |
| `POST` | `/api/v1/auth/sessions/{id}/revoke` | Revoke a specific session |
| `POST` | `/api/v1/auth/sessions/terminate-others` | Revoke all sessions except the current one |
| `GET` | `/api/v1/invoices` | List all invoices (paginated/filtered) |
| `GET` | `/api/v1/rebalance/wallets?network=bsc\|eth` | Concurrently query derived wallet balances & sweep readiness |
| `GET` | `/api/v1/rebalance/ton` | Inspect TON Master Treasury balance & transactions |
| `GET` | `/api/v1/rebalance/estimate` | Estimate live gas fee & refuel deficit |
| `POST` | `/api/v1/rebalance/sweep` | Execute single-wallet Multi-Vault sweep |
| `POST` | `/api/v1/rebalance/sweep-batch` | Execute batch Multi-Vault sweep across multiple wallets |
| `GET` | `/api/v1/rebalance/security` | Inspect Pure XPUB & Gas Station security specs |
| `GET` | `/api/v1/rebalance/records` | List historical rebalance audit records |

<details>
<summary><strong>Example: Create Invoice & Multi-Vault Sweep Payloads</strong></summary>

```json
// POST /api/v1/invoices
{
  "network": "bsc",
  "currency": "usdt",
  "amount_usd": 25.0,
  "username": "@customer"
}
```

```json
// POST /api/v1/rebalance/sweep
{
  "network_id": "eth",
  "derivation_index": 1,
  "asset": "USDT",
  "mnemonic": "<12-word-bip39-phrase-processed-in-ram-only>",
  "vault_splits": [
    { "label": "Cold Storage", "address": "0x1111111111111111111111111111111111111111", "percentage": 70 },
    { "label": "Hot Pool",     "address": "0x2222222222222222222222222222222222222222", "percentage": 20 },
    { "label": "Gas Tank",     "address": "0x3333333333333333333333333333333333333333", "percentage": 10 }
  ]
}
```

</details>

---

## 10. Configuration & Deployment

### Environment Variables (`crypto.env`)

Create a `crypto.env` file (never commit real secrets or mnemonics to version control):

```env
# Mode: true = Testnet (Sepolia / BSC Testnet / TON Testnet), false = Mainnet
IS_TESTNET=true

PORT=8080
HOST=0.0.0.0
APP_ENV=production
LOG_LEVEL=info

# PostgreSQL
DATABASE_URL=postgres://postgres:your_strong_password@127.0.0.1:5432/wallet_ledger?sslmode=disable

# Pure XPUB (Zero Private Keys on Server)
EVM_XPUB=xpub6...

# TON Treasury Addresses
TON_TREASURY_WALLET=UQ...
TON_TESTNET_TREASURY_WALLET=0Q...

# RPC Endpoints (Mainnet & Testnet)
BSC_MAINNET_RPC_ENDPOINT=https://bsc-dataseed.binance.org
BSC_TESTNET_RPC_ENDPOINT=https://bsc-testnet.publicnode.com
ETH_MAINNET_RPC_ENDPOINT=https://eth.llamarpc.com
ETH_TESTNET_RPC_ENDPOINT=https://ethereum-sepolia.publicnode.com
TON_MAINNET_ENDPOINT=https://toncenter.com/api/v2
TON_TESTNET_ENDPOINT=https://testnet.toncenter.com/api/v2

# Gas Engine Tuning
GAS_MIN_REFUEL_ETH=0.0003
GAS_MIN_REFUEL_BNB=0.0005
GAS_PRICE_BUMP_PERCENT=15
GAS_LIMIT_BUFFER=5000
```

### Local Development

**Backend (Go):**
```bash
cd backend
go run ./cmd/server
```

**Frontend (React + Vite):**
```bash
cd frontend
npm install
npm run dev
```

### Docker Compose Deployment

```bash
docker compose up -d --build
```
The backend binary automatically executes embedded SQL migrations (`001`–`010`) and seeds supported networks, currencies, and the initial admin account on startup.
