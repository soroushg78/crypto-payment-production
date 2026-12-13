export const NETWORKS = {
  BSC: {
    id: 'bsc',
    name: 'BNB Smart Chain',
    shortName: 'BSC',
    standard: 'BEP-20',
    nativeCoin: 'BNB',
    explorer: 'https://bscscan.com',
  },
  ETH: {
    id: 'eth',
    name: 'Ethereum Mainnet',
    shortName: 'ETH',
    standard: 'ERC-20',
    nativeCoin: 'ETH',
    explorer: 'https://etherscan.io',
  },
  TON: {
    id: 'ton',
    name: 'The Open Network',
    shortName: 'TON',
    standard: 'W5 / V5R1',
    nativeCoin: 'TON',
    explorer: 'https://tonviewer.com',
  },
}

export const INVOICE_STATUS = {
  PENDING: {
    label: 'در انتظار پرداخت',
    badgeVariant: 'warning',
  },
  PAID: {
    label: 'تسویه شده',
    badgeVariant: 'success',
  },
  EXPIRED: {
    label: 'منقضی شده',
    badgeVariant: 'destructive',
  },
}

