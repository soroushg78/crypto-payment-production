import React, { useState, useEffect } from 'react'
import { Provider } from 'react-redux'
import store from './redux/store'
import { AuthProvider, useAuth } from './context/AuthContext'
import Header from './components/layout/Header'
import Toast from './components/Toast'
import LoginPage from './pages/LoginPage'
import CheckoutPage from './pages/CheckoutPage'
import HistoryPage from './pages/HistoryPage'
import RebalancePage from './pages/RebalancePage'
import RebalanceHistoryPage from './pages/RebalanceHistoryPage'
import ApiDocsPage from './pages/ApiDocsPage'
import { invoiceService } from './services/invoiceService'
import { rebalanceService } from './services/rebalanceService'

const VALID_TABS = ['checkout', 'rebalance', 'rebalance-records', 'history', 'docs']

const getInitialTab = () => {
  // 1. Check URL Hash
  const hash = window.location.hash.replace('#', '').trim()
  if (VALID_TABS.includes(hash)) {
    return hash
  }
  // 2. Check localStorage
  try {
    const saved = localStorage.getItem('crypto_active_tab')
    if (saved && VALID_TABS.includes(saved)) {
      return saved
    }
  } catch {
    // ignore
  }
  // 3. Default
  return 'rebalance'
}

function MainApp() {
  const { isAuthenticated } = useAuth()
  const [activeTab, setActiveTabState] = useState(getInitialTab)
  const [toast, setToast] = useState({ message: '', type: 'info' })
  const [invoiceCount, setInvoiceCount] = useState(0)
  const [rebalanceCount, setRebalanceCount] = useState(0)

  const setActiveTab = (tab) => {
    if (VALID_TABS.includes(tab)) {
      setActiveTabState(tab)
      try {
        localStorage.setItem('crypto_active_tab', tab)
        window.history.replaceState(null, '', '#' + tab)
      } catch {
        // ignore
      }
    }
  }

  useEffect(() => {
    // Ensure initial URL hash matches activeTab
    if (!window.location.hash || !VALID_TABS.includes(window.location.hash.replace('#', '').trim())) {
      window.history.replaceState(null, '', '#' + activeTab)
    }

    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').trim()
      if (VALID_TABS.includes(hash)) {
        setActiveTabState(hash)
        try {
          localStorage.setItem('crypto_active_tab', hash)
        } catch {
          // ignore
        }
      }
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [activeTab])

  const refreshInvoiceCount = async () => {
    try {
      const list = await invoiceService.listInvoices(100)
      setInvoiceCount(list.length)
    } catch {
      // ignore
    }
  }

  const refreshRebalanceCount = async () => {
    try {
      const list = await rebalanceService.getRebalanceRecords(150)
      setRebalanceCount(Array.isArray(list) ? list.length : (list?.data?.length || 0))
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (isAuthenticated) {
      refreshInvoiceCount()
      refreshRebalanceCount()
    }
  }, [isAuthenticated])

  const showToast = (message, type = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast({ message: '', type: 'info' }), 3500)
  }

  const handleInvoiceCreated = () => {
    refreshInvoiceCount()
  }

  if (!isAuthenticated) {
    return (
      <div className="app-container flex min-h-[85vh] items-center justify-center">
        <Toast message={toast.message} type={toast.type} />
        <LoginPage />
      </div>
    )
  }

  return (
    <div className="app-container">
      <Toast message={toast.message} type={toast.type} />

      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        historyCount={invoiceCount}
        rebalanceCount={rebalanceCount}
        onShowToast={showToast}
      />

      <main className="mt-2.5">
        {activeTab === 'checkout' && (
          <CheckoutPage
            onInvoiceCreated={handleInvoiceCreated}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'rebalance' && (
          <RebalancePage
            onShowToast={showToast}
            onNavigateToRecords={() => {
              refreshRebalanceCount()
              setActiveTab('rebalance-records')
            }}
          />
        )}

        {activeTab === 'rebalance-records' && (
          <RebalanceHistoryPage
            onShowToast={showToast}
            onNavigateToRebalance={() => setActiveTab('rebalance')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPage
            onCountUpdated={(count) => setInvoiceCount(count)}
            onShowToast={showToast}
            onCopy={(text, label) => {
              navigator.clipboard.writeText(text)
              showToast(`${label} کپی شد`, 'success')
            }}
          />
        )}

        {activeTab === 'docs' && (
          <ApiDocsPage onShowToast={showToast} />
        )}
      </main>
    </div>
  )
}

export default function App() {
  return (
    <Provider store={store}>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </Provider>
  )
}
