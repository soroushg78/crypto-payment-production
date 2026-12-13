/**
 * Truncate a blockchain address (e.g. 0x1234...5678)
 */
export function truncateAddress(address, startLength = 6, endLength = 4) {
  if (!address) return ''
  if (address.length <= startLength + endLength) return address
  return `${address.slice(0, startLength)}...${address.slice(-endLength)}`
}

/**
 * Format USD currency
 */
export function formatUSD(amount) {
  if (amount == null || isNaN(amount)) return '$0.00'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Format Crypto amount
 */
export function formatCrypto(amount, symbol = '') {
  if (amount == null || isNaN(amount)) return '0.00'
  const precision = amount < 0.01 ? 6 : amount < 1 ? 4 : 2
  const formatted = Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: precision,
  })
  return symbol ? `${formatted} ${symbol}` : formatted
}

/**
 * Format timestamp to readable string
 */
export function formatDateTime(dateInput) {
  if (!dateInput) return '-'
  const date = new Date(dateInput)
  if (isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

