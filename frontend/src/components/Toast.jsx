import React from 'react'
import { CheckCircle2, AlertCircle, Info } from 'lucide-react'

export default function Toast({ message, type = 'info' }) {
  if (!message) return null

  const isSuccess = type === 'success'
  const isError = type === 'error'

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
      <div
        className={`flex items-center gap-2 px-3.5 py-2 rounded-lg border shadow-lg text-xs font-medium ${
          isSuccess
            ? 'bg-zinc-900 border-emerald-900/60 text-emerald-300'
            : isError
            ? 'bg-zinc-900 border-red-900/60 text-red-300'
            : 'bg-zinc-900 border-zinc-800 text-zinc-200'
        }`}
      >
        {isSuccess && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
        {isError && <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />}
        {!isSuccess && !isError && <Info className="h-4 w-4 text-zinc-400 shrink-0" />}
        <span>{message}</span>
      </div>
    </div>
  )
}
