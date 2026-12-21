import apiClient from './apiClient'

const resource = '/fiscal-years'

export default {
  get(filters = {}) {
    return apiClient.get(resource, {
      params: filters,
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

  closingPreview(id) {
    return apiClient.get(`${resource}/${id}/closing-preview`)
  },

  close(id) {
    return apiClient.post(`${resource}/${id}/close`)
  },

  reopen(id) {
    return apiClient.post(`${resource}/${id}/reopen`)
  },
}
