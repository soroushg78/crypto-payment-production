import React, { useState, useMemo } from 'react';
import { invoiceApi } from '../api/invoiceApi';
import {
  BookOpen,
  Zap,
  Send,
  Loader2,
  Copy,
  Check,
  Shield,
  Terminal,
  RefreshCw,
  Search,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Key,
  Layers,
  Database,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function ApiDocsPage({ onShowToast }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedEndpoints, setExpandedEndpoints] = useState({});
  const [activeWebhookLang, setActiveWebhookLang] = useState('go');
  const [copiedKey, setCopiedKey] = useState(null);

  // Interactive Tester States
  const [testEndpoint, setTestEndpoint] = useState('create_invoice');
  const [testNetwork, setTestNetwork] = useState('bsc');
  const [testCurrency, setTestCurrency] = useState('usdt');
  const [testAmount, setTestAmount] = useState('15.00');
  const [testTelegramUser, setTestTelegramUser] = useState('babasoroush');
  const [testLimit, setTestLimit] = useState('10');
  const [testInvoiceId, setTestInvoiceId] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testStatusCode, setTestStatusCode] = useState(null);

  const baseUrl = window.location.origin;

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onShowToast?.('Copied to clipboard!', 'success');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleEndpoint = (id) => {
    setExpandedEndpoints((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const expandAll = () => {
    const all = {};
    ALL_ENDPOINTS.forEach((ep) => (all[ep.id] = true));
    setExpandedEndpoints(all);
  };

  const collapseAll = () => {
    setExpandedEndpoints({});
  };

  // 16 Full Endpoints Specification
  const ALL_ENDPOINTS = [
    // 1. System & Auth
    {
      id: 'get-health',
      category: 'system',
      categoryName: 'System & Health',
      method: 'GET',
      path: '/health',
      title: 'Service Health Check',
      description: 'Public health probe for container orchestrators (Docker, Kubernetes) and uptime monitors. Returns service readiness status.',
      parameters: [],
      curl: `curl -X GET ${baseUrl}/health`,
      responseCode: 200,
      response: {
        status: 'healthy',
        service: 'crypto-service'
      }
    },
    {
      id: 'post-auth-login',
      category: 'system',
      categoryName: 'System & Health',
      method: 'POST',
      path: '/api/v1/auth/login',
      title: 'Administrator Login & Session Issuance',
      description: 'Authenticates administrative operators and issues a signed JWT session cookie (`crypto_admin_session`) valid for 24 hours. Protected with a brute-force rate limiter (5 attempts per minute).',
      parameters: [
        { name: 'username', type: 'string', in: 'body', req: true, desc: 'Admin username' },
        { name: 'password', type: 'string', in: 'body', req: true, desc: 'Admin secret password' }
      ],
      curl: `curl -X POST ${baseUrl}/api/v1/auth/login \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "username": "admin",\n    "password": "StrongAdminPassword123!"\n  }'`,
      responseCode: 200,
      response: {
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwibmFtZSI6ImFkbWluIiwiZXhwIjoxNzkzODgyNDAwfQ...',
        expires_at: '2026-11-05T12:00:00Z',
        user: {
          id: '1',
          username: 'admin',
          role: 'admin'
        }
      }
    },

    // 2. Catalog & Rates
    {
      id: 'get-networks',
      category: 'catalog',
      categoryName: 'Catalog & Oracle',
      method: 'GET',
      path: '/api/v1/networks',
      title: 'List Supported Blockchain Networks',
      description: 'Retrieves all blockchain networks currently active in the payment engine along with their native symbols and testnet flags.',
      parameters: [],
      curl: `curl -X GET ${baseUrl}/api/v1/networks`,
      responseCode: 200,
      response: [
        { id: 'bsc', name: 'BNB Smart Chain (BSC)', native_symbol: 'BNB', is_testnet: true, is_active: true },
        { id: 'eth', name: 'Ethereum (ETH)', native_symbol: 'ETH', is_testnet: true, is_active: true },
        { id: 'ton', name: 'The Open Network (TON)', native_symbol: 'GRAM', is_testnet: false, is_active: true }
      ]
    },
    {
      id: 'get-currencies',
      category: 'catalog',
      categoryName: 'Catalog & Oracle',
      method: 'GET',
      path: '/api/v1/networks/{network_id}/currencies',
      title: 'List Currencies by Network',
      description: 'Fetches tokens and settlement assets supported on a specific blockchain network (e.g. USDT BEP-20 vs ERC-20).',
      parameters: [
        { name: 'network_id', type: 'string', in: 'path', req: true, desc: 'Target network identifier: "bsc", "eth", or "ton"' }
      ],
      curl: `curl -X GET ${baseUrl}/api/v1/networks/bsc/currencies`,
      responseCode: 200,
      response: [
        { id: 'usdt-bsc', network_id: 'bsc', symbol: 'USDT', name: 'Tether USD', decimals: 18, is_token: true },
        { id: 'bnb-native', network_id: 'bsc', symbol: 'BNB', name: 'Binance Coin', decimals: 18, is_token: false }
      ]
    },
    {
      id: 'get-rates',
      category: 'catalog',
      categoryName: 'Catalog & Oracle',
      method: 'GET',
      path: '/api/v1/rates',
      title: 'Live Cascade Price Oracle',
      description: 'Fetches real-time USD exchange rates through a multi-exchange cascade fallback: 1. Wallex -> 2. Nobitex -> 3. Ramzinex -> 4. Static In-Memory Fallback.',
      parameters: [],
      curl: `curl -X GET ${baseUrl}/api/v1/rates`,
      responseCode: 200,
      response: {
        USDT: 1.0,
        BNB: 702.5,
        ETH: 2326.1,
        GRAM: 1.202
      }
    },

    // 3. Invoices API
    {
      id: 'post-invoices',
      category: 'invoices',
      categoryName: 'Invoices API',
      method: 'POST',
      path: '/api/v1/invoices',
      title: 'Create Payment Invoice',
      description: 'Issues a new payment invoice and derives a fresh isolated HD-Wallet deposit address (for BSC and ETH) or generates a unique payment memo targeting the Master Treasury (for TON).',
      parameters: [
        { name: 'amount_usd', type: 'number', in: 'body', req: true, desc: 'Invoice fiat valuation in USD (e.g. 25.00)' },
        { name: 'network', type: 'string', in: 'body', req: true, desc: 'Target blockchain: "bsc", "eth", or "ton"' },
        { name: 'currency', type: 'string', in: 'body', req: true, desc: 'Asset symbol: "usdt", "bnb", "eth", or "gram"' },
        { name: 'username', type: 'string', in: 'body', req: false, desc: 'Customer Telegram username (e.g. "babasoroush")' },
        { name: 'telegram_id', type: 'integer', in: 'body', req: false, desc: 'Numeric customer identifier (e.g. 123456789)' }
      ],
      curl: `curl -X POST ${baseUrl}/api/v1/invoices \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "amount_usd": 25.00,\n    "network": "bsc",\n    "currency": "usdt",\n    "username": "babasoroush"\n  }'`,
      responseCode: 201,
      response: {
        id: 'e30c4516-724f-4a35-862d-0e42d744f488',
        invoice_number: 'INV-2026-c288bf',
        status: 'PENDING',
        amount_usd: 25.0,
        crypto_amount: 25.0,
        currency: 'USDT',
        network: 'bsc',
        pay_address: '0xa243EC5b21cfFE64499115a398768672a78C02ef',
        derivation_index: 1,
        memo: '',
        created_at: '2026-11-04T12:00:00Z',
        expires_at: '2026-11-04T13:00:00Z'
      }
    },
    {
      id: 'get-invoices',
      category: 'invoices',
      categoryName: 'Invoices API',
      method: 'GET',
      path: '/api/v1/invoices',
      title: 'List Invoices (Paginated)',
      description: 'Queries recent invoices from PostgreSQL ordered by creation date descending with live status, deposit addresses, and tx hashes.',
      parameters: [
        { name: 'limit', type: 'integer', in: 'query', req: false, desc: 'Max records to return (default 50, max 200)' }
      ],
      curl: `curl -X GET "${baseUrl}/api/v1/invoices?limit=20"`,
      responseCode: 200,
      response: [
        {
          id: 'e30c4516-724f-4a35-862d-0e42d744f488',
          invoice_number: 'INV-2026-c288bf',
          status: 'PAID',
          amount_usd: 25.0,
          currency: 'USDT',
          network: 'bsc',
          tx_hash: '0x892ac4b1...e94f',
          created_at: '2026-11-04T12:00:00Z'
        }
      ]
    },
    {
      id: 'get-invoice-by-id',
      category: 'invoices',
      categoryName: 'Invoices API',
      method: 'GET',
      path: '/api/v1/invoices/{id}',
      title: 'Get Invoice by UUID',
      description: 'Retrieves detailed state of an invoice by its unique internal UUID, including blockchain confirmations and paid timestamp.',
      parameters: [
        { name: 'id', type: 'string', in: 'path', req: true, desc: 'Invoice UUID (e.g. "e30c4516-724f-4a35-862d-0e42d744f488")' }
      ],
      curl: `curl -X GET ${baseUrl}/api/v1/invoices/e30c4516-724f-4a35-862d-0e42d744f488`,
      responseCode: 200,
      response: {
        id: 'e30c4516-724f-4a35-862d-0e42d744f488',
        invoice_number: 'INV-2026-c288bf',
        status: 'PAID',
        amount_usd: 25.0,
        crypto_amount: 25.0,
        currency: 'USDT',
        network: 'bsc',
        pay_address: '0xa243EC5b21cfFE64499115a398768672a78C02ef',
        tx_hash: '0x892ac4b1...e94f',
        confirmations: 15,
        paid_at: '2026-11-04T12:05:00Z'
      }
    },
    {
      id: 'get-invoice-by-number',
      category: 'invoices',
      categoryName: 'Invoices API',
      method: 'GET',
      path: '/api/v1/invoices/number/{number}',
      title: 'Get Invoice by Invoice Number',
      description: 'Looks up an invoice by its human-readable reference number (e.g. "INV-2026-6117d9") typically shown on user receipts.',
      parameters: [
        { name: 'number', type: 'string', in: 'path', req: true, desc: 'Invoice human-readable number' }
      ],
      curl: `curl -X GET ${baseUrl}/api/v1/invoices/number/INV-2026-c288bf`,
      responseCode: 200,
      response: {
        id: 'e30c4516-724f-4a35-862d-0e42d744f488',
        invoice_number: 'INV-2026-c288bf',
        status: 'PAID',
        amount_usd: 25.0,
        currency: 'USDT',
        network: 'bsc'
      }
    },

    // 4. Rebalancing & Treasury API
    {
      id: 'get-rebalance-wallets',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'GET',
      path: '/api/v1/rebalance/wallets',
      title: 'List Derived HD Wallets & Balances',
      description: 'Queries live on-chain balances (native gas coin & USDT token) across all active customer deposit addresses derived via BIP-44.',
      parameters: [
        { name: 'network', type: 'string', in: 'query', req: false, desc: 'Blockchain network: "bsc" (default) or "eth"' }
      ],
      curl: `curl -X GET "${baseUrl}/api/v1/rebalance/wallets?network=eth"`,
      responseCode: 200,
      response: [
        {
          index: 1,
          address: '0xa243EC5b21cfFE64499115a398768672a78C02ef',
          native_balance: '0.002264',
          token_balance: '50.00',
          has_funds: true,
          needs_gas: false
        },
        {
          index: 6,
          address: '0x3e7c85...B341f7',
          native_balance: '0.000000',
          token_balance: '50.00',
          has_funds: true,
          needs_gas: true
        }
      ]
    },
    {
      id: 'get-rebalance-ton',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'GET',
      path: '/api/v1/rebalance/ton',
      title: 'TON Master Treasury Status',
      description: 'Queries the centralized TON treasury master wallet balance and recent inbound memo-tagged payment transactions.',
      parameters: [],
      curl: `curl -X GET ${baseUrl}/api/v1/rebalance/ton`,
      responseCode: 200,
      response: {
        treasury_address: 'UQDRW1hBJ7uPVffzd_AGaB4DS0LNNp0WfVGO0k03DqQmUHWX',
        balance_ton: 0.142857,
        is_connected: true,
        network: 'ton-mainnet',
        recent_transactions_count: 5
      }
    },
    {
      id: 'post-sweep',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'POST',
      path: '/api/v1/rebalance/sweep',
      title: 'Single Wallet Sweep & Multi-Vault Split',
      description: 'Executes non-custodial rebalancing for a single derived deposit address. If gas is insufficient, Gas Station delivers automated refuel. Distributes funds to single or multiple destination vaults (Multi-Vault Split).',
      parameters: [
        { name: 'network_id', type: 'string', in: 'body', req: true, desc: 'Network: "bsc" or "eth"' },
        { name: 'derivation_index', type: 'integer', in: 'body', req: true, desc: 'BIP-44 account index (>= 1)' },
        { name: 'asset', type: 'string', in: 'body', req: true, desc: 'Asset: "USDT", "BNB", or "ETH"' },
        { name: 'vault_splits', type: 'array', in: 'body', req: false, desc: 'Optional destination split array (must sum to 100%)' },
        { name: 'real_broadcast', type: 'boolean', in: 'body', req: false, desc: 'true for live on-chain broadcast; false for dry-run simulation' }
      ],
      curl: `curl -X POST ${baseUrl}/api/v1/rebalance/sweep \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "network_id": "eth",\n    "derivation_index": 1,\n    "asset": "USDT",\n    "vault_splits": [\n      { "address": "0x68f6a8ad065424a119590c52c522ead7166839bcb", "percentage": 80, "label": "Cold Storage" },\n      { "address": "0x50aba32243a5e6c13820056fb16c4e9fafc7aa700", "percentage": 20, "label": "Hot Reserve" }\n    ],\n    "real_broadcast": true\n  }'`,
      responseCode: 200,
      response: {
        success: true,
        network: 'eth',
        derivation_index: 1,
        asset: 'USDT',
        transferred_amount: '50.00',
        refuel_tx_hash: '0x713f006ccb41c07ae80ea21ae492...',
        sweep_tx_hash: '0x68f6a8ad065424a119590c52c522...',
        gas_cost_native: '0.00042',
        vault_splits_count: 2,
        executed_at: '2026-11-04T12:06:00Z'
      }
    },
    {
      id: 'post-sweep-batch',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'POST',
      path: '/api/v1/rebalance/sweep-batch',
      title: 'Batch Multi-Wallet Rebalance',
      description: 'Sequentially rebalances multiple derived customer addresses in a single API call, managing nonces and gas queueing automatically.',
      parameters: [
        { name: 'network_id', type: 'string', in: 'body', req: true, desc: 'Network: "bsc" or "eth"' },
        { name: 'derivation_indexes', type: 'array[int]', in: 'body', req: true, desc: 'List of derivation indices to sweep e.g. [1, 2, 3]' },
        { name: 'asset', type: 'string', in: 'body', req: true, desc: 'Asset to sweep e.g. "USDT" or "ALL"' },
        { name: 'vault_splits', type: 'array', in: 'body', req: false, desc: 'Optional destination splits' },
        { name: 'real_broadcast', type: 'boolean', in: 'body', req: false, desc: 'true for live broadcast' }
      ],
      curl: `curl -X POST ${baseUrl}/api/v1/rebalance/sweep-batch \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "network_id": "bsc",\n    "derivation_indexes": [1, 6, 7],\n    "asset": "USDT",\n    "real_broadcast": true\n  }'`,
      responseCode: 200,
      response: [
        { index: 1, success: true, sweep_tx_hash: '0x68f6a8ad...' },
        { index: 6, success: true, sweep_tx_hash: '0xe4d971c1...' },
        { index: 7, success: true, sweep_tx_hash: '0x50aba322...' }
      ]
    },
    {
      id: 'get-rebalance-estimate',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'GET',
      path: '/api/v1/rebalance/estimate',
      title: 'Pre-Flight Gas & Refuel Estimation',
      description: 'Simulates transaction execution on-chain to calculate required gas units, gas price, and whether a Gas Station fuel injection is necessary.',
      parameters: [
        { name: 'index', type: 'integer', in: 'query', req: true, desc: 'Derivation index (>= 1)' },
        { name: 'asset', type: 'string', in: 'query', req: true, desc: 'Asset: "USDT", "BNB", or "ETH"' },
        { name: 'network', type: 'string', in: 'query', req: false, desc: '"bsc" or "eth" (default bsc)' },
        { name: 'treasury_address', type: 'string', in: 'query', req: false, desc: 'Optional custom destination vault' }
      ],
      curl: `curl -X GET "${baseUrl}/api/v1/rebalance/estimate?index=1&asset=USDT&network=eth"`,
      responseCode: 200,
      response: {
        deposit_address: '0xa243EC5b21cfFE64499115a398768672a78C02ef',
        current_native_balance: '0.000000',
        gas_price_gwei: 0.124,
        estimated_gas_units: 65000,
        total_gas_cost_native: '0.000008',
        needs_refuel: true,
        recommended_refuel_amount: '0.000300'
      }
    },
    {
      id: 'get-rebalance-security',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'GET',
      path: '/api/v1/rebalance/security',
      title: 'Security Architecture Specifications',
      description: 'Returns cryptographic architectural guarantees: BIP-44 key derivation path, zero database private key storage, and Master Gas Station policy.',
      parameters: [],
      curl: `curl -X GET ${baseUrl}/api/v1/rebalance/security`,
      responseCode: 200,
      response: {
        derivation_standard: "BIP-44 (m/44'/60'/0'/0/i)",
        key_storage: 'Zero Private Keys Stored in Database',
        derivation_method: 'Deterministic xPub Public Key Derivation',
        gas_station_policy: 'Index 0 Dedicated Master Gas Funder Wallet',
        supported_evm_chains: ['BSC (ChainID 56/97)', 'Ethereum (ChainID 1/11155111)']
      }
    },
    {
      id: 'get-rebalance-records',
      category: 'treasury',
      categoryName: 'Rebalancing & Treasury',
      method: 'GET',
      path: '/api/v1/rebalance/records',
      title: 'Rebalancing Audit Logs & History',
      description: 'Audit log of past rebalance executions, including source indices, destination vaults, asset amounts, gas costs, and on-chain tx hashes.',
      parameters: [
        { name: 'limit', type: 'integer', in: 'query', req: false, desc: 'Records limit (default 50)' }
      ],
      curl: `curl -X GET "${baseUrl}/api/v1/rebalance/records?limit=50"`,
      responseCode: 200,
      response: [
        {
          id: 14,
          network: 'eth',
          derivation_index: 1,
          asset: 'USDT',
          amount: '10.00',
          destination_address: '0xaff24acd08c51cDaAcED358533A01f37634580c5',
          tx_hash: '0x68f6a8ad065424a119590c52c522ead7166839bcb2b4bedf9a8b384c6c8bdc44',
          gas_fee: '0.000000',
          status: 'SUCCESS',
          created_at: '2026-11-04T12:07:00Z'
        }
      ]
    }
  ];

  // Filtering
  const filteredEndpoints = useMemo(() => {
    return ALL_ENDPOINTS.filter((ep) => {
      const matchesCategory = activeCategory === 'all' || ep.category === activeCategory;
      const matchesSearch =
        searchQuery === '' ||
        ep.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ep.method.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  // Interactive Tester Handler
  const handleRunTester = async () => {
    try {
      setIsTesting(true);
      setTestResult(null);
      setTestStatusCode(null);

      if (testEndpoint === 'create_invoice') {
        const isNumeric = /^\d+$/.test(testTelegramUser.trim());
        const res = await invoiceApi.createInvoice({
          amount_usd: parseFloat(testAmount),
          network: testNetwork,
          currency: testCurrency,
          telegramId: isNumeric ? parseInt(testTelegramUser.trim(), 10) : undefined,
          username: !isNumeric ? testTelegramUser.trim() : undefined
        });
        setTestStatusCode(201);
        setTestResult(res);
        onShowToast?.('Invoice created successfully!', 'success');
      } else if (testEndpoint === 'list_invoices') {
        const res = await invoiceApi.listInvoices(parseInt(testLimit, 10) || 10);
        setTestStatusCode(200);
        setTestResult(res);
        onShowToast?.('Invoices fetched!', 'success');
      } else if (testEndpoint === 'get_rates') {
        const res = await invoiceApi.getRates();
        setTestStatusCode(200);
        setTestResult(res);
        onShowToast?.('Live rates fetched!', 'success');
      } else if (testEndpoint === 'get_invoice_id') {
        if (!testInvoiceId) {
          throw new Error('Please enter an Invoice UUID');
        }
        const res = await invoiceApi.getInvoiceById(testInvoiceId.trim());
        setTestStatusCode(200);
        setTestResult(res);
        onShowToast?.('Invoice retrieved!', 'success');
      }
    } catch (err) {
      setTestStatusCode(err.response?.status || 500);
      setTestResult({
        error: err.message || 'Request failed',
        details: err.response?.data || null
      });
      onShowToast?.(`Request failed: ${err.message}`, 'error');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div
      dir="ltr"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1.5rem',
        direction: 'ltr',
        textAlign: 'left',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        color: '#f8fafc'
      }}
    >
      {/* 1. Top Hero Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #131722 0%, #0d111a 100%)',
          border: '1px solid #232a3b',
          borderRadius: '12px',
          padding: '1.5rem 1.75rem',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.4rem' }}>
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.1)',
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid rgba(56, 189, 248, 0.2)'
                }}
              >
                <BookOpen size={22} color="#38bdf8" />
              </div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: 700, margin: 0, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                Crypto Gateway & Treasury API Reference
              </h1>
              <span
                style={{
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: '#34d399',
                  border: '1px solid rgba(16, 185, 129, 0.25)',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '0.72rem',
                  fontWeight: 600
                }}
              >
                16 Endpoints Active
              </span>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.88rem', margin: '0.4rem 0 0.8rem 0', maxWidth: '880px', lineHeight: 1.5 }}>
              Complete technical specification of all 16 REST endpoints registered in <code style={{ color: '#38bdf8' }}>router.go</code>. Includes System Health, Administrator Authentication, Currencies Catalog, Cascade Price Oracles, Invoices Gateway, and the On-Chain Treasury Rebalancing Sweeper.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Base URL:</span>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: '#0a0d14',
                  border: '1px solid #1e2538',
                  borderRadius: '6px',
                  padding: '3px 10px',
                  fontFamily: 'monospace',
                  fontSize: '0.82rem',
                  color: '#38bdf8'
                }}
              >
                <span>{baseUrl}/api/v1</span>
                <button
                  onClick={() => copyToClipboard(`${baseUrl}/api/v1`, 'base-url')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    marginLeft: '8px',
                    cursor: 'pointer',
                    color: copiedKey === 'base-url' ? '#34d399' : '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 0
                  }}
                  title="Copy Base URL"
                >
                  {copiedKey === 'base-url' ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={expandAll}
              style={{
                background: '#161c2b',
                border: '1px solid #232c40',
                color: '#cbd5e1',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Expand All
            </button>
            <button
              onClick={collapseAll}
              style={{
                background: '#161c2b',
                border: '1px solid #232c40',
                color: '#cbd5e1',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '0.75rem',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Collapse All
            </button>
          </div>
        </div>
      </div>

      {/* 2. Category Filter & Search Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          background: '#0d111a',
          border: '1px solid #1f2738',
          borderRadius: '10px',
          padding: '0.75rem 1rem'
        }}
      >
        {/* Categories */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: 'All Endpoints (16)' },
            { id: 'system', label: 'System & Auth (2)' },
            { id: 'catalog', label: 'Catalog & Rates (3)' },
            { id: 'invoices', label: 'Invoices API (4)' },
            { id: 'treasury', label: 'Rebalancing & Sweeper (7)' },
            { id: 'webhook', label: 'Webhooks & HMAC' },
            { id: 'tester', label: 'Try It Out (Console)' }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: activeCategory === cat.id ? '#38bdf8' : '#1f2738',
                background: activeCategory === cat.id ? '#1e293b' : '#0a0d16',
                color: activeCategory === cat.id ? '#38bdf8' : '#94a3b8',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', minWidth: '240px' }}>
          <Search size={15} color="#64748b" style={{ position: 'absolute', left: '10px', top: '9px' }} />
          <input
            type="text"
            placeholder="Filter by path, method, or keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 10px 6px 32px',
              background: '#070a10',
              border: '1px solid #232c40',
              borderRadius: '6px',
              color: '#f8fafc',
              fontSize: '0.78rem',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      {/* 3. MAIN CONTENT: ENDPOINTS LISTING */}
      {activeCategory !== 'webhook' && activeCategory !== 'tester' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredEndpoints.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: '0.9rem' }}>
              No endpoints match your filter &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            filteredEndpoints.map((ep) => {
              const isExpanded = !!expandedEndpoints[ep.id];
              const isPost = ep.method === 'POST';

              return (
                <div
                  key={ep.id}
                  style={{
                    background: '#10141f',
                    border: '1px solid #202738',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
                  }}
                >
                  {/* Collapsible Header */}
                  <div
                    onClick={() => toggleEndpoint(ep.id)}
                    style={{
                      padding: '1rem 1.25rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      background: isExpanded ? '#141a29' : 'transparent',
                      borderBottom: isExpanded ? '1px solid #1f2738' : 'none',
                      transition: 'background 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          background: isPost ? '#059669' : '#2563eb',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.72rem',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          letterSpacing: '0.04em'
                        }}
                      >
                        {ep.method}
                      </span>
                      <code style={{ fontSize: '0.95rem', fontWeight: 600, color: '#38bdf8' }}>{ep.path}</code>
                      <span style={{ color: '#cbd5e1', fontSize: '0.84rem', fontWeight: 500 }}>— {ep.title}</span>
                      <span
                        style={{
                          background: '#161c2b',
                          color: '#64748b',
                          fontSize: '0.7rem',
                          padding: '2px 6px',
                          borderRadius: '4px'
                        }}
                      >
                        {ep.categoryName}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b' }}>
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>

                  {/* Expanded Body */}
                  {isExpanded && (
                    <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                      <p style={{ color: '#94a3b8', fontSize: '0.86rem', lineHeight: 1.5, margin: 0 }}>
                        {ep.description}
                      </p>

                      {/* Parameters Table */}
                      {ep.parameters.length > 0 && (
                        <div>
                          <h4 style={{ color: '#f1f5f9', fontSize: '0.85rem', margin: '0 0 0.5rem 0', fontWeight: 600 }}>
                            Parameters ({ep.parameters[0].in === 'body' ? 'JSON Body' : 'Query / Path'}):
                          </h4>
                          <div style={{ overflowX: 'auto', border: '1px solid #1e2638', borderRadius: '6px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                              <thead>
                                <tr style={{ background: '#0a0d16', borderBottom: '1px solid #1e2638', color: '#cbd5e1' }}>
                                  <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Name</th>
                                  <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Type</th>
                                  <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Location</th>
                                  <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Requirement</th>
                                  <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 600 }}>Description</th>
                                </tr>
                              </thead>
                              <tbody>
                                {ep.parameters.map((p, idx) => (
                                  <tr key={idx} style={{ borderBottom: idx < ep.parameters.length - 1 ? '1px solid #161c2b' : 'none' }}>
                                    <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: 600 }}>{p.name}</td>
                                    <td style={{ padding: '8px 12px', color: '#e2e8f0', fontFamily: 'monospace' }}>{p.type}</td>
                                    <td style={{ padding: '8px 12px', color: '#94a3b8' }}>{p.in}</td>
                                    <td style={{ padding: '8px 12px' }}>
                                      {p.req ? (
                                        <span style={{ color: '#f43f5e', background: 'rgba(244,63,94,0.1)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600 }}>
                                          REQUIRED
                                        </span>
                                      ) : (
                                        <span style={{ color: '#38bdf8', background: 'rgba(56,189,248,0.1)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600 }}>
                                          OPTIONAL
                                        </span>
                                      )}
                                    </td>
                                    <td style={{ padding: '8px 12px', color: '#94a3b8' }}>{p.desc}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Code Examples Grid */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        {/* cURL Request */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Request (cURL):</span>
                            <button
                              onClick={() => copyToClipboard(ep.curl, `curl-${ep.id}`)}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: copiedKey === `curl-${ep.id}` ? '#34d399' : '#38bdf8',
                                cursor: 'pointer',
                                fontSize: '0.72rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              {copiedKey === `curl-${ep.id}` ? <Check size={12} /> : <Copy size={12} />}
                              {copiedKey === `curl-${ep.id}` ? 'Copied' : 'Copy cURL'}
                            </button>
                          </div>
                          <div
                            style={{
                              background: '#090d16',
                              border: '1px solid #1a2233',
                              borderRadius: '6px',
                              padding: '0.8rem',
                              fontFamily: 'monospace',
                              fontSize: '0.76rem',
                              color: '#93c5fd',
                              overflowX: 'auto',
                              lineHeight: 1.5
                            }}
                          >
                            <pre style={{ margin: 0 }}>{ep.curl}</pre>
                          </div>
                        </div>

                        {/* JSON Response */}
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
                              Response ({ep.responseCode} {ep.responseCode === 201 ? 'Created' : 'OK'}):
                            </span>
                            <span style={{ fontSize: '0.7rem', color: '#34d399', fontWeight: 600 }}>application/json</span>
                          </div>
                          <div
                            style={{
                              background: '#090d16',
                              border: '1px solid #1a2233',
                              borderRadius: '6px',
                              padding: '0.8rem',
                              fontFamily: 'monospace',
                              fontSize: '0.76rem',
                              color: '#34d399',
                              overflowX: 'auto',
                              maxHeight: '220px',
                              lineHeight: 1.5
                            }}
                          >
                            <pre style={{ margin: 0 }}>{JSON.stringify(ep.response, null, 2)}</pre>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. WEBHOOKS TAB */}
      {activeCategory === 'webhook' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div
            style={{
              background: '#10141f',
              border: '1px solid #202738',
              borderRadius: '10px',
              padding: '1.5rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.6rem' }}>
              <Shield size={20} color="#38bdf8" />
              <h3 style={{ fontSize: '1.15rem', color: '#f8fafc', margin: 0, fontWeight: 700 }}>
                Webhook Notifications & Cryptographic Verification
              </h3>
            </div>

            <p style={{ color: '#94a3b8', fontSize: '0.88rem', lineHeight: 1.6, margin: '0 0 1.25rem 0' }}>
              When a customer's transaction is confirmed on-chain, the gateway dispatches an immediate <code>POST</code> request to your registered webhook URL. Every request contains an <code>X-Signature</code> header generated using <strong>HMAC-SHA256</strong> against the raw JSON payload to prevent spoofing and replay attacks.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '1.25rem' }}>
              {/* Webhook Payload */}
              <div>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.4rem' }}>
                  Webhook Event Payload (PAYMENT_CONFIRMED):
                </span>
                <div
                  style={{
                    background: '#090d16',
                    border: '1px solid #1a2233',
                    borderRadius: '6px',
                    padding: '0.9rem',
                    fontFamily: 'monospace',
                    fontSize: '0.78rem',
                    color: '#93c5fd',
                    overflowX: 'auto',
                    lineHeight: 1.5
                  }}
                >
                  <pre style={{ margin: 0 }}>{`{
  "event": "PAYMENT_CONFIRMED",
  "invoice_id": "0f0a9ee1-edf7-4650-b8c1-4f212ce63775",
  "invoice_number": "INV-2026-6117d9",
  "telegram_username": "babasoroush",
  "status": "PAID",
  "amount_usd": 15.00,
  "crypto_amount": 15.00,
  "currency": "USDT",
  "network": "bsc",
  "tx_hash": "0x892ac4b1...e94f",
  "pay_address": "0xb1c8EfF6dE12aa0B49B3d6cE86c7517C856b6D76",
  "paid_at": "2026-11-04T12:00:00Z"
}`}</pre>
                </div>
              </div>

              {/* Security Headers */}
              <div>
                <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600, display: 'block', marginBottom: '0.4rem' }}>
                  HTTP Security Headers Sent by Gateway:
                </span>
                <div style={{ border: '1px solid #1e2638', borderRadius: '6px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <tbody>
                      <tr style={{ background: '#0a0d16', borderBottom: '1px solid #1e2638' }}>
                        <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: 600 }}>Content-Type</td>
                        <td style={{ padding: '8px 12px', color: '#cbd5e1', fontFamily: 'monospace' }}>application/json</td>
                      </tr>
                      <tr style={{ background: '#090d16', borderBottom: '1px solid #1e2638' }}>
                        <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: 600 }}>X-Signature</td>
                        <td style={{ padding: '8px 12px', color: '#34d399', fontFamily: 'monospace' }}>Hex-encoded HMAC-SHA256 signature</td>
                      </tr>
                      <tr style={{ background: '#0a0d16', borderBottom: '1px solid #1e2638' }}>
                        <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: 600 }}>X-Event-Type</td>
                        <td style={{ padding: '8px 12px', color: '#cbd5e1', fontFamily: 'monospace' }}>PAYMENT_CONFIRMED</td>
                      </tr>
                      <tr style={{ background: '#090d16' }}>
                        <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#38bdf8', fontWeight: 600 }}>User-Agent</td>
                        <td style={{ padding: '8px 12px', color: '#cbd5e1', fontFamily: 'monospace' }}>CryptoPaymentGateway-Webhook/1.0</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Signature Verification Code Samples */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', color: '#f8fafc', fontWeight: 600 }}>
                  Signature Verification Snippet in Your Backend:
                </span>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {['go', 'python', 'nodejs', 'php'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setActiveWebhookLang(lang)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '4px',
                        border: '1px solid',
                        borderColor: activeWebhookLang === lang ? '#38bdf8' : '#273248',
                        background: activeWebhookLang === lang ? '#1e293b' : 'transparent',
                        color: activeWebhookLang === lang ? '#38bdf8' : '#94a3b8',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        textTransform: 'uppercase'
                      }}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div
                style={{
                  background: '#090d16',
                  border: '1px solid #1a2233',
                  borderRadius: '6px',
                  padding: '1rem',
                  fontFamily: 'monospace',
                  fontSize: '0.8rem',
                  color: '#a7f3d0',
                  overflowX: 'auto',
                  lineHeight: 1.6
                }}
              >
                {activeWebhookLang === 'go' && (
                  <pre style={{ margin: 0 }}>{`package main

import (
    "crypto/hmac"
    "crypto/sha256"
    "encoding/hex"
)

// VerifySignature checks HMAC-SHA256 signature against request body
func VerifySignature(rawPayload []byte, secretKey, headerSignature string) bool {
    mac := hmac.New(sha256.New, []byte(secretKey))
    mac.Write(rawPayload)
    expectedSignature := hex.EncodeToString(mac.Sum(nil))
    return hmac.Equal([]byte(expectedSignature), []byte(headerSignature))
}`}</pre>
                )}

                {activeWebhookLang === 'python' && (
                  <pre style={{ margin: 0 }}>{`import hmac
import hashlib

def verify_webhook_signature(raw_payload: bytes, secret_key: str, header_signature: str) -> bool:
    expected_sig = hmac.new(
        secret_key.encode('utf-8'),
        raw_payload,
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected_sig, header_signature)`}</pre>
                )}

                {activeWebhookLang === 'nodejs' && (
                  <pre style={{ margin: 0 }}>{`const crypto = require('crypto');

function verifyWebhookSignature(rawPayload, secretKey, headerSignature) {
    const expectedSig = crypto
        .createHmac('sha256', secretKey)
        .update(rawPayload)
        .digest('hex');
    return crypto.timingSafeEqual(
        Buffer.from(expectedSig, 'utf8'),
        Buffer.from(headerSignature, 'utf8')
    );
}`}</pre>
                )}

                {activeWebhookLang === 'php' && (
                  <pre style={{ margin: 0 }}>{`function verifyWebhookSignature($rawPayload, $secretKey, $headerSignature) {
    $expectedSignature = hash_hmac('sha256', $rawPayload, $secretKey);
    return hash_equals($expectedSignature, $headerSignature);
}`}</pre>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. TRY IT OUT (INTERACTIVE CONSOLE) */}
      {activeCategory === 'tester' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: '1.5rem' }}>
          {/* Controls Panel */}
          <div
            style={{
              background: '#10141f',
              border: '1px solid #202738',
              borderRadius: '10px',
              padding: '1.5rem',
              boxShadow: '0 2px 10px rgba(0,0,0,0.2)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <Zap size={20} color="#38bdf8" />
              <h3 style={{ fontSize: '1.15rem', color: '#f8fafc', margin: 0, fontWeight: 700 }}>
                Interactive API Console
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* Endpoint Selector */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                  Target Endpoint to Test:
                </label>
                <select
                  value={testEndpoint}
                  onChange={(e) => setTestEndpoint(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    background: '#090d16',
                    border: '1px solid #232c40',
                    borderRadius: '6px',
                    color: '#f8fafc',
                    fontSize: '0.85rem'
                  }}
                >
                  <option value="create_invoice">POST /api/v1/invoices (Create Payment Invoice)</option>
                  <option value="list_invoices">GET /api/v1/invoices (List Invoices)</option>
                  <option value="get_rates">GET /api/v1/rates (Live Price Oracle Rates)</option>
                  <option value="get_invoice_id">GET /api/v1/invoices/{'{id}'} (Get by UUID)</option>
                </select>
              </div>

              {testEndpoint === 'create_invoice' && (
                <>
                  {/* Network Selector */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                      Blockchain Network:
                    </label>
                    <select
                      value={testNetwork}
                      onChange={(e) => {
                        const net = e.target.value;
                        setTestNetwork(net);
                        if (net === 'ton') setTestCurrency('gram');
                        else setTestCurrency('usdt');
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#090d16',
                        border: '1px solid #232c40',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '0.85rem'
                      }}
                    >
                      <option value="bsc">BNB Smart Chain (BSC - BEP-20)</option>
                      <option value="eth">Ethereum (ETH - ERC-20)</option>
                      <option value="ton">The Open Network (TON - Native)</option>
                    </select>
                  </div>

                  {/* Currency Selector */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                      Settlement Currency:
                    </label>
                    <select
                      value={testCurrency}
                      onChange={(e) => setTestCurrency(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#090d16',
                        border: '1px solid #232c40',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '0.85rem'
                      }}
                    >
                      {testNetwork === 'bsc' && (
                        <>
                          <option value="usdt">Tether USD (USDT BEP-20)</option>
                          <option value="bnb">BNB (Native Coin)</option>
                        </>
                      )}
                      {testNetwork === 'eth' && (
                        <>
                          <option value="usdt">Tether USD (USDT ERC-20)</option>
                          <option value="eth">ETH (Native Coin)</option>
                        </>
                      )}
                      {testNetwork === 'ton' && <option value="gram">GRAM (TON Native Coin)</option>}
                    </select>
                  </div>

                  {/* Amount USD */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                      Invoice Amount (USD):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={testAmount}
                      onChange={(e) => setTestAmount(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#090d16',
                        border: '1px solid #232c40',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Customer ID / Username */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                      Customer Identifier (Telegram Username / ID):
                    </label>
                    <input
                      type="text"
                      value={testTelegramUser}
                      onChange={(e) => setTestTelegramUser(e.target.value)}
                      placeholder="e.g. babasoroush or 12345678"
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: '#090d16',
                        border: '1px solid #232c40',
                        borderRadius: '6px',
                        color: '#f8fafc',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </>
              )}

              {testEndpoint === 'list_invoices' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                    Records Limit:
                  </label>
                  <input
                    type="number"
                    value={testLimit}
                    onChange={(e) => setTestLimit(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      background: '#090d16',
                      border: '1px solid #232c40',
                      borderRadius: '6px',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}

              {testEndpoint === 'get_invoice_id' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#cbd5e1', marginBottom: '0.4rem' }}>
                    Invoice UUID:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. e30c4516-724f-4a35-862d-0e42d744f488"
                    value={testInvoiceId}
                    onChange={(e) => setTestInvoiceId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      background: '#090d16',
                      border: '1px solid #232c40',
                      borderRadius: '6px',
                      color: '#f8fafc',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              )}

              {/* Send Button */}
              <button
                onClick={handleRunTester}
                disabled={isTesting}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  padding: '10px 16px',
                  background: isTesting ? '#1e293b' : 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: isTesting ? 'not-allowed' : 'pointer',
                  marginTop: '0.5rem',
                  boxShadow: '0 2px 8px rgba(2, 132, 199, 0.3)'
                }}
              >
                {isTesting ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    Executing Request...
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    Send Live Request
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Response Display */}
          <div
            style={{
              background: '#10141f',
              border: '1px solid #202738',
              borderRadius: '10px',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.82rem', color: '#f8fafc', fontWeight: 600 }}>Live Response:</span>
              {testStatusCode && (
                <span
                  style={{
                    background: testStatusCode >= 200 && testStatusCode < 300 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    color: testStatusCode >= 200 && testStatusCode < 300 ? '#34d399' : '#f87171',
                    border: `1px solid ${testStatusCode >= 200 && testStatusCode < 300 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    fontFamily: 'monospace'
                  }}
                >
                  HTTP {testStatusCode}
                </span>
              )}
            </div>

            <div
              style={{
                background: '#090d16',
                border: '1px solid #1a2233',
                borderRadius: '6px',
                padding: '0.9rem',
                fontFamily: 'monospace',
                fontSize: '0.78rem',
                color: testStatusCode >= 400 ? '#f87171' : '#34d399',
                overflowY: 'auto',
                maxHeight: '400px',
                lineHeight: 1.5,
                flex: 1
              }}
            >
              {testResult ? (
                <pre style={{ margin: 0 }}>{JSON.stringify(testResult, null, 2)}</pre>
              ) : (
                <span style={{ color: '#475569' }}>
                  Select an endpoint, adjust parameters on the left, and click &ldquo;Send Live Request&rdquo; to test against the backend API.
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
