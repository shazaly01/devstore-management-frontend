// src/stores/lookupStore.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import lookupService from '@/services/lookupService'

export const useLookupStore = defineStore('lookup', () => {
  // --- قوائم القراءة التشغيلية المعزولة عن شاشات الإدارة ---
  const stores = ref([])
  const transferSourceStores = ref([])
  const transferDestinationStores = ref([])
  const items = ref([])
  const customers = ref([])
  const treasuries = ref([])
  const banks = ref([])
  const categories = ref([])
  const leafCostCenters = ref([])
  const flatCostCenters = ref([])
  const salesRepresentatives = ref([])

  const leafCostCentersLoaded = ref(false)
  const flatCostCentersLoaded = ref(false)

  const storesLoading = ref(false)
  const transferSourceStoresLoading = ref(false)
  const transferDestinationStoresLoading = ref(false)
  const itemsLoading = ref(false)
  const customersLoading = ref(false)
  const treasuriesLoading = ref(false)
  const banksLoading = ref(false)
  const categoriesLoading = ref(false)
  const costCentersLoading = ref(false)
  const salesRepresentativesLoading = ref(false)

  const hasActiveLeafCenters = computed(() => leafCostCenters.value.length > 0)

  function cleanFilters(filters = {}) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== undefined && filters[key] !== '') {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  function ensureCustomerDisplayLabel(customer) {
    if (customer && !customer.display_label) {
      customer.display_label = customer.phone
        ? `${customer.name} - ${customer.phone}`
        : customer.name
    }
    return customer
  }

  function ensureRepDisplayLabel(rep) {
    if (rep && !rep.display_label) {
      rep.display_label = rep.code ? `${rep.code} - ${rep.name}` : rep.name
    }
    return rep
  }

  async function fetchStores(filters = {}) {
    storesLoading.value = true
    try {
      const response = await lookupService.getStores(cleanFilters(filters))
      stores.value = Array.isArray(response.data?.data) ? response.data.data : []
      return stores.value
    } catch (err) {
      console.error('Failed to fetch lookup stores:', err)
      stores.value = []
      return []
    } finally {
      storesLoading.value = false
    }
  }

  async function fetchTransferSourceStores(filters = {}) {
    transferSourceStoresLoading.value = true
    try {
      const response = await lookupService.getStores(
        cleanFilters({ ...filters, for_transfer_source: 1 }),
      )
      transferSourceStores.value = Array.isArray(response.data?.data) ? response.data.data : []
      return transferSourceStores.value
    } catch (err) {
      console.error('Failed to fetch transfer source stores:', err)
      transferSourceStores.value = []
      return []
    } finally {
      transferSourceStoresLoading.value = false
    }
  }

  async function fetchTransferDestinationStores(filters = {}) {
    transferDestinationStoresLoading.value = true
    try {
      const response = await lookupService.getStores(
        cleanFilters({ ...filters, for_transfer_destination: 1 }),
      )
      transferDestinationStores.value = Array.isArray(response.data?.data) ? response.data.data : []
      return transferDestinationStores.value
    } catch (err) {
      console.error('Failed to fetch transfer destination stores:', err)
      transferDestinationStores.value = []
      return []
    } finally {
      transferDestinationStoresLoading.value = false
    }
  }

  async function fetchItems(filters = {}) {
    itemsLoading.value = true
    try {
      const response = await lookupService.getItems(cleanFilters(filters))
      items.value = Array.isArray(response.data?.data) ? response.data.data : []
      return items.value
    } catch (err) {
      console.error('Failed to fetch lookup items:', err)
      items.value = []
      return []
    } finally {
      itemsLoading.value = false
    }
  }

  async function refreshItemsStock(payload) {
    itemsLoading.value = true
    try {
      const response = await lookupService.refreshItemsStock(payload)
      return response.data?.data || {}
    } catch (err) {
      console.error('Failed to refresh lookup items stock:', err)
      throw err
    } finally {
      itemsLoading.value = false
    }
  }

  async function fetchCustomers(filters = {}) {
    customersLoading.value = true
    try {
      const response = await lookupService.getCustomers(cleanFilters(filters))
      const rows = Array.isArray(response.data?.data) ? response.data.data : []
      customers.value = rows.map(ensureCustomerDisplayLabel)
      return customers.value
    } catch (err) {
      console.error('Failed to fetch lookup customers:', err)
      customers.value = []
      return []
    } finally {
      customersLoading.value = false
    }
  }

  function upsertCustomer(rawCustomer) {
    if (!rawCustomer || !rawCustomer.id) return
    const customer = ensureCustomerDisplayLabel({
      id: rawCustomer.id,
      name: rawCustomer.name,
      phone: rawCustomer.phone,
      display_label: rawCustomer.display_label,
      price_list_id: rawCustomer.price_list_id ?? null,
      price_list: rawCustomer.price_list ?? null,
      sales_representative_id: rawCustomer.sales_representative_id ?? null,
      sales_representative: rawCustomer.sales_representative ?? null,
    })
    const existingIdx = customers.value.findIndex((c) => Number(c.id) === Number(customer.id))
    if (existingIdx !== -1) {
      customers.value[existingIdx] = customer
    } else {
      customers.value.unshift(customer)
    }
  }

  async function findCustomerByPhone(phone) {
    if (!phone || !phone.trim()) return null
    const cleanPhone = phone.trim()

    const localMatch = customers.value.find((c) => c.phone && c.phone.trim() === cleanPhone)
    if (localMatch) return localMatch

    try {
      const response = await lookupService.getCustomers({ search: cleanPhone })
      const results = Array.isArray(response.data?.data) ? response.data.data : []
      const serverMatch = results.find((c) => c.phone && c.phone.trim() === cleanPhone)

      if (serverMatch) {
        const normalized = ensureCustomerDisplayLabel(serverMatch)
        if (!customers.value.some((c) => Number(c.id) === Number(normalized.id))) {
          customers.value.unshift(normalized)
        }
        return normalized
      }

      return null
    } catch (err) {
      console.error('Failed to find lookup customer by phone:', err)
      return null
    }
  }

  async function fetchTreasuries(filters = {}) {
    treasuriesLoading.value = true
    try {
      const response = await lookupService.getTreasuries(cleanFilters(filters))
      treasuries.value = Array.isArray(response.data?.data) ? response.data.data : []
      return treasuries.value
    } catch (err) {
      console.error('Failed to fetch lookup treasuries:', err)
      treasuries.value = []
      return []
    } finally {
      treasuriesLoading.value = false
    }
  }

  async function fetchBanks(filters = {}) {
    banksLoading.value = true
    try {
      const response = await lookupService.getBanks(cleanFilters(filters))
      banks.value = Array.isArray(response.data?.data) ? response.data.data : []
      return banks.value
    } catch (err) {
      console.error('Failed to fetch lookup banks:', err)
      banks.value = []
      return []
    } finally {
      banksLoading.value = false
    }
  }

  async function fetchCategories(filters = {}) {
    categoriesLoading.value = true
    try {
      const response = await lookupService.getCategories(cleanFilters(filters))
      categories.value = Array.isArray(response.data?.data) ? response.data.data : []
      return categories.value
    } catch (err) {
      console.error('Failed to fetch lookup categories:', err)
      categories.value = []
      return []
    } finally {
      categoriesLoading.value = false
    }
  }

  async function fetchLeafCostCenters(force = false) {
    if (leafCostCentersLoaded.value && !force) {
      return leafCostCenters.value
    }
    costCentersLoading.value = true
    try {
      const response = await lookupService.getCostCenters({ active_only: 1, leaf_only: 1 })
      leafCostCenters.value = Array.isArray(response.data?.data) ? response.data.data : []
      leafCostCentersLoaded.value = true
      return leafCostCenters.value
    } catch (err) {
      console.error('Failed to fetch lookup leaf cost centers:', err)
      leafCostCenters.value = []
      return []
    } finally {
      costCentersLoading.value = false
    }
  }

  async function fetchFlatCostCenters(force = false) {
    if (flatCostCentersLoaded.value && !force) {
      return flatCostCenters.value
    }
    costCentersLoading.value = true
    try {
      const response = await lookupService.getCostCenters()
      flatCostCenters.value = Array.isArray(response.data?.data) ? response.data.data : []
      flatCostCentersLoaded.value = true
      return flatCostCenters.value
    } catch (err) {
      console.error('Failed to fetch lookup flat cost centers:', err)
      flatCostCenters.value = []
      return []
    } finally {
      costCentersLoading.value = false
    }
  }

  async function fetchSalesRepresentatives(filters = {}) {
    salesRepresentativesLoading.value = true
    try {
      const response = await lookupService.getSalesRepresentatives(cleanFilters(filters))
      const rows = Array.isArray(response.data?.data) ? response.data.data : []
      salesRepresentatives.value = rows.map(ensureRepDisplayLabel)
      return salesRepresentatives.value
    } catch (err) {
      console.error('Failed to fetch lookup sales representatives:', err)
      salesRepresentatives.value = []
      return []
    } finally {
      salesRepresentativesLoading.value = false
    }
  }

  return {
    stores,
    transferSourceStores,
    transferDestinationStores,
    items,
    customers,
    treasuries,
    banks,
    categories,
    leafCostCenters,
    flatCostCenters,
    salesRepresentatives,
    leafCostCentersLoaded,
    flatCostCentersLoaded,
    hasActiveLeafCenters,
    storesLoading,
    transferSourceStoresLoading,
    transferDestinationStoresLoading,
    itemsLoading,
    customersLoading,
    treasuriesLoading,
    banksLoading,
    categoriesLoading,
    costCentersLoading,
    salesRepresentativesLoading,
    fetchStores,
    fetchTransferSourceStores,
    fetchTransferDestinationStores,
    fetchItems,
    refreshItemsStock,
    fetchCustomers,
    upsertCustomer,
    findCustomerByPhone,
    fetchTreasuries,
    fetchBanks,
    fetchCategories,
    fetchLeafCostCenters,
    fetchFlatCostCenters,
    fetchSalesRepresentatives,
  }
})
