// src/services/stockTransferService.js
import apiClient from './apiClient'

const resource = '/stock-transfers'

export default {
  get(page = 1, filters = {}) {
    return apiClient.get(resource, {
      params: {
        page,
        ...filters,
      },
    })
  },

  find(id) {
    return apiClient.get(`${resource}/${id}`)
  },

  create(payload) {
    return apiClient.post(resource, payload)
  },

  update(id, payload) {
    return apiClient.put(`${resource}/${id}`, payload)
  },

  confirm(id) {
    return apiClient.post(`${resource}/${id}/confirm`)
  },

  delete(id) {
    return apiClient.delete(`${resource}/${id}`)
  },
}
