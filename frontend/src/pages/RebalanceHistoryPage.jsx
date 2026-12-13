import React, { useState, useEffect } from 'react';
import { rebalanceApi } from '../api/rebalanceApi';
import { getExplorerUrl } from '../utils/crypto';
import {
  RefreshCw,
  Search,
  AlertTriangle,
  Loader2,
  Inbox,
  Copy,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Split,
  Landmark,
  Eye,
  Check,
  Wallet,
  Fuel,
  Clock,
  ArrowRight,
  ShieldCheck,
  Layers
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '../components/ui/dialog';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

export default function RebalanceHistoryPage({ onShowToast, onNavigateToRebalance }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [networkFilter, setNetworkFilter] = useState('ALL'); // 'ALL', 'BSC', 'ETH'
  const [assetFilter, setAssetFilter] = useState('ALL'); // 'ALL', 'USDT', 'NATIVE'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordForModal, setSelectedRecordForModal] = useState(null);
  const [copiedKey, setCopiedKey] = useState(null);

  const fetchRecords = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError('');

      const res = await rebalanceApi.getRebalanceRecords(150);
      const list = Array.isArray(res) ? res : res?.data || [];
      setRecords(list);

      if (isManual) {
        onShowToast?.('سوابق ریبالانسینگ مستقیماً از دیتابیس به‌روزرسانی شد', 'success');
      }
    } catch (err) {
      console.error('Failed to fetch rebalance records:', err);
      setError(err.message || 'خطا در ارتباط با سرور و دیتابیس');
      if (isManual) {
        onShowToast?.(`خطا در استعلام سوابق: ${err.message}`, 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  const handleCopy = (text, key) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onShowToast?.('در کلیپ‌بورد کپی شد', 'success');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      const datePart = d.toLocaleDateString('fa-IR-u-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' });
      const timePart = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      return `${datePart} ${timePart}`;
    } catch {
      return dateStr;
    }
  };

  const formatAmount = (amt, asset) => {
    if (amt === undefined || amt === null) return '0';
    const num = Number(amt);
    if (isNaN(num)) return amt;
    return asset === 'USDT' ? num.toFixed(2) : num.toFixed(6);
  };

  const isSuccess = (status) => {
    const s = (status || '').toUpperCase();
    return s === 'COMPLETED' || s === 'SUCCESS' || s === 'CONFIRMED';
  };

  // Parse comma-separated or single tx hashes
  const parseTxHashes = (txHashStr) => {
    if (!txHashStr) return [];
    return txHashStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  };

  // Parses destination vaults from to_address string or structured JSON
  const parseDestinations = (toAddress, totalAmount, asset, parentTxHash) => {
    if (!toAddress) return [];

    const parentHashes = parseTxHashes(parentTxHash);
    const trimmed = toAddress.trim();

    // 1. Check if structured JSON (from modern backend)
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        const list = Array.isArray(parsed) ? parsed : (parsed.splits || []);
        if (list.length > 0) {
          return list.map((item, idx) => ({
            id: idx + 1,
            label: item.label || `مقصد #${idx + 1}`,
            address: item.vault_address || item.address || '',
            percentage: Number(item.percentage) || Math.round(100 / list.length),
            amount: Number(item.amount) !== undefined ? Number(item.amount) : (totalAmount ? (totalAmount * (Number(item.percentage) || 0)) / 100 : 0),
            tx_hash: item.tx_hash || parentHashes[idx] || '',
            asset: asset || 'USDT'
          }));
        }
      } catch {
        // Fall back to string parsing if JSON parsing fails
      }
    }

    // 2. Multi-Vault text format: "Multi-Vault: ..."
    if (trimmed.startsWith('Multi-Vault:')) {
      const raw = trimmed.replace('Multi-Vault:', '').trim();
      const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);

      return parts.map((part, idx) => {
        // Matches: "Label [0x...] (percentage%:amount)" or "Label(percentage%:amount)"
        const regex = /^(.*?)(?:\[(.*?)\])?\s*\((\d+(?:\.\d+)?)%\s*:\s*([0-9.]+)\)$/;
        const match = part.match(regex);
        if (match) {
          return {
            id: idx + 1,
            label: match[1]?.trim() || `مقصد #${idx + 1}`,
            address: match[2]?.trim() || '',
            percentage: parseFloat(match[3]),
            amount: parseFloat(match[4]),
            tx_hash: parentHashes[idx] || '',
            asset: asset || 'USDT'
          };
        }
        return {
          id: idx + 1,
          label: part,
          address: '',
          percentage: Math.round(100 / parts.length),
          amount: totalAmount ? totalAmount / parts.length : 0,
          tx_hash: parentHashes[idx] || '',
          asset: asset || 'USDT'
        };
      });
    }

    // 3. Single destination vault
    return [
      {
        id: 1,
        label: 'خزانه اصلی خزانه‌داری (Master Vault)',
        address: trimmed,
        percentage: 100,
        amount: totalAmount || 0,
        tx_hash: parentHashes[0] || '',
        asset: asset || 'USDT'
      }
    ];
  };

  // Filter and Search logic
  const filteredRecords = records.filter((r) => {
    const net = (r.network_id || r.network || '').toLowerCase();
    const isEth = net === 'eth' || net.includes('ethereum');

    // 1. Network Filter
    if (networkFilter === 'BSC' && isEth) return false;
    if (networkFilter === 'ETH' && !isEth) return false;

    // 2. Asset Filter
    const asset = (r.asset || '').toUpperCase();
    if (assetFilter === 'USDT' && asset !== 'USDT') return false;
    if (assetFilter === 'NATIVE' && asset === 'USDT') return false;

    // 3. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTx = (r.tx_hash || '').toLowerCase().includes(q);
      const matchFrom = (r.from_address || '').toLowerCase().includes(q);
      const matchTo = (r.to_address || '').toLowerCase().includes(q);
      const matchIndex = String(r.derivation_index ?? '').includes(q);
      return matchTx || matchFrom || matchTo || matchIndex;
    }

    return true;
  });

  // Calculate high-level stats for BSC and ETH
  const bscRecords = records.filter((r) => {
    const net = (r.network_id || r.network || '').toLowerCase();
    return net === 'bsc' || net === '' || net.includes('bep');
  });

  const ethRecords = records.filter((r) => {
    const net = (r.network_id || r.network || '').toLowerCase();
    return net === 'eth' || net.includes('ethereum');
  });

  const bscCount = bscRecords.length;
  const ethCount = ethRecords.length;

  const totalGasBsc = bscRecords.reduce((sum, r) => sum + (Number(r.gas_fee_bnb ?? r.gas_fee) || 0), 0);
  const totalGasEth = ethRecords.reduce((sum, r) => sum + (Number(r.gas_fee_bnb ?? r.gas_fee) || 0), 0);

  return (
    <div className="card-panel">
      {/* Header and Controls */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.25rem',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <h2 className="card-title" style={{ margin: 0, color: '#fafafa', fontSize: '1.15rem' }}>
            سوابق ریبالانسینگ
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            className="btn-sim-action"
            onClick={() => fetchRecords(true)}
            disabled={loading || refreshing}
            style={{ padding: '0.6rem 1.25rem' }}
          >
            {refreshing ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                در حال بروزرسانی...
              </>
            ) : (
              <>
                <RefreshCw size={14} />
                به‌روزرسانی زنده از دیتابیس
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4 Metrics Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-title" style={{ color: '#fafafa' }}>کل عملیات ریبالانسینگ بایننس</div>
          <div className="stat-val" style={{ color: '#fafafa' }}>
            {bscCount}{' '}
            <span style={{ fontSize: '0.82rem', color: '#fafafa', fontWeight: 400 }}>تراکنش</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title" style={{ color: '#fafafa' }}>مجموع عملیات ریبالانسینگ اتریوم</div>
          <div className="stat-val" style={{ color: '#fafafa' }}>
            {ethCount}{' '}
            <span style={{ fontSize: '0.82rem', color: '#fafafa', fontWeight: 400 }}>تراکنش</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title" style={{ color: '#fafafa' }}>مجموع گس شبکه اتریوم</div>
          <div className="stat-val" dir="ltr" style={{ color: '#fafafa' }}>
            {totalGasEth.toFixed(5)}{' '}
            <span style={{ fontSize: '0.82rem', color: '#fafafa', fontWeight: 400 }}>ETH</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-title" style={{ color: '#fafafa' }}>مجموع گس شبکه بایننس</div>
          <div className="stat-val" dir="ltr" style={{ color: '#fafafa' }}>
            {totalGasBsc.toFixed(5)}{' '}
            <span style={{ fontSize: '0.82rem', color: '#fafafa', fontWeight: 400 }}>BNB</span>
          </div>
        </div>
      </div>

      {/* Filters and Search Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1rem',
          flexWrap: 'wrap',
          background: '#18181b',
          padding: '0.65rem 0.85rem',
          borderRadius: '8px',
          border: '1px solid #27272a'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          {/* Network Filter Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: '#fafafa', marginLeft: '0.35rem' }}>شبکه:</span>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: networkFilter === 'ALL' ? '1px solid #3f3f46' : '1px solid #27272a',
                background: networkFilter === 'ALL' ? '#27272a' : 'transparent',
                color: '#fafafa'
              }}
              onClick={() => setNetworkFilter('ALL')}
            >
              همه شبکه‌ها
            </button>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: networkFilter === 'BSC' ? '1px solid #f0b90b' : '1px solid #27272a',
                background: networkFilter === 'BSC' ? 'rgba(240, 185, 11, 0.15)' : 'transparent',
                color: networkFilter === 'BSC' ? '#f0b90b' : '#fafafa'
              }}
              onClick={() => setNetworkFilter('BSC')}
            >
              بایننس (BSC)
            </button>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: networkFilter === 'ETH' ? '1px solid #818cf8' : '1px solid #27272a',
                background: networkFilter === 'ETH' ? 'rgba(98, 126, 234, 0.15)' : 'transparent',
                color: networkFilter === 'ETH' ? '#818cf8' : '#fafafa'
              }}
              onClick={() => setNetworkFilter('ETH')}
            >
              اتریوم (ETH)
            </button>
          </div>

          {/* Asset Filter Tabs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.78rem', color: '#fafafa', marginLeft: '0.35rem' }}>دارایی:</span>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: assetFilter === 'ALL' ? '1px solid #3f3f46' : '1px solid #27272a',
                background: assetFilter === 'ALL' ? '#27272a' : 'transparent',
                color: '#fafafa'
              }}
              onClick={() => setAssetFilter('ALL')}
            >
              همه
            </button>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: assetFilter === 'USDT' ? '1px solid #3f3f46' : '1px solid #27272a',
                background: assetFilter === 'USDT' ? '#27272a' : 'transparent',
                color: '#fafafa'
              }}
              onClick={() => setAssetFilter('USDT')}
            >
              تتر (USDT)
            </button>
            <button
              style={{
                padding: '0.3rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: assetFilter === 'NATIVE' ? '1px solid #3f3f46' : '1px solid #27272a',
                background: assetFilter === 'NATIVE' ? '#27272a' : 'transparent',
                color: '#fafafa'
              }}
              onClick={() => setAssetFilter('NATIVE')}
            >
              کوین بومی (BNB / ETH)
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div style={{ minWidth: '240px', flex: '1', maxWidth: '380px', position: 'relative' }}>
          <input
            type="text"
            className="input-custom"
            placeholder="جستجو بر اساس هش، آدرس والت یا اندیس..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              padding: '0.45rem 0.85rem',
              fontSize: '0.82rem',
              color: '#fafafa'
            }}
          />
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          style={{
            background: 'var(--rose-subtle)',
            border: '1px solid var(--rose)',
            color: '#fca5a5',
            padding: '0.85rem 1rem',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#fafafa' }}>
          <Loader2 size={28} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
          <div>در حال بارگذاری سوابق ریبالانسینگ از دیتابیس...</div>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '3rem 1rem',
            background: '#18181b',
            borderRadius: '8px',
            border: '1px dashed #27272a'
          }}
        >
          <Inbox size={36} style={{ color: '#71717a', margin: '0 auto 0.75rem' }} />
          <h3 style={{ margin: 0, color: '#fafafa', fontSize: '1.05rem', fontWeight: 600 }}>هیچ رکورد ریبالانسینگی یافت نشد</h3>
          <p style={{ color: '#a1a1aa', fontSize: '0.85rem', marginTop: '0.4rem' }}>
            {searchQuery
              ? 'هیچ نتیجه‌ای مطابق با عبارت جستجوی شما پیدا نشد.'
              : 'هنوز هیچ عملیات ریبالانسینگ آنچینی ثبت نشده است. پس از اجرای ریبالانس واقعی روی شبکه بایننس یا اتریوم، لاگ‌های تراکنش در این جدول ثبت می‌شوند.'}
          </p>
        </div>
      ) : (
        /* Data Table */
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ textAlign: 'right', color: '#fafafa' }}>زمان ثبت</th>
                <th style={{ textAlign: 'center', color: '#fafafa' }}>شبکه</th>
                <th style={{ textAlign: 'right', color: '#fafafa' }}>خزانه‌داری مقصد (Master)</th>
                <th style={{ textAlign: 'center', color: '#fafafa' }}>دارایی و مقدار</th>
                <th style={{ textAlign: 'center', color: '#fafafa' }}>کارمزد گس (Gas)</th>
                <th style={{ textAlign: 'center', color: '#fafafa' }}>وضعیت</th>
                <th style={{ textAlign: 'center', color: '#fafafa' }}>هش تراکنش آن‌چین</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((r, idx) => {
                const net = (r.network_id || r.network || '').toLowerCase();
                const isEth = net === 'eth' || net.includes('ethereum');
                const isTestnet = r.is_testnet !== undefined ? r.is_testnet : true;
                const explorerUrl = getExplorerUrl(r.network_id || (isEth ? 'eth' : 'bsc'), r.tx_hash, 'tx', isTestnet);
                const nativeSymbol = isEth ? 'ETH' : 'BNB';
                const txHashes = parseTxHashes(r.tx_hash);
                const destinations = parseDestinations(r.to_address, r.amount, r.asset, r.tx_hash);
                const isMultiVault = destinations.length > 1;

                return (
                  <tr key={r.id || idx}>
                    {/* Date and Time */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span dir="ltr" style={{ color: '#fafafa', fontWeight: 600, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                        {formatDate(r.created_at)}
                      </span>
                    </td>

                    {/* Network Badge */}
                    <td style={{ textAlign: 'center' }}>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: isEth ? '#818cf8' : '#f0b90b',
                          backgroundColor: isEth ? 'rgba(98, 126, 234, 0.12)' : 'rgba(240, 185, 11, 0.12)',
                          border: isEth ? '1px solid rgba(98, 126, 234, 0.35)' : '1px solid rgba(240, 185, 11, 0.35)',
                          padding: '0.2rem 0.65rem',
                          borderRadius: '5px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          whiteSpace: 'nowrap'
                        }}
                        title={r.from_address ? `آدرس مبدأ: ${r.from_address}` : undefined}
                      >
                        {isEth ? 'اتریوم (ETH)' : 'بایننس (BSC)'}
                      </span>
                    </td>

                    {/* To Address (Master Treasury) with Modal Trigger Button */}
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', justifyContent: 'flex-start' }}>
                        <button
                          onClick={() => setSelectedRecordForModal(r)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.45rem',
                            padding: '0.28rem 0.75rem',
                            fontSize: '0.76rem',
                            fontWeight: 500,
                            borderRadius: '6px',
                            border: '1px solid #27272a',
                            background: '#18181b',
                            color: '#e4e4e7',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            whiteSpace: 'nowrap'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#3f3f46'; e.currentTarget.style.background = '#27272a'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#27272a'; e.currentTarget.style.background = '#18181b'; }}
                          title="مشاهده جزئیات کامل خزانه‌های مقصد"
                        >
                          <Landmark size={12} color="#a1a1aa" />
                          <span>نمایش جزئیات مقصد ریبالانس</span>
                          <Eye size={12} color="#71717a" />
                        </button>
                      </div>
                    </td>

                    {/* Amount & Asset */}
                    <td style={{ textAlign: 'center' }}>
                      <div dir="ltr" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                        <strong style={{ color: '#fafafa', fontSize: '0.88rem' }}>
                          {formatAmount(r.amount, r.asset)}
                        </strong>
                        <span style={{ fontSize: '0.75rem', color: '#fafafa' }}>{r.asset}</span>
                      </div>
                    </td>

                    {/* Gas Fee */}
                    <td style={{ textAlign: 'center' }}>
                      <div dir="ltr" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'var(--font-mono)' }}>
                        <span style={{ color: '#fafafa', fontSize: '0.8rem' }}>
                          {(Number(r.gas_fee_bnb ?? r.gas_fee) || 0) > 0 ? Number(r.gas_fee_bnb ?? r.gas_fee).toFixed(6) : '0'}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#fafafa' }}>{nativeSymbol}</span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td style={{ textAlign: 'center' }}>
                      {isSuccess(r.status) ? (
                        <span className="inv-status-badge status-PAID" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                          <CheckCircle2 size={12} />
                          <span>موفق</span>
                        </span>
                      ) : (
                        <span className="inv-status-badge status-EXPIRED" style={{ fontSize: '0.72rem', padding: '0.2rem 0.55rem' }}>
                          <XCircle size={12} />
                          <span>ناموفق</span>
                        </span>
                      )}
                    </td>

                    {/* Transaction Hash & Explorer Link Button (New Tab) */}
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}>
                        {txHashes.length === 1 ? (
                          <>
                            <a
                              href={getExplorerUrl(r.network_id || (isEth ? 'eth' : 'bsc'), txHashes[0], 'tx', isTestnet)}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              style={{
                                color: '#f8fafc',
                                textDecoration: 'none',
                                fontFamily: 'var(--font-mono)',
                                fontSize: '0.75rem',
                                background: '#1c2230',
                                padding: '0.25rem 0.55rem',
                                borderRadius: '6px',
                                border: '1px solid #2d3748',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                transition: 'all 0.15s ease'
                              }}
                              title={
                                isEth
                                  ? isTestnet
                                    ? 'مشاهده در بلاک‌اکسپلورر Sepolia Etherscan (تب جدید)'
                                    : 'مشاهده در بلاک‌اکسپلورر Etherscan (تب جدید)'
                                  : isTestnet
                                  ? 'مشاهده در بلاک‌اکسپلورر BscScan Testnet (تب جدید)'
                                  : 'مشاهده در بلاک‌اکسپلورر BscScan (تب جدید)'
                              }
                            >
                              <span>{txHashes[0].slice(0, 6)}...{txHashes[0].slice(-4)}</span>
                              <ExternalLink size={12} color="#38bdf8" />
                            </a>
                            <button
                              onClick={() => handleCopy(txHashes[0], `tx-${r.id || idx}`)}
                              className="copy-icon-btn"
                              title="کپی هش تراکنش"
                            >
                              {copiedKey === `tx-${r.id || idx}` ? <Check size={11} color="#34d399" /> : <Copy size={11} />}
                            </button>
                          </>
                        ) : txHashes.length > 1 ? (
                          <button
                            onClick={() => setSelectedRecordForModal(r)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              borderRadius: '6px',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              background: 'rgba(56, 189, 248, 0.12)',
                              color: '#38bdf8',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                            title="مشاهده هش تمام تراکنش‌ها در مودال"
                          >
                            <ExternalLink size={12} color="#38bdf8" />
                            <span>{txHashes.length} تراکنش آن‌چین</span>
                          </button>
                        ) : (
                          <span style={{ color: '#71717a', fontSize: '0.74rem' }}>ثبت نشده</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Rebalance Audit & Destination Details Modal */}
      {selectedRecordForModal && (
        <Dialog
          open={!!selectedRecordForModal}
          onOpenChange={(open) => !open && setSelectedRecordForModal(null)}
          className="max-w-2xl"
        >
          <DialogContent
            className="max-w-2xl max-h-[92vh] overflow-y-auto border-zinc-800 bg-zinc-950 p-6 text-zinc-100"
            onClose={() => setSelectedRecordForModal(null)}
          >
            {(() => {
              const rec = selectedRecordForModal;
              const net = (rec.network_id || rec.network || '').toLowerCase();
              const isEth = net === 'eth' || net.includes('ethereum');
              const isTestnet = rec.is_testnet !== undefined ? rec.is_testnet : true;
              const nativeSymbol = isEth ? 'ETH' : 'BNB';
              const txHashes = parseTxHashes(rec.tx_hash);
              const explorerTxUrl = txHashes.length > 0 ? getExplorerUrl(rec.network_id || (isEth ? 'eth' : 'bsc'), txHashes[0], 'tx', isTestnet) : '';
              const explorerFromUrl = getExplorerUrl(rec.network_id || (isEth ? 'eth' : 'bsc'), rec.from_address, 'address', isTestnet);
              const destinations = parseDestinations(rec.to_address, rec.amount, rec.asset, rec.tx_hash);
              const isMultiVault = destinations.length > 1;

              return (
                <div dir="rtl" style={{ textAlign: 'right' }}>
                  {/* Modal Header */}
                  <DialogHeader className="mb-4 pr-10">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300">
                          {isMultiVault ? <Split className="h-4 w-4 text-zinc-300" /> : <Landmark className="h-4 w-4 text-zinc-300" />}
                        </div>
                        <div>
                          <DialogTitle className="text-sm font-semibold text-zinc-100">
                            جزئیات عملیات ریبالانسینگ آن‌چین
                          </DialogTitle>
                          <DialogDescription className="text-xs text-zinc-400 mt-0.5">
                            {formatDate(rec.created_at)} — شناسه لاگ: <span className="font-mono text-zinc-300">#{rec.id ? String(rec.id).slice(0, 8) : '-'}</span>
                          </DialogDescription>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2.5 py-1 rounded-md border border-zinc-700 bg-zinc-900 text-zinc-300 font-medium">
                          {isEth ? 'اتریوم (Sepolia)' : 'بایننس (BSC)'}
                        </span>
                        {isSuccess(rec.status) ? (
                          <span className="inv-status-badge status-PAID text-xs px-2.5 py-1">
                            <CheckCircle2 size={12} />
                            <span>موفق</span>
                          </span>
                        ) : (
                          <span className="inv-status-badge status-EXPIRED text-xs px-2.5 py-1">
                            <XCircle size={12} />
                            <span>ناموفق</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </DialogHeader>

                  {/* 2 Overview Mini-Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    {/* Source Wallet Card */}
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400 mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <Wallet size={13} className="text-zinc-400" />
                          والت مبدأ (مشتری):
                        </span>
                        <span className="font-mono text-xs text-zinc-300 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700/60">
                          اندیس #{rec.derivation_index ?? '-'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800 text-xs font-mono">
                        <span dir="ltr" className="text-zinc-300 truncate max-w-[220px]">
                          {rec.from_address || '-'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleCopy(rec.from_address, 'modal-from')}
                            className="copy-icon-btn"
                            title="کپی آدرس مبدأ"
                          >
                            {copiedKey === 'modal-from' ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                          </button>
                          {rec.from_address && (
                            <a
                              href={explorerFromUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="copy-icon-btn"
                              title="مشاهده والت مبدأ در اکسپلورر (تب جدید)"
                            >
                              <ExternalLink size={12} className="text-zinc-400 hover:text-zinc-200" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Amount & Gas Card */}
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400 mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <Fuel size={13} className="text-zinc-400" />
                          کل دارایی و کارمزد مصرفی:
                        </span>
                        <span className="font-bold text-zinc-100 text-sm font-mono" dir="ltr">
                          {formatAmount(rec.amount, rec.asset)} {rec.asset}
                        </span>
                      </div>
                      <div className="flex items-center justify-between bg-zinc-950 px-2.5 py-1.5 rounded border border-zinc-800 text-xs">
                        <span className="text-zinc-400">کارمزد گس (Gas Fee):</span>
                        <span className="font-mono text-zinc-300 font-medium" dir="ltr">
                          {(Number(rec.gas_fee_bnb ?? rec.gas_fee) || 0).toFixed(6)} {nativeSymbol}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Transaction Hash Card (Only displayed for Single-Vault Rebalances) */}
                  {!isMultiVault && (
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 mb-4">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="text-zinc-300 font-medium flex items-center gap-1.5">
                          <ExternalLink size={13} className="text-zinc-400" />
                          هش تراکنش آن‌چین در شبکه:
                        </span>
                        {txHashes[0] && (
                          <a
                            href={explorerTxUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-zinc-400 hover:text-zinc-200 text-xs no-underline"
                          >
                            <span>مشاهده در اکسپلورر</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>

                      {txHashes.length === 0 ? (
                        <div className="bg-zinc-950 p-2 rounded border border-zinc-800 text-xs text-zinc-500 italic">
                          هش تراکنش ثبت نشده است
                        </div>
                      ) : (
                        <div className="flex items-center justify-between bg-zinc-950 p-2 rounded border border-zinc-800 text-xs font-mono">
                          <span dir="ltr" className="text-zinc-300 select-all break-all">
                            {txHashes[0]}
                          </span>
                          <button
                            onClick={() => handleCopy(txHashes[0], 'modal-tx-0')}
                            className="copy-icon-btn mr-2"
                            title="کپی هش تراکنش"
                          >
                            {copiedKey === 'modal-tx-0' ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Destination Vaults Detailed Breakdown */}
                  <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3.5 mb-4">
                    <div className="flex items-center justify-between mb-3 border-b border-zinc-800 pb-2">
                      <div className="flex items-center gap-2">
                        <Landmark size={14} className="text-zinc-400" />
                        <h4 className="text-xs font-semibold text-zinc-200 m-0">
                          تفکیک خزانه‌های مقصد {isMultiVault ? `(${destinations.length} مقصد - Multi-Vault)` : '(خزانه تک‌مقصدی)'}
                        </h4>
                      </div>
                      <span className="text-xs text-zinc-400">
                        مجموع تخصیص: <strong className="text-zinc-200">۱۰۰٪</strong>
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {destinations.map((dest, dIdx) => {
                        const destAddress = dest.address || (isMultiVault ? '' : rec.to_address);
                        const destExplorerUrl = destAddress ? getExplorerUrl(rec.network_id || (isEth ? 'eth' : 'bsc'), destAddress, 'address', isTestnet) : '';
                        const parentHashes = parseTxHashes(rec.tx_hash);
                        const destTxHash = dest.tx_hash || parentHashes[dIdx] || '';
                        const destTxUrl = destTxHash ? getExplorerUrl(rec.network_id || (isEth ? 'eth' : 'bsc'), destTxHash, 'tx', isTestnet) : '';

                        return (
                          <div
                            key={dIdx}
                            className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 transition-colors"
                          >
                            <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-800 text-zinc-400 text-xs font-bold">
                                  #{dest.id || dIdx + 1}
                                </span>
                                <span className="font-medium text-xs text-zinc-200">
                                  {dest.label || `مقصد شماره ${dIdx + 1}`}
                                </span>
                              </div>

                              <div className="flex items-center gap-2.5">
                                <span className="text-xs px-2 py-0.5 rounded border border-zinc-700/80 bg-zinc-800 text-zinc-300 font-mono">
                                  {dest.percentage}٪
                                </span>
                                <span className="font-mono font-semibold text-zinc-200 text-xs" dir="ltr">
                                  {formatAmount(dest.amount, rec.asset)} {rec.asset}
                                </span>
                              </div>
                            </div>

                            {/* Destination Vault Address Row */}
                            {destAddress ? (
                              <div className="flex items-center justify-between bg-zinc-900/80 px-2.5 py-1.5 rounded border border-zinc-800 text-xs font-mono">
                                <span dir="ltr" className="text-zinc-300 truncate max-w-[340px]">
                                  {destAddress}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleCopy(destAddress, `modal-dest-${dIdx}`)}
                                    className="copy-icon-btn"
                                    title="کپی آدرس خزانه مقصد"
                                  >
                                    {copiedKey === `modal-dest-${dIdx}` ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                                  </button>
                                  <a
                                    href={destExplorerUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="copy-icon-btn"
                                    title="مشاهده آدرس خزانه در اکسپلورر (تب جدید)"
                                  >
                                    <ExternalLink size={12} className="text-zinc-400 hover:text-zinc-200" />
                                  </a>
                                </div>
                              </div>
                            ) : (
                              <div className="text-xs text-zinc-500 italic bg-zinc-900/40 px-2.5 py-1.5 rounded border border-zinc-850">
                                آدرس فیزیکی مقصد در این رکورد قدیمی لاگ نشده است؛ مبالغ بر اساس درصد تفکیک ثبت شده‌اند.
                              </div>
                            )}

                            {/* Destination Specific Tx Hash Row */}
                            {destTxHash ? (
                              <div className="flex items-center justify-between bg-zinc-900/80 px-2.5 py-1.5 rounded border border-zinc-800 text-xs font-mono mt-2">
                                <div className="flex items-center gap-2 text-zinc-400">
                                  <span className="text-[10px] font-mono text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">
                                    تراکنش:
                                  </span>
                                  <span dir="ltr" className="text-zinc-300 truncate max-w-[240px] sm:max-w-[340px]">
                                    {destTxHash}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleCopy(destTxHash, `modal-dest-tx-${dIdx}`)}
                                    className="copy-icon-btn"
                                    title="کپی هش تراکنش این مقصد"
                                  >
                                    {copiedKey === `modal-dest-tx-${dIdx}` ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                                  </button>
                                  <a
                                    href={destTxUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="copy-icon-btn"
                                    title="مشاهده تراکنش این مقصد در اکسپلورر (تب جدید)"
                                  >
                                    <ExternalLink size={12} className="text-zinc-400 hover:text-zinc-200" />
                                  </a>
                                </div>
                              </div>
                            ) : isMultiVault ? (
                              <div className="flex items-center justify-between bg-zinc-900/40 px-2.5 py-1.5 rounded border border-zinc-850 text-xs text-zinc-500 mt-2">
                                <span>هش تراکنش مجزای این مقصد در این رکورد قدیمی لاگ نشده است (تنها ۱ هش کلی روی دیتابیس ثبت شده بود).</span>
                                <a
                                  href={explorerFromUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 no-underline shrink-0"
                                  title="مشاهده تمام تراکنش‌های ارسالی این والت در اکسپلورر شبکه"
                                >
                                  <span>اکسپلورر والت</span>
                                  <ExternalLink size={11} />
                                </a>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Modal Footer Actions */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800 flex-wrap">
                    {txHashes.length === 1 ? (
                      <a
                        href={explorerTxUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors no-underline"
                      >
                        <ExternalLink size={12} className="text-zinc-400" />
                        <span>مشاهده تراکنش در اکسپلورر (تب جدید)</span>
                      </a>
                    ) : txHashes.length > 1 ? (
                      txHashes.map((h, hIdx) => (
                        <a
                          key={hIdx}
                          href={getExplorerUrl(rec.network_id || (isEth ? 'eth' : 'bsc'), h, 'tx', isTestnet)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white transition-colors no-underline"
                        >
                          <ExternalLink size={12} className="text-zinc-400" />
                          <span>تراکنش مقصد #{hIdx + 1}</span>
                        </a>
                      ))
                    ) : null}
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
