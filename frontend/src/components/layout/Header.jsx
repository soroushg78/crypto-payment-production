import React, { useState, useEffect } from 'react'
import { healthApi } from '../../api/healthApi'
import { useAuth } from '../../context/AuthContext'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import SessionsModal from '../SessionsModal'
import {
  Wallet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
  CreditCard,
  Landmark,
  BarChart3,
  FileText,
  LogOut,
  Code2,
  ShieldCheck
} from 'lucide-react'

export default function Header({
  activeTab,
  setActiveTab,
  historyCount = 0,
  rebalanceCount = 0,
  onShowToast,
}) {
  const { user, logout } = useAuth()
  const [isHealthy, setIsHealthy] = useState(null)
  const [showSessions, setShowSessions] = useState(false)

  useEffect(() => {
    let isMounted = true
    const check = async () => {
      try {
        await healthApi.checkHealth()
        if (isMounted) setIsHealthy(true)
      } catch {
        if (isMounted) setIsHealthy(false)
      }
    }

    check()
    const interval = setInterval(check, 10000)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  return (
    <header className="mb-3 space-y-2">
      {/* Top Navbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2.5 shadow-sm">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 border border-zinc-800 text-zinc-100">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-zinc-100 tracking-tight">
              درگاه پرداخت کریپتو
            </h1>
          </div>
        </div>

        {/* Status & User */}
        <div className="flex items-center gap-2.5">
          {/* Health status (only displayed when disconnected) */}
          {isHealthy === false && (
            <Badge variant="destructive" className="px-2.5 py-1 text-xs font-normal gap-1.5">
              <AlertCircle className="h-3 w-3 text-red-400" />
              <span>قطع ارتباط</span>
            </Badge>
          )}

          {/* User & Logout */}
          {user && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-zinc-400 flex items-center gap-1">
                <User className="h-3 w-3" />
                {user.username}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSessions(true)}
                className="h-7 px-2.5 text-xs border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 gap-1.5"
                title="مشاهده و مدیریت نشست‌های فعال"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>نشست‌های فعال</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                className="h-7 px-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/30"
              >
                <LogOut className="h-3 w-3 ml-1" />
                خروج
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Bar (Clean Shadcn secondary tabs) */}
      <nav className="flex flex-wrap items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-1">
        <Button
          variant={activeTab === 'checkout' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('checkout')}
          className="text-xs font-medium px-3"
        >
          درگاه پرداخت و فاکتور
        </Button>

        <Button
          variant={activeTab === 'rebalance' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('rebalance')}
          className="text-xs font-medium px-3"
        >
          خزانه‌داری و ریبالانسینگ
        </Button>

        <Button
          variant={activeTab === 'rebalance-records' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('rebalance-records')}
          className="gap-1.5 text-xs font-medium px-3"
        >
          سوابق ریبالانسینگ
          {rebalanceCount > 0 && (
            <Badge variant="outline" className="mr-1 h-4 px-1 font-mono text-[10px] border-zinc-700">
              {rebalanceCount}
            </Badge>
          )}
        </Button>

        <Button
          variant={activeTab === 'history' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('history')}
          className="gap-1.5 text-xs font-medium px-3"
        >
          سوابق سفارشات
          {historyCount > 0 && (
            <Badge variant="outline" className="mr-1 h-4 px-1 font-mono text-[10px] border-zinc-700">
              {historyCount}
            </Badge>
          )}
        </Button>

        <Button
          variant={activeTab === 'docs' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('docs')}
          className="gap-2 text-xs font-medium mr-auto"
        >
          <Code2 className="h-3.5 w-3.5 text-zinc-400" />
          مستندات API
        </Button>
      </nav>

      <SessionsModal
        open={showSessions}
        onClose={() => setShowSessions(false)}
        onShowToast={onShowToast}
      />
    </header>
  )
}

