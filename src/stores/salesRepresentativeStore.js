import { defineStore } from 'pinia'
import { ref } from 'vue'
import salesRepresentativeService from '@/services/salesRepresentativeService'

export const useSalesRepresentativeStore = defineStore('salesRepresentative', () => {
  const salesRepresentatives = ref([])
  const pagination = ref({})
  const currentSalesRepresentative = ref(null)
  const statementData = ref(null)
  const statementLoading = ref(false)
  const loading = ref(false)
  const error = ref(null)
  const validationErrors = ref(null)

  function cleanFilters(filters) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== '' && filters[key] !== undefined) {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  function ensureDisplayLabel(item) {
    if (item && !item.display_label) {
      item.display_label = item.code ? `${item.code} - ${item.name}` : item.name
    }
    return item
  }

  async function fetchSalesRepresentatives(page = 1, filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await salesRepresentativeService.get(page, cleaned)
      const rows = response.data?.data || []
      salesRepresentatives.value = rows.map(ensureDisplayLabel)
      pagination.value = response.data?.meta || {}
      return salesRepresentatives.value
    } catch (err) {
      error.value = 'فشل في جلب بيانات مناديب المبيعات.'
      console.error(err)
      salesRepresentatives.value = []
      return []
    } finally {
      loading.value = false
    }
  }

  async function fetchSalesRepresentative(id) {
    loading.value = true
    error.value = null
    currentSalesRepresentative.value = null
    try {
      const response = await salesRepresentativeService.find(id)
      currentSalesRepresentative.value = ensureDisplayLabel(response.data?.data || null)
      return currentSalesRepresentative.value
    } catch (err) {
      error.value = 'فشل في جلب بيانات المندوب المطلوبة.'
      console.error(err)
      return null
    } finally {
      loading.value = false
    }
  }

  async function fetchSalesRepresentativeStatement(id, params = {}) {
    if (Number(statementData.value?.representative?.id) !== Number(id)) {
      statementData.value = null
    }
    statementLoading.value = true
    error.value = null
    try {
      const cleaned = cleanFilters(params)
      const response = await salesRepresentativeService.getStatement(id, cleaned)
      statementData.value = response.data?.data || null
      return statementData.value
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في جلب كشف حساب وتفاصيل المندوب.'
      console.error(err)
      statementData.value = null
      throw err
    } finally {
      statementLoading.value = false
    }
  }

  async function createSalesRepresentative(payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await salesRepresentativeService.create(payload)
      const created = ensureDisplayLabel(response.data?.data || response.data)
      if (created && created.id) {
        salesRepresentatives.value.unshift(created)
      }
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في تسجيل مندوب المبيعات الجديد.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateSalesRepresentative(id, payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await salesRepresentativeService.update(id, payload)
      const updated = ensureDisplayLabel(response.data?.data || response.data)
      if (updated && updated.id) {
        const index = salesRepresentatives.value.findIndex((r) => r.id === updated.id)
        if (index !== -1) {
          salesRepresentatives.value[index] = updated
        }
      }
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في تحديث بيانات مندوب المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteSalesRepresentative(id) {
    loading.value = true
    error.value = null
    try {
      const response = await salesRepresentativeService.delete(id)
      salesRepresentatives.value = salesRepresentatives.value.filter((r) => r.id !== id)
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في حذف مندوب المبيعات.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    salesRepresentatives,
    pagination,
    currentSalesRepresentative,
    statementData,
    statementLoading,
    loading,
    error,
    validationErrors,
    fetchSalesRepresentatives,
    fetchSalesRepresentative,
    fetchSalesRepresentativeStatement,
    createSalesRepresentative,
    updateSalesRepresentative,
    deleteSalesRepresentative,
  }
})
