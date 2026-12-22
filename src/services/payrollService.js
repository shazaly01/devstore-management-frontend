import apiClient from './apiClient'

const resource = '/payroll-runs'

export default {
  get(page = 1, params = {}) {
    return apiClient.get(resource, { params: { page, ...params } })
  },

  // runDate اختياري: تُحتسب مشتريات الموظفين حتى هذا التاريخ
  preview(period, runDate = null) {
    return apiClient.get(`${resource}/preview`, { params: { period, run_date: runDate || undefined } })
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
