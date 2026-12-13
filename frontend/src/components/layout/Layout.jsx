import React from 'react'
import Header from './Header'

export default function Layout({
  children,
  activeTab,
  setActiveTab,
  historyCount,
  rebalanceCount,
}) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-zinc-800 selection:text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          historyCount={historyCount}
          rebalanceCount={rebalanceCount}
        />

        <main className="transition-all duration-200">
          {children}
        </main>
      </div>
    </div>
  )
}

