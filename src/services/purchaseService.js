import apiClient from './apiClient'

const resource = '/purchases'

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

  confirm(id, payload = {}) {
    return apiClient.post(`${resource}/${id}/confirm`, payload)
  },

  delete(id) {
    return apiClient.delete(`${resource}/${id}`)
  },
}
