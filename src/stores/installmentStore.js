import { defineStore } from 'pinia'
import { ref } from 'vue'
import installmentService from '@/services/installmentService'

export const useInstallmentStore = defineStore('installment', () => {
  // --- State ---
  const installments = ref([])
  const pagination = ref({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
  })

  const summary = ref({
    date: null,
    today_count: 0,
    today_amount: 0,
    overdue_count: 0,
    overdue_amount: 0,
    next_7_days_count: 0,
    next_7_days_amount: 0,
    total_open_count: 0,
    total_open_amount: 0,
  })

  const weeklyReport = ref({
    report_date: null,
    week_end: null,
    totals: {
      customers_count: 0,
      overdue_amount: 0,
      due_today_amount: 0,
      due_this_week_amount: 0,
      future_amount: 0,
      total_scheduled_debt: 0,
    },
    customers: [],
  })

  const customerOpenInstallments = ref([])

  const loading = ref(false)
  const summaryLoading = ref(false)
  const reportLoading = ref(false)
  const customerInstallmentsLoading = ref(false)
  const collecting = ref(false)

  const error = ref(null)
  const validationErrors = ref(null)

  // --- Actions ---
  /**
   * جلب الأقساط المجدولة مع الفلترة حسب التبويب والبحث
   */
  async function fetchInstallments(page = 1, filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await installmentService.get(page, filters)
      installments.value = response.data?.data || []
      if (response.data?.meta) {
        pagination.value = response.data.meta
      }
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في جلب قائمة الأقساط والمستحقات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * جلب بطاقات المؤشرات السريعة لشاشة السدادات
   */
  async function fetchSummary(date = null) {
    summaryLoading.value = true
    try {
      const response = await installmentService.getSummary(date)
      if (response.data?.data) {
        summary.value = {
          ...summary.value,
          ...response.data.data,
        }
      }
      return summary.value
    } catch (err) {
      console.error('فشل في جلب ملخص مؤشرات السدادات:', err)
      return summary.value
    } finally {
      summaryLoading.value = false
    }
  }

  /**
   * جلب تقرير المديونيات الأسبوعي المجمّع لكل عميل (تقرير السبت)
   */
  async function fetchWeeklyDebtReport(filters = {}) {
    reportLoading.value = true
    error.value = null
    try {
      const response = await installmentService.getWeeklyDebtReport(filters)
      if (response.data?.data) {
        weeklyReport.value = {
          ...weeklyReport.value,
          ...response.data.data,
        }
      }
      return weeklyReport.value
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في جلب تقرير المديونيات الأسبوعي.'
      console.error(err)
      throw err
    } finally {
      reportLoading.value = false
    }
  }

  /**
   * جلب الأقساط المفتوحة لعميل محدد (تُستخدم في شاشة سندات القبض العادية)
   */
  async function fetchCustomerInstallments(customerId) {
    if (!customerId) {
      customerOpenInstallments.value = []
      return []
    }

    customerInstallmentsLoading.value = true
    try {
      const response = await installmentService.getByCustomer(customerId)
      customerOpenInstallments.value = response.data?.data || []
      return customerOpenInstallments.value
    } catch (err) {
      console.error('فشل في جلب أقساط العميل المفتوحة:', err)
      customerOpenInstallments.value = []
      return []
    } finally {
      customerInstallmentsLoading.value = false
    }
  }

  /**
   * تنفيذ تحصيل قسط محدد وتوليد سند القبض والقيد المحاسبي المرتبط به
   */
  async function collectInstallment(installmentId, payload) {
    collecting.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await installmentService.collect(installmentId, payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشلت عملية تحصيل القسط.'
      console.error(err)
      throw err
    } finally {
      collecting.value = false
    }
  }

  return {
    installments,
    pagination,
    summary,
    weeklyReport,
    customerOpenInstallments,
    loading,
    summaryLoading,
    reportLoading,
    customerInstallmentsLoading,
    collecting,
    error,
    validationErrors,
    fetchInstallments,
    fetchSummary,
    fetchWeeklyDebtReport,
    fetchCustomerInstallments,
    collectInstallment,
  }
})
