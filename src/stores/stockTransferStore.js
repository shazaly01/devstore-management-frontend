// src/stores/stockTransferStore.js
import { defineStore } from 'pinia'
import { ref } from 'vue'
import stockTransferService from '@/services/stockTransferService'

export const useStockTransferStore = defineStore('stockTransfer', () => {
  const stockTransfers = ref([])
  const pagination = ref({})
  const pendingIncomingCount = ref(0)
  const currentStockTransfer = ref(null)
  const loading = ref(false)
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

  async function fetchStockTransfers(page = 1, filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await stockTransferService.get(page, cleanFilters(filters))
      stockTransfers.value = Array.isArray(response.data?.data) ? response.data.data : []
      pagination.value = response.data?.meta || {}
      pendingIncomingCount.value = Number(response.data?.summary?.pending_incoming_count ?? 0)
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في جلب سندات التحويل بين المخازن.')
      stockTransfers.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  async function fetchStockTransfer(id) {
    loading.value = true
    error.value = null
    currentStockTransfer.value = null
    try {
      const response = await stockTransferService.find(id)
      currentStockTransfer.value = response.data?.data || null
      return currentStockTransfer.value
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في جلب تفاصيل سند التحويل المخزني.')
      throw err
    } finally {
      loading.value = false
    }
  }

  async function createStockTransfer(payload) {
    loading.value = true
    clearErrors()
    try {
      const response = await stockTransferService.create(payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = extractErrorMessage(err, 'فشل في حفظ سند التحويل المخزني.')
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateStockTransfer(id, payload) {
    loading.value = true
    clearErrors()
    try {
      const response = await stockTransferService.update(id, payload)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = extractErrorMessage(err, 'فشل في تحديث سند التحويل المخزني.')
      throw err
    } finally {
      loading.value = false
    }
  }

  async function confirmStockTransfer(id) {
    loading.value = true
    clearErrors()
    try {
      const response = await stockTransferService.confirm(id)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = extractErrorMessage(err, 'فشل في اعتماد سند التحويل المخزني.')
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteStockTransfer(id) {
    loading.value = true
    clearErrors()
    try {
      const response = await stockTransferService.delete(id)
      return response.data
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في حذف سند التحويل المخزني.')
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    stockTransfers,
    pagination,
    pendingIncomingCount,
    currentStockTransfer,
    loading,
    error,
    validationErrors,
    clearErrors,
    fetchStockTransfers,
    fetchStockTransfer,
    createStockTransfer,
    updateStockTransfer,
    confirmStockTransfer,
    deleteStockTransfer,
  }
})
