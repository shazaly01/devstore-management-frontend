import { defineStore } from 'pinia'
import { ref } from 'vue'
import priceListService from '@/services/priceListService'

export const usePriceListStore = defineStore('priceList', () => {
  const priceLists = ref([])
  const loading = ref(false)
  const saving = ref(false)

  async function fetchPriceLists() {
    loading.value = true
    try {
      const response = await priceListService.get()
      priceLists.value = response.data?.data || []
    } finally {
      loading.value = false
    }
  }

  async function savePriceList({ id, name }) {
    saving.value = true
    try {
      const response = id
        ? await priceListService.update(id, { name })
        : await priceListService.create({ name })
      return response.data
    } finally {
      saving.value = false
    }
  }

  async function deletePriceList(id) {
    const response = await priceListService.delete(id)
    return response.data
  }

  return { priceLists, loading, saving, fetchPriceLists, savePriceList, deletePriceList }
})
