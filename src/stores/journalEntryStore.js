//src\stores\journalEntryStore.js
import { defineStore } from 'pinia'
import { ref } from 'vue'
import journalEntryService from '@/services/journalEntryService'

export const useJournalEntryStore = defineStore('journalEntry', () => {
  // --- State ---
  const journalEntries = ref([])
  const pagination = ref({})
  const totals = ref({
    entries_count: 0,
    total_debit: 0,
    total_credit: 0,
    is_balanced: true,
  })
  const currentJournalEntry = ref(null)
  const loading = ref(false)
  const error = ref(null)
  const validationErrors = ref(null)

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

  // --- Actions ---
  async function fetchJournalEntries(page = 1, filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await journalEntryService.get(page, filters)
      const payload = response.data?.data
      if (Array.isArray(payload)) {
        journalEntries.value = payload
        pagination.value = response.data?.meta || {}
      } else {
        journalEntries.value = payload?.data || []
        pagination.value = payload?.meta || response.data?.meta || {}
      }
      totals.value = response.data?.totals ||
        response.data?.grandSummary || {
          entries_count: journalEntries.value.length,
          total_debit: 0,
          total_credit: 0,
          is_balanced: true,
        }
    } catch (err) {
      error.value = 'Failed to fetch journal entries.'
      console.error(err)
      journalEntries.value = []
      totals.value = { entries_count: 0, total_debit: 0, total_credit: 0, is_balanced: true }
    } finally {
      loading.value = false
    }
  }

  async function fetchJournalEntry(id) {
    loading.value = true
    error.value = null
    currentJournalEntry.value = null
    try {
      const response = await journalEntryService.find(id)
      currentJournalEntry.value = response.data.data
    } catch (err) {
      error.value = 'Failed to fetch journal entry.'
      console.error(err)
    } finally {
      loading.value = false
    }
  }

  async function createJournalEntry(payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      await journalEntryService.create(payload)
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في إنشاء القيد المالي.')
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function updateJournalEntry(id, payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      await journalEntryService.update(id, payload)
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data?.errors || null
      }
      error.value = extractErrorMessage(err, 'فشل في تحديث القيد المالي.')
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteJournalEntry(id) {
    loading.value = true
    error.value = null
    try {
      await journalEntryService.delete(id)
    } catch (err) {
      error.value = extractErrorMessage(err, 'فشل في حذف القيد المالي.')
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  // --- Return public API ---
  return {
    journalEntries,
    pagination,
    totals,
    currentJournalEntry,
    loading,
    error,
    validationErrors,
    fetchJournalEntries,
    fetchJournalEntry,
    createJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
  }
})
