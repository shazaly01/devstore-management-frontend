import apiClient from './apiClient'

const resource = '/items'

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

  refreshStock(payload) {
    return apiClient.post(`${resource}/refresh-stock`, payload)
  },

  // [إضافة]: دالة إرسال حد الطلب للصنف بناءً على المخزن المحدد
  updateReorderLevel(id, payload) {
    return apiClient.put(`${resource}/${id}/reorder-level`, payload)
  },

  // حفظ الأسعار المتغيرة فقط من نافذة التعديل السريع
  updatePrices(id, prices) {
    return apiClient.put(`${resource}/${id}/prices`, { prices })
  },
}
