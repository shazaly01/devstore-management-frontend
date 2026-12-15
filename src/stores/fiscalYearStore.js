import { defineStore } from 'pinia'
import { ref } from 'vue'
import fiscalYearService from '@/services/fiscalYearService'

export const useFiscalYearStore = defineStore('fiscalYear', () => {
  const fiscalYears = ref([])
  const currentFiscalYear = ref(null)
  const loading = ref(false)
  const saving = ref(false)
  const actionLoadingId = ref(null)
  const error = ref(null)
  const validationErrors = ref(null)

  function cleanFilters(filters = {}) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== undefined && filters[key] !== '') {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  function extractErrorMessage(err, fallback) {
    const errors = err.response?.data?.errors
    if (errors && typeof errors === 'object') {
      const firstKey = Object.keys(errors)[0]
      if (firstKey && Array.isArray(errors[firstKey]) && errors[firstKey][0]) {
        return errors[firstKey][0]
      }
    }
    return err.response?.data?.message || fallback
  }

  function clearErrors() {
    error.value = null
    validationErrors.value = null
  }

  async function fetchFiscalYears(filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await fiscalYearService.get(cleanFilters(filters))
      fiscalYears.value = Array.isArray(response.data?.data) ? response.data.data : []
      return fiscalYears.value
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في جلب قائمة السنوات المالية.')
      fiscalYears.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createFiscalYear(payload) {
    saving.value = true
    clearErrors()
    try {
      const response = await fiscalYearService.create(payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في إنشاء السنة المالية.')
      throw err
    } finally {
      saving.value = false
    }
  }

  async function updateFiscalYear(id, payload) {
    saving.value = true
    clearErrors()
    try {
      const response = await fiscalYearService.update(id, payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في تحديث بيانات السنة المالية.')
      throw err
    } finally {
      saving.value = false
    }
  }

  async function deleteFiscalYear(id) {
    actionLoadingId.value = id
    error.value = null
    try {
      const response = await fiscalYearService.delete(id)
      return response.data
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في حذف السنة المالية.')
      throw err
    } finally {
      actionLoadingId.value = null
    }
  }

  async function closeFiscalYear(id) {
    actionLoadingId.value = id
    error.value = null
    try {
      const response = await fiscalYearService.close(id)
      return response.data
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في إغلاق السنة المالية.')
      throw err
    } finally {
      actionLoadingId.value = null
    }
  }

  async function reopenFiscalYear(id) {
    actionLoadingId.value = id
    error.value = null
    try {
      const response = await fiscalYearService.reopen(id)
      return response.data
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في إعادة فتح السنة المالية.')
      throw err
    } finally {
      actionLoadingId.value = null
    }
  }

  return {
    fiscalYears,
    currentFiscalYear,
    loading,
    saving,
    actionLoadingId,
    error,
    validationErrors,
    clearErrors,
    fetchFiscalYears,
    createFiscalYear,
    updateFiscalYear,
    deleteFiscalYear,
    closeFiscalYear,
    reopenFiscalYear,
  }
})
