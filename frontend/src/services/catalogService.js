import { catalogApi } from '../api/catalogApi'

export const catalogService = {
  async getNetworks() {
    const res = await catalogApi.getNetworks()
    const list = res.data || res || []
    return Array.isArray(list) ? list : []
  },

  async getCurrencies(networkId) {
    if (!networkId) return []
    const res = await catalogApi.getCurrencies(networkId)
    const list = res.data || res || []
    return Array.isArray(list) ? list : []
  },
}

