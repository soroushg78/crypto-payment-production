import { invoiceApi } from '../api/invoiceApi'

export const invoiceService = {
  async createInvoice(payload) {
    const res = await invoiceApi.createInvoice(payload)
    return res.data || res
  },

  async getInvoiceById(id) {
    const res = await invoiceApi.getInvoiceById(id)
    return res.data || res
  },

  async getInvoiceByNumber(number) {
    const res = await invoiceApi.getInvoiceByNumber(number)
    return res.data || res
  },

  async listInvoices(limit = 100) {
    const res = await invoiceApi.listInvoices(limit)
    const list = res.data || res || []
    return Array.isArray(list) ? list : []
  },

  async getRates() {
    const res = await invoiceApi.getRates()
    return res.data || res || {}
  },
}

