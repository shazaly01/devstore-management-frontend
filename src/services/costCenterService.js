import apiClient from './apiClient'

const resource = '/cost-centers'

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
}
