import apiClient from './apiClient'

const resource = '/opening-stocks'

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

  upsertDraftItem(openingStockId, payload) {
    return apiClient.post(`${resource}/${openingStockId}/draft-items`, payload)
  },

  removeDraftItem(openingStockId, lineId) {
    return apiClient.delete(`${resource}/${openingStockId}/draft-items/${lineId}`)
  },

  confirm(openingStockId, payload = {}) {
    return apiClient.post(`${resource}/${openingStockId}/confirm`, payload)
  },
}
