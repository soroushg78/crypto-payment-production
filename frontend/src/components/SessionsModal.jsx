import React, { useState, useEffect } from 'react';
import { authApi } from '../api/authApi';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from './ui/dialog';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import {
  Laptop,
  Smartphone,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  LogOut,
  Globe,
  Clock,
  CheckCircle2,
  RefreshCw,
  Loader2
} from 'lucide-react';

const formatTehranTime = (dateStr) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(d);
  } catch {
    return dateStr;
  }
};

export default function SessionsModal({ open, onClose, onShowToast }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [terminatingOthers, setTerminatingOthers] = useState(false);
  const [revokingId, setRevokingId] = useState(null);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const data = await authApi.getSessions();
      setSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      onShowToast?.(`خطا در دریافت لیست نشست‌ها: ${err.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchSessions();
    }
  }, [open]);

  const handleTerminateOthers = async () => {
    if (!window.confirm('آیا مطمئن هستید که می‌خواهید تمام نشست‌ها و دستگاه‌های دیگر را خارج کنید؟')) {
      return;
    }
    try {
      setTerminatingOthers(true);
      const res = await authApi.terminateOtherSessions();
      onShowToast?.(res?.message || 'تمام نشست‌های دیگر با موفقیت خارج شدند', 'success');
      await fetchSessions();
    } catch (err) {
      onShowToast?.(`خطا در خروج سایر نشست‌ها: ${err.message}`, 'error');
    } finally {
      setTerminatingOthers(false);
    }
  };

  const handleRevokeSingle = async (sessionId, deviceName) => {
    if (!window.confirm(`آیا می‌خواهید دسترسی «${deviceName || 'این دستگاه'}» را قطع کنید؟`)) {
      return;
    }
    try {
      setRevokingId(sessionId);
      await authApi.revokeSession(sessionId);
      onShowToast?.('نشست مورد نظر با موفقیت باطل شد', 'success');
      await fetchSessions();
    } catch (err) {
      onShowToast?.(`خطا در ابطال نشست: ${err.message}`, 'error');
    } finally {
      setRevokingId(null);
    }
  };

  const currentSession = sessions.find((s) => s.is_current);
  const otherSessions = sessions.filter((s) => !s.is_current);

  const getDeviceIcon = (deviceName = '', userAgent = '') => {
    const combined = `${deviceName} ${userAgent}`.toLowerCase();
    if (combined.includes('iphone') || combined.includes('android') || combined.includes('mobile')) {
      return <Smartphone className="h-4 w-4 text-zinc-300" />;
    }
    return <Laptop className="h-4 w-4 text-zinc-300" />;
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto border-zinc-800 bg-zinc-950 p-6 text-zinc-100" onClose={onClose}>
        <DialogHeader className="mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-zinc-100">
                  مدیریت نشست‌های فعال (Active Sessions)
                </DialogTitle>
                <DialogDescription className="text-xs text-zinc-400 mt-0.5">
                  دستگاه‌ها و مرورگرهایی که هم‌اکنون به پنل شما دسترسی دارند
                </DialogDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={fetchSessions}
              disabled={loading}
              className="h-8 w-8 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
              title="به‌روزرسانی"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </DialogHeader>

        {loading && sessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-zinc-400 gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-zinc-300" />
            <span className="text-xs">در حال بارگذاری نشست‌های فعال...</span>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Current Device Section */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-300">
                  این دستگاه (نشست فعلی)
                </span>
                <Badge variant="success" className="text-[11px] gap-1 py-0.5 px-2 bg-emerald-950/60 border-emerald-800/60 text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  آنلاین
                </Badge>
              </div>

              {currentSession ? (
                <div className="rounded-lg border border-emerald-900/50 bg-emerald-950/20 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-emerald-950/60 border border-emerald-800/40 text-emerald-400">
                        {getDeviceIcon(currentSession.device_name, currentSession.user_agent)}
                      </div>
                      <span className="text-xs font-bold text-zinc-100">
                        {currentSession.device_name || 'مرورگر فعلی'}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-zinc-400" dir="ltr">
                      {currentSession.ip_address || '-'}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-zinc-400 pt-1 border-t border-emerald-900/30">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-zinc-500" />
                      شروع ورود: {formatTehranTime(currentSession.created_at)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Globe className="h-3 w-3 text-zinc-500" />
                      آخرین فعالیت: همین الان
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 text-xs text-zinc-400 text-center">
                  مشخصات نشست فعلی در دسترس نیست.
                </div>
              )}
            </div>

            {/* Terminate All Other Sessions Action Banner */}
            {otherSessions.length > 0 && (
              <div className="rounded-lg border border-red-900/40 bg-red-950/20 p-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-red-400 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-red-200">
                      {otherSessions.length} نشست دیگر در حال حاضر فعال است
                    </p>
                    <p className="text-[11px] text-red-400/80 mt-0.5">
                      اگر دستگاه ناشناسی وجود دارد، بلافاصله آن را خارج کنید.
                    </p>
                  </div>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleTerminateOthers}
                  disabled={terminatingOthers}
                  className="w-full sm:w-auto h-8 text-xs font-semibold gap-1.5 shrink-0 bg-red-600 hover:bg-red-700 text-white"
                >
                  {terminatingOthers ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" />
                  )}
                  خروج از سایر دستگاه‌ها
                </Button>
              </div>
            )}

            {/* Other Devices List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-300">
                  سایر دستگاه‌های متصل ({otherSessions.length})
                </span>
              </div>

              {otherSessions.length === 0 ? (
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/30 p-4 text-center space-y-1">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 mx-auto" />
                  <p className="text-xs font-medium text-zinc-200">
                    هیچ دستگاه دیگری وارد نشده است
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    تنها همین مرورگر به حساب شما دسترسی دارد.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {otherSessions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 hover:border-zinc-700 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-md bg-zinc-800 text-zinc-300">
                            {getDeviceIcon(s.device_name, s.user_agent)}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-zinc-200 block">
                              {s.device_name || 'دستگاه متفرقه'}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500" dir="ltr">
                              IP: {s.ip_address || '-'}
                            </span>
                          </div>
                        </div>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRevokeSingle(s.id, s.device_name)}
                          disabled={revokingId === s.id}
                          className="h-8 px-2.5 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/40 gap-1 border border-red-900/30"
                        >
                          {revokingId === s.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          بیرون انداختن
                        </Button>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1.5 border-t border-zinc-800/80">
                        <span>زمان ورود: {formatTehranTime(s.created_at)}</span>
                        <span>آخرین فعالیت: {formatTehranTime(s.last_active_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-5 pt-3 border-t border-zinc-800 flex justify-end">
          <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800">
            بستن پنجره
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

