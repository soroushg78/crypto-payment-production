/**
 * Returns explorer URL for transaction hash or address
 */
export function getExplorerUrl(networkID, value, type = 'tx', isTestnet = false) {
  const net = (networkID || 'bsc').toLowerCase()
  const path = type === 'address' ? 'address' : 'tx'
  const isTest = isTestnet === true || isTestnet === 'true' || isTestnet === 1 || isTestnet === 't'

  if (isTest) {
    switch (net) {
      case 'bsc':
      case 'binance':
        return `https://testnet.bscscan.com/${path}/${value}`
      case 'eth':
      case 'ethereum':
        return `https://sepolia.etherscan.io/${path}/${value}`
      case 'ton':
        return type === 'address'
          ? `https://testnet.tonviewer.com/${value}`
          : `https://testnet.tonviewer.com/transaction/${value}`
      default:
        return `https://testnet.bscscan.com/${path}/${value}`
    }
  }

  switch (net) {
    case 'bsc':
    case 'binance':
      return `https://bscscan.com/${path}/${value}`
    case 'eth':
    case 'ethereum':
      return `https://etherscan.io/${path}/${value}`
    case 'ton':
      return type === 'address'
        ? `https://tonviewer.com/${value}`
        : `https://tonviewer.com/transaction/${value}`
    default:
      return `https://bscscan.com/${path}/${value}`
  }
}

/**
 * Copy text to clipboard safely
 */
export async function copyToClipboard(text) {
  if (!text) return false
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    } else {
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      const successful = document.execCommand('copy')
      textArea.remove()
      return successful
    }
  } catch (err) {
    console.error('Failed to copy to clipboard:', err)
    return false
  }
}

