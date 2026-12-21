import apiClient from './apiClient'

const resource = '/payroll-runs'

export default {
  get(page = 1, params = {}) {
    return apiClient.get(resource, { params: { page, ...params } })
  },

  preview(period) {
    return apiClient.get(`${resource}/preview`, { params: { period } })
  },

  find(id) {
    return apiClient.get(`${resource}/${id}`)
  },

  run(payload) {
    return apiClient.post(resource, payload)
  },

  cancel(id) {
    return apiClient.delete(`${resource}/${id}`)
  },

  pay(payload) {
    return apiClient.post(`${resource}/pay`, payload)
  },
}
