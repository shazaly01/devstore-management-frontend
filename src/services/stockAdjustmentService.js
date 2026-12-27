import apiClient from './apiClient'

const resource = '/stock-adjustments'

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

  delete(id) {
    return apiClient.delete(`${resource}/${id}`)
  },

  getActiveDraft(storeId) {
    return apiClient.get(`${resource}/active-draft`, { params: { store_id: Number(storeId) } })
  },

  saveItemToActiveDraft(storeId, payload) {
    return apiClient.post(`${resource}/draft-items`, { ...payload, store_id: Number(storeId) })
  },

  upsertDraftItem(adjustmentId, payload) {
    return apiClient.post(`${resource}/${adjustmentId}/draft-items`, payload)
  },

  removeDraftItem(adjustmentId, lineId) {
    return apiClient.delete(`${resource}/${adjustmentId}/draft-items/${lineId}`)
  },

  getReview(adjustmentId) {
    return apiClient.get(`${resource}/${adjustmentId}/review`)
  },

  confirm(adjustmentId, payload = {}) {
    return apiClient.post(`${resource}/${adjustmentId}/confirm`, payload)
  },
}
