import { useState, useCallback } from 'react'
import { copyToClipboard } from '../utils/crypto'

export function useClipboard(timeout = 2000) {
  const [copiedKey, setCopiedKey] = useState(null)

  const copy = useCallback(
    async (text, key = 'default') => {
      const ok = await copyToClipboard(text)
      if (ok) {
        setCopiedKey(key)
        setTimeout(() => setCopiedKey(null), timeout)
        return true
      }
      return false
    },
    [timeout]
  )

  return { copiedKey, copy, isCopied: (key = 'default') => copiedKey === key }
}

