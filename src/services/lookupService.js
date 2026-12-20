// src/services/lookupService.js
import apiClient from './apiClient'

const prefix = '/lookups'

export default {
  getStores(filters = {}) {
    return apiClient.get(`${prefix}/stores`, { params: filters })
  },

  getItems(filters = {}) {
    return apiClient.get(`${prefix}/items`, { params: filters })
  },

  refreshItemsStock(payload) {
    return apiClient.post(`${prefix}/items/refresh-stock`, payload)
  },

  getCustomers(filters = {}) {
    return apiClient.get(`${prefix}/customers`, { params: filters })
  },

  getTreasuries(filters = {}) {
    return apiClient.get(`${prefix}/treasuries`, { params: filters })
  },

  getBanks(filters = {}) {
    return apiClient.get(`${prefix}/banks`, { params: filters })
  },

  getCategories(filters = {}) {
    return apiClient.get(`${prefix}/categories`, { params: filters })
  },

  getCostCenters(filters = {}) {
    return apiClient.get(`${prefix}/cost-centers`, { params: filters })
  },

  getSalesRepresentatives(filters = {}) {
    return apiClient.get(`${prefix}/sales-representatives`, { params: filters })
  },
}
