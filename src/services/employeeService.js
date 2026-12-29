import apiClient from './apiClient'

const resource = '/employees'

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

  getStatement(id, params = {}) {
    return apiClient.get(`${resource}/${id}/statement`, { params })
  },

  // كشف حساب الموظف المرتبط بالمستخدم الحالي (السيرفر يحدد الموظف من جلسة الدخول)
  getMyStatement() {
    return apiClient.get('/my-account/statement')
  },

  // أصناف فاتورة من مشتريات الموظف
  getPurchaseInvoice(id, saleId) {
    return apiClient.get(`${resource}/${id}/purchases/${saleId}`)
  },

  // أصناف فاتورة من مشتريات المستخدم الحالي (السيرفر يرفض أي فاتورة لا تخصه)
  getMyPurchaseInvoice(saleId) {
    return apiClient.get(`/my-account/purchases/${saleId}`)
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
