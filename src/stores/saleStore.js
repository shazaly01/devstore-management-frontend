//src\stores\saleStore.js
import { defineStore } from 'pinia'
import { ref } from 'vue'
import saleService from '@/services/saleService'

export const useSaleStore = defineStore('sale', () => {
  // --- State ---
  const sales = ref([])
  const pagination = ref({})
  const currentSale = ref(null)
  const loading = ref(false)
  const error = ref(null)
  const validationErrors = ref(null)

  const dailySummary = ref({
    date: null,
    sales_count: 0,
    returns_count: 0,
    cash_total: 0,
    bank_total: 0,
    credit_total: 0,
    sales_total: 0,
    returns_total: 0,
    net_total: 0,
  })
  const dailySummaryLoading = ref(false)

  // --- Helper to clean filters ---
  function cleanFilters(filters) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== '') {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  // رقم آخر طلب للقائمة، لتجاهل استجابة طلب أقدم تصل متأخرة
  let latestListRequest = 0

  // --- Actions ---
  /**
   * silent: تحديث في الخلفية يُبقي الصفوف الحالية معروضة بدلاً من مؤشر التحميل
   * تُرجع true إذا طُبقت بيانات هذا الطلب على القائمة
   */
  async function fetchSales(page = 1, filters = {}, { silent = false } = {}) {
    const requestId = ++latestListRequest
    if (!silent) loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await saleService.get(page, cleaned)
      if (requestId !== latestListRequest) return false
      sales.value = response.data.data
      pagination.value = response.data.meta
      return true
    } catch (err) {
      console.error(err)
      if (requestId !== latestListRequest) return false
      error.value = 'فشل في جلب فواتير المبيعات.'
      if (!silent) sales.value = []
      return false
    } finally {
      if (requestId === latestListRequest) loading.value = false
    }
  }

  async function fetchDailySummary(params = {}) {
    dailySummaryLoading.value = true
    const cleaned = cleanFilters(params)
    try {
      const response = await saleService.getDailySummary(cleaned)
      if (response.data?.data) {
        dailySummary.value = response.data.data
      }
      return dailySummary.value
    } catch (err) {
      console.error('فشل في جلب ملخص مبيعات اليوم للمستخدم:', err)
      return dailySummary.value
    } finally {
      dailySummaryLoading.value = false
    }
  }

  async function fetchSale(id) {
    loading.value = true
    error.value = null
    currentSale.value = null
    try {
      const response = await saleService.find(id)
      currentSale.value = response.data.data
    } catch (err) {
      error.value = 'فشل في جلب بيانات فاتورة المبيعات.'
      console.error(err)
    } finally {
      loading.value = false
    }
  }

  /**
   * جلب تفاصيل فاتورة مبيعات محددة وإرجاعها مباشرة دون تعديل currentSale
   * (تُستخدم عند جلب أصناف وتشغيلات الفاتورة الأصلية في مرتجع المبيعات أو تعديل المرتجع)
   */
  async function fetchSaleById(id) {
    const response = await saleService.find(id)
    return response.data?.data || null
  }

  async function createSale(payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await saleService.create(payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في إنشاء فاتورة المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateSale(id, payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await saleService.update(id, payload)
      if (response.data?.data) {
        currentSale.value = response.data.data
      }
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في تحديث فاتورة المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function confirmSale(id, payload = {}) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await saleService.confirm(id, payload)
      const confirmedData = response.data?.data

      if (confirmedData) {
        if (currentSale.value && Number(currentSale.value.id) === Number(id)) {
          currentSale.value = confirmedData
        }
        const idx = sales.value.findIndex((s) => Number(s.id) === Number(id))
        if (idx !== -1) {
          sales.value[idx] = confirmedData
        }
      }

      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors || null
      }
      error.value = err.response?.data?.message || 'فشل في اعتماد وترحيل فاتورة المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteSale(id) {
    loading.value = true
    error.value = null
    try {
      const response = await saleService.delete(id)
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في حذف فاتورة المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function swapRawMaterials(id, payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await saleService.swapRawMaterials(id, payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في تبديل خامات الفاتورة.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    sales,
    pagination,
    currentSale,
    dailySummary,
    dailySummaryLoading,
    loading,
    error,
    validationErrors,
    fetchSales,
    fetchDailySummary,
    fetchSale,
    fetchSaleById,
    createSale,
    updateSale,
    confirmSale,
    deleteSale,
    swapRawMaterials,
  }
})
