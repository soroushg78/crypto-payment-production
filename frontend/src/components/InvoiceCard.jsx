import React, { useState, useEffect } from 'react';
import { invoiceApi } from '../api/invoiceApi';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Timer,
  Copy,
  ShieldCheck,
  RefreshCw,
  Plus,
  Loader2
} from 'lucide-react';

export default function InvoiceCard({ invoice, onStatusChange, onCopy, onReset }) {
  const [timeLeft, setTimeLeft] = useState(1800);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // محاسبه زمان انقضای واقعی بر اساس expires_at اگر موجود باشد
  useEffect(() => {
    if (!invoice?.expires_at) {
      setTimeLeft(1800);
      return;
    }

    const expTime = new Date(invoice.expires_at).getTime();
    const updateRemain = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((expTime - now) / 1000));
      setTimeLeft(diff);
      if (diff <= 0 && invoice.status === 'PENDING') {
        onStatusChange?.('EXPIRED');
      }
    };

    updateRemain();
    const timer = setInterval(updateRemain, 1000);
    return () => clearInterval(timer);
  }, [invoice?.expires_at, invoice?.status]);

  // پایش واقعی (Polling) وضعیت فاکتور از بک‌اند هر ۳ ثانیه یکبار تا زمان تسویه
  useEffect(() => {
    if (!invoice?.id || invoice.status !== 'PENDING') return;

    let isSubscribed = true;
    const pollStatus = async () => {
      try {
        const updated = await invoiceApi.getInvoiceById(invoice.id);
        if (isSubscribed && updated && updated.status !== invoice.status) {
          onStatusChange?.(updated.status, updated);
        }
      } catch (err) {
        // نادیده گرفتن خطاهای موقت شبکه در پولینگ
      }
    };

    const interval = setInterval(pollStatus, 3000);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [invoice?.id, invoice?.status]);

  // بررسی دستی وضعیت
  const handleManualRefresh = async () => {
    if (!invoice?.id) return;
    setIsRefreshing(true);
    try {
      const updated = await invoiceApi.getInvoiceById(invoice.id);
      if (updated) {
        onStatusChange?.(updated.status, updated);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatCryptoAmount = (amt) => {
    const num = parseFloat(amt);
    if (isNaN(num)) return amt || '0';
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
  };

  if (!invoice) return null;

  return (
    <div className="invoice-card card-panel h-full flex flex-col justify-between">
      <div>
        {/* Invoice Header */}
        <div className="inv-status-header">
          <div className={`inv-status-badge status-${invoice.status}`}>
            {invoice.status === 'PENDING' && (
              <>
                <Clock size={14} />
                <span>در انتظار واریز در بلاکچین</span>
              </>
            )}
            {invoice.status === 'PAID' && (
              <>
                <CheckCircle2 size={14} />
                <span>پرداخت و تسویه تایید شد</span>
              </>
            )}
            {invoice.status === 'UNDERPAID' && (
              <>
                <AlertTriangle size={14} />
                <span>کسری مبلغ واریزی</span>
              </>
            )}
            {invoice.status === 'EXPIRED' && (
              <>
                <XCircle size={14} />
                <span>فاکتور منقضی شده</span>
              </>
            )}
          </div>
          {invoice.status === 'PENDING' && (
            <div className="timer-box">
              <Timer size={14} />
              <span dir="ltr">{formatTimer(timeLeft)}</span>
            </div>
          )}
        </div>

        {/* Amount Hero */}
        <div className="amount-hero">
          <div className="amount-crypto" dir="ltr">
            {formatCryptoAmount(invoice.crypto_amount)} {invoice.currency_symbol || invoice.currency_id}
          </div>
          <div className="amount-usd">
            معادل ${parseFloat(invoice.amount_usd || 0).toFixed(2)} USD در شبکه{' '}
            {invoice.network_name || invoice.network_id?.toUpperCase()}
          </div>
        </div>

        {/* Raw Blockchain Details */}
        <div className="info-rows">
          <div className="info-row">
            <span className="label">شماره فاکتور:</span>
            <span className="val" dir="ltr">{invoice.invoice_number}</span>
          </div>

          {(invoice.telegram_username || invoice.telegram_id || invoice.user_id) && (
            <div className="info-row">
              <span className="label">کاربر تلگرام:</span>
              <span className="val" dir="ltr" style={{ color: '#fafafa', fontWeight: 600 }}>
                {invoice.telegram_username ? `@${invoice.telegram_username.replace(/^@/, '')}` : ''}
                {invoice.telegram_id ? ` (ID: ${invoice.telegram_id})` : (!invoice.telegram_username && invoice.user_id ? `ID: ${invoice.user_id}` : '')}
              </span>
            </div>
          )}

          {/* Full-width single-line address block with top copy button */}
          <div style={{ marginTop: '0.25rem', paddingTop: '0.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
              <span className="label">آدرس واریز آن‌چین:</span>
              <button
                className="btn-sim-action"
                onClick={() => onCopy(invoice.pay_address, 'آدرس کیف پول')}
                title="کپی آدرس خام والت"
                style={{ height: '24px', fontSize: '0.74rem', padding: '2px 8px' }}
              >
                <Copy size={12} />
                کپی آدرس
              </button>
            </div>
            <div
              dir="ltr"
              style={{
                fontSize: '0.82rem',
                fontFamily: 'var(--font-mono)',
                color: '#fafafa',
                background: '#18181b',
                padding: '0.55rem 0.85rem',
                borderRadius: '6px',
                border: '1px solid #27272a',
                letterSpacing: '0.015em',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                userSelect: 'all'
              }}
              title={invoice.pay_address}
            >
              {invoice.pay_address}
            </div>
          </div>

          {invoice.pay_memo && (
            <div className="info-row" style={{ marginTop: '0.45rem', paddingTop: '0.65rem', borderTop: '1px solid #27272a' }}>
              <span className="label">کامنت / ممو الزامی (Memo):</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="val" dir="ltr" style={{ color: '#fbbf24', fontWeight: 800 }}>
                  {invoice.pay_memo}
                </span>
                <button
                  className="copy-icon-btn"
                  onClick={() => onCopy(invoice.pay_memo, 'شناسه Memo')}
                  title="کپی کامنت / ممو"
                  style={{ height: '24px' }}
                >
                  <Copy size={12} />
                  کپی
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Real Live Polling Status */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '1.75rem',
          padding: '0.95rem 1.25rem',
          background: '#18181b',
          border: '1px solid #27272a',
          borderRadius: '8px'
        }}
      >
        <div style={{ fontSize: '0.84rem', color: '#a1a1aa' }}>
          {invoice.status === 'PENDING' ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Loader2 size={15} className="animate-spin" style={{ color: '#38bdf8' }} />
              در انتظار تایید تراکنش در شبکه...
            </span>
          ) : (
            <span>وضعیت نهایی: {invoice.status}</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            className="btn-sim-action"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
          >
            {isRefreshing ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                بررسی...
              </>
            ) : (
              <>
                <RefreshCw size={13} />
                استعلام مجدد
              </>
            )}
          </button>
          <button className="btn-sim-action" onClick={onReset}>
            <Plus size={13} />
            فاکتور جدید
          </button>
        </div>
      </div>

      {/* Success Banner */}
      {invoice.status === 'PAID' && (
        <div className="celebrate-card">
          <div className="celebrate-icon">
            <CheckCircle2 size={36} color="#10b981" />
          </div>
          <h3 style={{ color: '#10b981', marginBottom: '0.3rem', fontSize: '1.1rem' }}>
            پرداخت با موفقیت در بلاکچین تایید شد
          </h3>
          <p style={{ fontSize: '0.85rem', color: '#a1a1aa' }}>
            تراکنش واریزی توسط ناظر کشف شد و وضعیت فاکتور به صورت واقعی به PAID تغییر یافت.
          </p>
        </div>
      )}
    </div>
  );
}
