import { rebalanceApi } from '../api/rebalanceApi'

export const rebalanceService = {
  async getWallets(network = 'bsc') {
    const res = await rebalanceApi.getWallets(network)
    const list = res.data || res || []
    return Array.isArray(list) ? list : []
  },

  async sweepWallet(payload) {
    const res = await rebalanceApi.sweepWallet(payload)
    return res.data || res
  },

  async sweepBatch(payload) {
    const res = await rebalanceApi.sweepBatch(payload)
    return res.data || res
  },

  async estimateGas(payload) {
    const res = await rebalanceApi.estimateGas(payload)
    return res.data || res
  },

  async getSecuritySpecs() {
    const res = await rebalanceApi.getSecuritySpecs()
    return res.data || res || {}
  },

  async getTONTreasury() {
    const res = await rebalanceApi.getTONTreasury()
    return res.data || res || {}
  },

  async getRebalanceRecords(limit = 100) {
    const res = await rebalanceApi.getRebalanceRecords(limit)
    const list = res.data || res || []
    return Array.isArray(list) ? list : []
  },
}

