import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import costCenterService from '@/services/costCenterService'

export const useCostCenterStore = defineStore('costCenter', () => {
  const costCenters = ref([])
  const flatCostCenters = ref([])
  const leafCostCenters = ref([])
  const leafLoaded = ref(false)
  const flatLoaded = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const actionLoadingId = ref(null)
  const error = ref(null)
  const validationErrors = ref(null)

  const hasActiveLeafCenters = computed(() => leafCostCenters.value.length > 0)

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

  function invalidateCache() {
    leafLoaded.value = false
    flatLoaded.value = false
  }

  async function fetchCostCenters(filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await costCenterService.get(cleanFilters(filters))
      costCenters.value = Array.isArray(response.data?.data) ? response.data.data : []
      return costCenters.value
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في جلب شجرة مراكز التكلفة.')
      costCenters.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchFlatCostCenters(force = false) {
    if (flatLoaded.value && !force) {
      return flatCostCenters.value
    }
    try {
      const response = await costCenterService.get({ flat: 1 })
      flatCostCenters.value = Array.isArray(response.data?.data) ? response.data.data : []
      flatLoaded.value = true
      return flatCostCenters.value
    } catch (err) {
      flatCostCenters.value = []
      throw err
    }
  }

  async function fetchLeafCostCenters(force = false) {
    if (leafLoaded.value && !force) {
      return leafCostCenters.value
    }
    try {
      const response = await costCenterService.get({ flat: 1, active_only: 1, leaf_only: 1 })
      leafCostCenters.value = Array.isArray(response.data?.data) ? response.data.data : []
      leafLoaded.value = true
      return leafCostCenters.value
    } catch (err) {
      leafCostCenters.value = []
      throw err
    }
  }

  async function createCostCenter(payload) {
    saving.value = true
    clearErrors()
    try {
      const response = await costCenterService.create(payload)
      invalidateCache()
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في إنشاء مركز التكلفة.')
      throw err
    } finally {
      saving.value = false
    }
  }

  async function updateCostCenter(id, payload) {
    saving.value = true
    clearErrors()
    try {
      const response = await costCenterService.update(id, payload)
      invalidateCache()
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في تحديث بيانات مركز التكلفة.')
      throw err
    } finally {
      saving.value = false
    }
  }

  async function deleteCostCenter(id) {
    actionLoadingId.value = id
    error.value = null
    try {
      const response = await costCenterService.delete(id)
      invalidateCache()
      return response.data
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في حذف مركز التكلفة.')
      throw err
    } finally {
      actionLoadingId.value = null
    }
  }

  return {
    costCenters,
    flatCostCenters,
    leafCostCenters,
    leafLoaded,
    flatLoaded,
    hasActiveLeafCenters,
    loading,
    saving,
    actionLoadingId,
    error,
    validationErrors,
    clearErrors,
    invalidateCache,
    fetchCostCenters,
    fetchFlatCostCenters,
    fetchLeafCostCenters,
    createCostCenter,
    updateCostCenter,
    deleteCostCenter,
  }
})
