import React, { useState, useEffect } from 'react';
import { invoiceApi } from '../api/invoiceApi';
import { getExplorerUrl } from '../utils/crypto';
import {
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Copy,
  Loader2,
  ExternalLink,
  Search,
  Filter
} from 'lucide-react';

export default function HistoryPage({ onCopy, onCountUpdated, onShowToast }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchInvoices = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      else setLoading(true);
      setError('');

      const res = await invoiceApi.listInvoices(100);
      const list = Array.isArray(res) ? res : res?.data || [];
      setInvoices(list);
      onCountUpdated?.(list.length);

      if (isManual) {
        onShowToast?.('سوابق فاکتورها مستقیماً از دیتابیس به‌روزرسانی شد', 'success');
      }
    } catch (err) {
      console.error('Failed to fetch invoices from DB:', err);
      setError(err.message || 'خطا در ارتباط با سرور و دیتابیس');
      if (isManual) {
        onShowToast?.(`خطا در دریافت سوابق: ${err.message}`, 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const paidCount = invoices.filter((i) => i.status === 'PAID').length;
  const pendingCount = invoices.filter((i) => i.status === 'PENDING').length;
  const expiredCount = invoices.filter((i) => i.status === 'EXPIRED').length;

  const formatCrypto = (amt) => {
    if (amt === undefined || amt === null) return '0';
    const num = Number(amt);
    if (isNaN(num)) return amt;
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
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

  const formatNetworkShortName = (netId, netName) => {
    const id = (netId || '').toLowerCase().trim();
    if (id === 'bsc') return 'BSC';
    if (id === 'ton') return 'TON';
    if (id === 'eth') return 'ETH';
    if (netName?.includes('BSC') || netName?.includes('Binance')) return 'BSC';
    if (netName?.includes('TON')) return 'TON';
    if (netName?.includes('ETH') || netName?.includes('Ethereum')) return 'ETH';
    return (netId || netName || '').toUpperCase();
  };

  const getNetworkBadgeStyle = (netShort) => {
    switch (netShort) {
      case 'BSC':
        return {
          color: '#f0b90b',
          backgroundColor: 'rgba(240, 185, 11, 0.12)',
          borderColor: 'rgba(240, 185, 11, 0.35)'
        };
      case 'TON':
        return {
          color: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.12)',
          borderColor: 'rgba(56, 189, 248, 0.35)'
        };
      case 'ETH':
        return {
          color: '#818cf8',
          backgroundColor: 'rgba(98, 126, 234, 0.12)',
          borderColor: 'rgba(98, 126, 234, 0.35)'
        };
      default:
        return {
          color: '#fafafa',
          backgroundColor: '#18181b',
          borderColor: '#27272a'
        };
    }
  };

  // Filtering
  const filteredInvoices = invoices.filter((inv) => {
    if (statusFilter !== 'ALL' && inv.status !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNum = (inv.invoice_number || '').toLowerCase().includes(q);
      const matchAddr = (inv.pay_address || '').toLowerCase().includes(q);
      const matchMemo = (inv.pay_memo || '').toLowerCase().includes(q);
      const matchUser = (inv.telegram_username || '').toLowerCase().includes(q);
      return matchNum || matchAddr || matchMemo || matchUser;
    }
    return true;
  });

  return (
    <div className="card-panel">
      {/* Header & Controls */}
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
            سوابق سفارشات
          </h2>
        </div>

        <button
          className="btn-sim-action"
          onClick={() => fetchInvoices(true)}
          disabled={loading || refreshing}
          style={{ height: '36px', padding: '0 1rem' }}
        >
          {refreshing ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              در حال بروزرسانی...
            </>
          ) : (
            <>
              <RefreshCw size={14} />
              بروزرسانی
            </>
          )}
        </button>
      </div>

      {/* 4 Independent Shadcn Metric Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-title">کل فاکتورهای ثبت‌شده</div>
          <div className="stat-val">{invoices.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-title" style={{ color: '#34d399' }}>تسویه‌شده</div>
          <div className="stat-val" style={{ color: '#34d399' }}>{paidCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-title" style={{ color: '#fbbf24' }}>در انتظار واریز</div>
          <div className="stat-val" style={{ color: '#fbbf24' }}>{pendingCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-title" style={{ color: '#f87171' }}>منقضی‌شده</div>
          <div className="stat-val" style={{ color: '#f87171' }}>{expiredCount}</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1rem',
          flexWrap: 'wrap',
          background: '#18181b',
          border: '1px solid #27272a',
          borderRadius: '8px',
          padding: '0.65rem 0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 240px' }}>
          <Search size={15} style={{ color: '#71717a' }} />
          <input
            type="text"
            placeholder="جستجو بر اساس شماره فاکتور، آدرس، ممو یا تلگرام..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#fafafa',
              fontSize: '0.82rem',
              width: '100%'
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <Filter size={14} style={{ color: '#71717a', marginLeft: '0.25rem' }} />
          {[
            { key: 'ALL', label: 'همه' },
            { key: 'PAID', label: 'تسویه شده' },
            { key: 'PENDING', label: 'در انتظار' },
            { key: 'EXPIRED', label: 'منقضی شده' }
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              style={{
                background: statusFilter === f.key ? '#27272a' : 'transparent',
                color: statusFilter === f.key ? '#fafafa' : '#a1a1aa',
                border: statusFilter === f.key ? '1px solid #3f3f46' : '1px solid transparent',
                borderRadius: '6px',
                padding: '0.25rem 0.65rem',
                fontSize: '0.75rem',
                cursor: 'pointer'
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '8px',
            padding: '0.8rem',
            color: '#f87171',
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

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#a1a1aa' }}>
          <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
          <span>در حال دریافت لیست فاکتورها از سرور...</span>
        </div>
      ) : filteredInvoices.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2.5rem', color: '#71717a', fontSize: '0.85rem' }}>
          {searchQuery || statusFilter !== 'ALL' ? 'هیچ فاکتوری با این فیلتر یافت نشد.' : 'هنوز فاکتوری صادر نشده است.'}
        </div>
      ) : (
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ whiteSpace: 'nowrap' }}>شماره فاکتور</th>
                <th style={{ whiteSpace: 'nowrap' }}>کاربر تلگرام</th>
                <th style={{ whiteSpace: 'nowrap' }}>مبلغ پرداختی</th>
                <th style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>شبکه</th>
                <th style={{ whiteSpace: 'nowrap' }}>آدرس والت یا ممو</th>
                <th style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>وضعیت</th>
                <th style={{ whiteSpace: 'nowrap' }}>تاریخ صدور</th>
                <th style={{ whiteSpace: 'nowrap' }}>تاریخ تسویه</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((inv) => {
                const explorerUrl = getExplorerUrl(inv.network_id, inv.pay_address, 'address', inv.is_testnet);

                return (
                  <tr key={inv.id}>
                    {/* Invoice Number */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#fafafa', fontSize: '0.8rem' }}>
                        {inv.invoice_number}
                      </span>
                    </td>

                    {/* Telegram User */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span dir="ltr" style={{ fontFamily: 'var(--font-mono)', color: '#fafafa', fontSize: '0.8rem', display: 'inline-block' }}>
                        {inv.telegram_username ? `@${inv.telegram_username.replace(/^@/, '')}` : (inv.telegram_id ? `ID: ${inv.telegram_id}` : '-')}
                      </span>
                    </td>

                    {/* Amount */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div dir="ltr" style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#fafafa', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                        {formatCrypto(inv.crypto_amount)} {inv.currency_symbol}
                      </div>
                      <div dir="ltr" style={{ fontSize: '0.72rem', color: '#a1a1aa', marginTop: '1px', whiteSpace: 'nowrap' }}>
                        ${parseFloat(inv.amount_usd || 0).toFixed(2)} USD
                      </div>
                    </td>

                    {/* Network (Short Name: BSC, TON, ETH) */}
                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {(() => {
                        const netShort = formatNetworkShortName(inv.network_id, inv.network_name);
                        const badgeStyle = getNetworkBadgeStyle(netShort);
                        return (
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.6rem',
                              borderRadius: '5px',
                              border: `1px solid ${badgeStyle.borderColor}`,
                              background: badgeStyle.backgroundColor,
                              color: badgeStyle.color,
                              fontFamily: 'var(--font-mono)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {netShort}
                          </span>
                        );
                      })()}
                    </td>

                    {/* Address / Memo */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {inv.network_id?.toLowerCase() === 'ton' && inv.pay_memo ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span dir="ltr" style={{ fontSize: '0.78rem', color: '#fafafa', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                            {inv.pay_memo}
                          </span>
                          <button
                            className="copy-icon-btn"
                            onClick={() => onCopy?.(inv.pay_memo, 'ممو')}
                            title="کپی ممو"
                          >
                            <Copy size={11} />
                          </button>
                        </div>
                      ) : inv.pay_address ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <a
                            href={explorerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            dir="ltr"
                            style={{ color: '#fafafa', textDecoration: 'none', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
                            title="مشاهده در مرورگر بلاکچین"
                          >
                            {inv.pay_address.slice(0, 6)}...{inv.pay_address.slice(-4)}
                            <ExternalLink size={10} style={{ color: '#71717a' }} />
                          </a>
                          <button
                            className="copy-icon-btn"
                            onClick={() => onCopy?.(inv.pay_address, 'آدرس کیف پول')}
                            title="کپی آدرس"
                          >
                            <Copy size={11} />
                          </button>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>

                    {/* Status Badge (Clean Persian Only) */}
                    <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {inv.status === 'PAID' ? (
                        <span className="inv-status-badge status-PAID" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                          <CheckCircle2 size={12} />
                          <span>تسویه شده</span>
                        </span>
                      ) : inv.status === 'PENDING' ? (
                        <span className="inv-status-badge status-PENDING" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                          <Clock size={12} />
                          <span>در انتظار واریز</span>
                        </span>
                      ) : (
                        <span className="inv-status-badge status-EXPIRED" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                          <XCircle size={12} />
                          <span>منقضی شده</span>
                        </span>
                      )}
                    </td>

                    {/* Created At */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span dir="ltr" style={{ color: '#fafafa', fontWeight: 600, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                        {formatDate(inv.created_at)}
                      </span>
                    </td>

                    {/* Settled At */}
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {inv.paid_at ? (
                        <span dir="ltr" style={{ color: '#fafafa', fontWeight: 600, fontSize: '0.78rem', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                          {formatDate(inv.paid_at)}
                        </span>
                      ) : (
                        <span style={{ color: '#71717a', fontSize: '0.8rem' }}>-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
