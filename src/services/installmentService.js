import apiClient from './apiClient'

const resource = '/installments'

export default {
  /**
   * جلب قائمة الأقساط المجدولة مقسمة صفحات حسب التبويب والفلاتر
   */
  get(page = 1, filters = {}) {
    return apiClient.get(resource, {
      params: {
        page,
        ...filters,
      },
    })
  },

  /**
   * جلب ملخص بطاقات المؤشرات السريعة (اليوم، المتأخرات، القادمة خلال 7 أيام، إجمالي المفتوح)
   */
  getSummary(date = null) {
    return apiClient.get(`${resource}/summary`, {
      params: date ? { date } : {},
    })
  },

  /**
   * جلب تقرير المديونيات الأسبوعي المجمّع لكل عميل (تقرير يوم السبت)
   */
  getWeeklyDebtReport(filters = {}) {
    return apiClient.get(`${resource}/weekly-debt-report`, {
      params: filters,
    })
  },

  /**
   * تقرير المديونيات الأسبوعي كملف PDF جاهز للحفظ أو الإرسال
   */
  getWeeklyDebtReportPdf() {
    return apiClient.get(`${resource}/weekly-debt-report/pdf`, {
      responseType: 'blob',
    })
  },

  /**
   * جلب الأقساط المفتوحة المستحقة على عميل محدد مرتبة حسب الأقدمية (FIFO)
   */
  getByCustomer(customerId) {
    return apiClient.get(`${resource}/customer/${customerId}`)
  },

  /**
   * جلب تفاصيل قسط محدد مع سجل سندات القبض المرتبطة بتسويته
   */
  find(id) {
    return apiClient.get(`${resource}/${id}`)
  },

  /**
   * تحصيل قسط محدد وإصدار سند قبض رسمي وقيد محاسبي مرتبط به
   */
  collect(id, payload) {
    return apiClient.post(`${resource}/${id}/collect`, payload)
  },
}
