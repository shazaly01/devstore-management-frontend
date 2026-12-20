import apiClient from './apiClient'

const resource = '/settings'

export default {
  /**
   * جلب جميع الإعدادات مع إمكانية التصفية بحسب التبويب (group)
   */
  getSettings(group = null) {
    return apiClient.get(resource, {
      params: group ? { group } : {},
    })
  },

  /**
   * جلب إعدادات التشغيل العامة غير الحساسة (متاحة لجميع المستخدمين المسجلين)
   */
  getRuntimeSettings() {
    return apiClient.get(`${resource}/runtime`)
  },

  /**
   * جلب إعداد محدد بواسطة المفتاح
   */
  getSettingByKey(key) {
    return apiClient.get(`${resource}/${key}`)
  },

  /**
   * تحديث حزمة من الإعدادات دفعة واحدة
   */
  updateSettings(payload) {
    return apiClient.put(resource, payload)
  },

  /**
   * رفع ومعالجة شعار الشركة عبر FormData
   */
  uploadLogo(file) {
    const formData = new FormData()
    formData.append('logo', file)

    return apiClient.post(`${resource}/logo`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },

  /**
   * حذف شعار الشركة الحالي
   */
  deleteLogo() {
    return apiClient.delete(`${resource}/logo`)
  },

  /**
   * معاينة أعداد السجلات التي ستُحذف أو تُصفَّر قبل تنفيذ التصفير
   * @param {'transactions_only'|'full'} mode
   */
  previewSystemReset(mode) {
    return apiClient.get(`${resource}/reset/preview`, {
      params: { mode },
    })
  },

  /**
   * تنفيذ عملية تصفير النظام بعد التحقق الثلاثي والنسخ الاحتياطي الإجباري
   * @param {{ mode: 'transactions_only'|'full', password: string, confirmation_phrase: string }} payload
   */
  executeSystemReset(payload) {
    return apiClient.post(`${resource}/reset`, payload)
  },

  /**
   * بناء الرابط المباشر لعرض شعار الشركة مع معامل كسر الكاش عند التحديث
   */
  getLogoUrl(logoPath) {
    if (!logoPath || typeof logoPath !== 'string' || logoPath.trim() === '') {
      return null
    }

    const apiBase = (apiClient.defaults.baseURL || '/api').replace(/\/+$/, '')
    const version = encodeURIComponent(logoPath.trim().split('/').pop() || '')

    return `${apiBase}/settings/logo?v=${version}`
  },
}
