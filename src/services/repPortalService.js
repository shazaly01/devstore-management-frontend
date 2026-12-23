// src/services/repPortalService.js
// خدمة بوابة المندوب على الجوال: كل النقاط مقيّدة في الخادم بالمندوب المرتبط بالمستخدم المسجّل
import apiClient from './apiClient'

const resource = '/rep'

export default {
  getSummary() {
    return apiClient.get(`${resource}/summary`)
  },

  getStatement(params = {}) {
    return apiClient.get(`${resource}/statement`, { params })
  },

  getCustomers(page = 1, filters = {}) {
    return apiClient.get(`${resource}/customers`, {
      params: {
        page,
        ...filters,
      },
    })
  },

  getCustomer(id) {
    return apiClient.get(`${resource}/customers/${id}`)
  },

  getCustomerStatement(id, params = {}) {
    return apiClient.get(`${resource}/customers/${id}/statement`, { params })
  },

  // --- تحصيلات المندوب (مسودات بانتظار تأكيد المحاسب) ---
  getReceipts(page = 1, filters = {}) {
    return apiClient.get(`${resource}/receipts`, {
      params: {
        page,
        ...filters,
      },
    })
  },

  getReceipt(id) {
    return apiClient.get(`${resource}/receipts/${id}`)
  },

  createReceipt(payload) {
    return apiClient.post(`${resource}/receipts`, payload)
  },

  updateReceipt(id, payload) {
    return apiClient.put(`${resource}/receipts/${id}`, payload)
  },

  deleteReceipt(id) {
    return apiClient.delete(`${resource}/receipts/${id}`)
  },

  // --- طلبات المندوب (مسودات فواتير بانتظار اعتماد مسؤول المبيعات) ---
  getItems(params = {}) {
    return apiClient.get(`${resource}/items`, { params })
  },

  getSales(page = 1, filters = {}) {
    return apiClient.get(`${resource}/sales`, {
      params: {
        page,
        ...filters,
      },
    })
  },

  getSale(id) {
    return apiClient.get(`${resource}/sales/${id}`)
  },

  previewSale(payload) {
    return apiClient.post(`${resource}/sales/preview`, payload)
  },

  createSale(payload) {
    return apiClient.post(`${resource}/sales`, payload)
  },

  updateSale(id, payload) {
    return apiClient.put(`${resource}/sales/${id}`, payload)
  },

  deleteSale(id) {
    return apiClient.delete(`${resource}/sales/${id}`)
  },
}
