// src/composables/useOpeningStockFormLogic.js
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useOpeningStockStore } from '@/stores/openingStockStore'
import { useStoreStore } from '@/stores/storeStore'
import { useItemStore } from '@/stores/itemStore'
import { useSettingStore } from '@/stores/settingStore'
import { useAuthStore } from '@/stores/authStore'
import { useDynamicDetails } from '@/composables/useDynamicDetails'
import { useToast } from 'vue-toastification'

function getLocalTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function roundQty(value, decimals = 4) {
  const num = Number(value)
  return Number.isFinite(num) ? parseFloat(num.toFixed(decimals)) : 0
}

function normalizeBatchNumber(value) {
  if (value === null || value === undefined) return ''
  return String(value).trim().toUpperCase()
}

function buildValidatedIsoDate(year, month, day = null) {
  const y = Number(year)
  const m = Number(month)

  if (!Number.isInteger(y) || y < 2000 || y > 2199) {
    return { valid: false, isoDate: '' }
  }
  if (!Number.isInteger(m) || m < 1 || m > 12) {
    return { valid: false, isoDate: '' }
  }

  const maxDay = new Date(y, m, 0).getDate()
  const d = day === null ? maxDay : Number(day)

  if (!Number.isInteger(d) || d < 1 || d > maxDay) {
    return { valid: false, isoDate: '' }
  }

  return {
    valid: true,
    isoDate: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
  }
}

function parseSmartExpiryInput(rawValue) {
  const text = String(rawValue ?? '').trim()
  if (!text) {
    return { valid: true, isoDate: '' }
  }

  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (isoMatch) {
    return buildValidatedIsoDate(isoMatch[1], isoMatch[2], isoMatch[3])
  }

  const dmyMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (dmyMatch) {
    return buildValidatedIsoDate(dmyMatch[3], dmyMatch[2], dmyMatch[1])
  }

  const myMatch = text.match(/^(\d{1,2})[-/](\d{2}|\d{4})$/)
  if (myMatch) {
    const year = myMatch[2].length === 2 ? 2000 + Number(myMatch[2]) : Number(myMatch[2])
    return buildValidatedIsoDate(year, myMatch[1], null)
  }

  const compactShortMatch = text.match(/^(\d{2})(\d{2})$/)
  if (compactShortMatch) {
    return buildValidatedIsoDate(2000 + Number(compactShortMatch[2]), compactShortMatch[1], null)
  }

  const compactLongMatch = text.match(/^(\d{2})(\d{4})$/)
  if (compactLongMatch) {
    return buildValidatedIsoDate(Number(compactLongMatch[2]), compactLongMatch[1], null)
  }

  return { valid: false, isoDate: '' }
}

export function useOpeningStockFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const toast = useToast()

  const openingStockStore = useOpeningStockStore()
  const storeStore = useStoreStore()
  const itemStore = useItemStore()
  const settingStore = useSettingStore()
  const authStore = useAuthStore()

  const isEdit = computed(() => !!route.params.id)
  const isHydrating = ref(false)

  const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
  const expiryWarningDays = computed(() => settingStore.expiryWarningDays)

  const form = ref({
    store_id: '',
    opening_date: getLocalTodayDate(),
    notes: '',
  })

  const items = ref([])

  const getExpiryStatus = (dateValue) => {
    if (!dateValue) return null
    const parsed = parseSmartExpiryInput(dateValue)
    if (!parsed.valid || !parsed.isoDate) return 'invalid'

    const todayStr = getLocalTodayDate()
    if (parsed.isoDate < todayStr) {
      return 'expired'
    }

    const [y, m, d] = parsed.isoDate.split('-').map(Number)
    const [ty, tm, td] = todayStr.split('-').map(Number)
    const targetUtc = Date.UTC(y, m - 1, d)
    const todayUtc = Date.UTC(ty, tm - 1, td)
    const diffDays = Math.floor((targetUtc - todayUtc) / 86400000)

    if (diffDays <= expiryWarningDays.value) {
      return 'expiring_soon'
    }

    return 'valid'
  }

  const resolveItemUsesBatchTracking = (item) => {
    if (!isBatchesEnabled.value || !item) return false
    if (typeof item.uses_batch_tracking === 'boolean') {
      return item.uses_batch_tracking
    }
    if (item.item_type === 'service' || item.is_composite) {
      return false
    }
    if (item.track_batches === false || item.track_batches === 0) {
      return false
    }
    return true
  }

  const getRowUsesBatchTracking = (row) => {
    if (!isBatchesEnabled.value || !row || !row.item_id) return false
    if (typeof row.uses_batch_tracking === 'boolean') {
      return row.uses_batch_tracking
    }
    const matchedItem = itemStore.items.find((i) => Number(i.id) === Number(row.item_id))
    return matchedItem ? resolveItemUsesBatchTracking(matchedItem) : false
  }

  const computeRowSubtotal = (row) => {
    const qty = parseFloat(row?.quantity) || 0
    const cost = parseFloat(row?.unit_cost) || 0
    return roundQty(qty * cost, 2)
  }

  const recalculateRowSubtotal = (row) => {
    if (!row) return
    row.subtotal = computeRowSubtotal(row)
  }

  const getRowBatchSignature = (row) => {
    if (!getRowUsesBatchTracking(row)) return null
    const itemId = Number(row.item_id)
    if (!itemId) return null

    const normalizedBatch = normalizeBatchNumber(row.batch_number)
    const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
    if (!normalizedBatch || !parsedExpiry.valid || !parsedExpiry.isoDate) {
      return null
    }

    return `${itemId}|${normalizedBatch}|${parsedExpiry.isoDate}`
  }

  const duplicateBatchRowIndexes = computed(() => {
    const duplicates = new Set()
    if (!isBatchesEnabled.value) return duplicates

    const firstIndexBySignature = new Map()
    items.value.forEach((row, index) => {
      const sig = getRowBatchSignature(row)
      if (!sig) return

      if (firstIndexBySignature.has(sig)) {
        duplicates.add(firstIndexBySignature.get(sig))
        duplicates.add(index)
      } else {
        firstIndexBySignature.set(sig, index)
      }
    })

    return duplicates
  })

  const duplicateNonBatchUnitIndexes = computed(() => {
    const duplicates = new Set()
    const firstByUnit = new Map()

    items.value.forEach((row, index) => {
      if (!row?.item_id || !row?.item_unit_id) return
      if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) return

      const key = String(row.item_unit_id)
      if (firstByUnit.has(key)) {
        duplicates.add(firstByUnit.get(key))
        duplicates.add(index)
      } else {
        firstByUnit.set(key, index)
      }
    })

    return duplicates
  })

  const isRowBatchDuplicate = (index) => duplicateBatchRowIndexes.value.has(index)
  const isRowUnitDuplicate = (index) => duplicateNonBatchUnitIndexes.value.has(index)

  const detailSchema = [
    {
      key: 'item_id_display',
      label: 'رقم الصنف',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => (item.id ? `PRD-${item.id}` : ''),
    },
    {
      key: 'item_name',
      label: 'اسم الصنف',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => item.name || '',
    },
    {
      key: 'item_id',
      extractFromItem: (item) => item.id,
    },
    {
      key: 'uses_batch_tracking',
      defaultValue: false,
      extractFromItem: (item) => resolveItemUsesBatchTracking(item),
    },
    {
      key: 'batch_number',
      defaultValue: '',
      extractFromItem: () => '',
    },
    {
      key: 'expiry_date',
      defaultValue: '',
      extractFromItem: () => '',
    },
    {
      key: 'available_units',
      defaultValue: [],
      extractFromItem: (item) => item.units || [],
    },
    {
      key: 'item_unit_id',
      label: 'الوحدة',
      type: 'text',
      extractFromItem: (item) => item.units?.[0]?.id || '',
    },
    {
      key: 'quantity',
      label: 'الكمية الافتتاحية',
      type: 'number',
      defaultValue: 1,
    },
    {
      key: 'unit_cost',
      label: 'تكلفة الوحدة',
      type: 'number',
      defaultValue: 0,
      extractFromItem: (item) => parseFloat(item.units?.[0]?.cost) || 0,
    },
    {
      key: 'subtotal',
      label: 'الإجمالي',
      type: 'calculated',
      readonly: true,
      formula: (row) => computeRowSubtotal(row),
    },
  ]

  const { createEmptyRow, removeRow } = useDynamicDetails(items, detailSchema, {
    uniqueKeys: [],
    mergeQtyKey: null,
  })

  const totalItemsCount = computed(() => items.value.filter((r) => r.item_id).length)

  const totalQuantity = computed(() => {
    return roundQty(
      items.value.reduce((sum, row) => {
        if (!row.item_id) return sum
        return sum + (parseFloat(row.quantity) || 0)
      }, 0),
      4,
    )
  })

  const totalValue = computed(() => {
    return roundQty(
      items.value.reduce((sum, row) => {
        if (!row.item_id) return sum
        return sum + computeRowSubtotal(row)
      }, 0),
      2,
    )
  })

  watch(
    () => form.value.store_id,
    async (newStoreId) => {
      if (isHydrating.value) return
      if (!newStoreId) {
        itemStore.items = []
        return
      }

      await itemStore.fetchItems(1, {
        is_active: 1,
        store_id: newStoreId,
        all: true,
        item_type: 'product',
      })
    },
  )

  const triggerAddNewEmptyLine = () => {
    items.value.push(createEmptyRow())
  }

  const syncUnitCostAndFields = (row) => {
    const matchedUnit = row.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    if (matchedUnit) {
      row.unit_cost = parseFloat(matchedUnit.cost) || 0
    }
    recalculateRowSubtotal(row)
  }

  const duplicateRowForNewBatch = (index) => {
    if (!isBatchesEnabled.value) return -1
    const source = items.value[index]
    if (!source || !source.item_id || !getRowUsesBatchTracking(source)) return -1

    const clonedRow = {
      ...createEmptyRow(),
      item_id_display: source.item_id_display,
      item_name: source.item_name,
      item_id: source.item_id,
      item_unit_id: source.item_unit_id,
      available_units: Array.isArray(source.available_units) ? source.available_units : [],
      uses_batch_tracking: true,
      batch_number: '',
      expiry_date: '',
      quantity: 1,
      unit_cost: parseFloat(source.unit_cost) || 0,
      subtotal: computeRowSubtotal({ quantity: 1, unit_cost: parseFloat(source.unit_cost) || 0 }),
      _batchTouched: false,
      _expiryTouched: false,
      _flashing: false,
      _popping: false,
    }

    const insertIndex = index + 1
    items.value.splice(insertIndex, 0, clonedRow)
    return insertIndex
  }

  const getValidationError = (path) => {
    return openingStockStore.validationErrors?.[path]?.[0] || null
  }

  onMounted(async () => {
    openingStockStore.error = null
    openingStockStore.validationErrors = null

    await settingStore.fetchRuntimeSettings()

    if (isEdit.value) {
      isHydrating.value = true
      await openingStockStore.fetchOpeningStock(route.params.id)
      if (openingStockStore.currentOpeningStock) {
        const cur = openingStockStore.currentOpeningStock

        form.value = {
          store_id: authStore.isStoreLocked ? authStore.userStoreId : cur.store_id,
          opening_date: cur.opening_date ? String(cur.opening_date).substring(0, 10) : getLocalTodayDate(),
          notes: cur.notes || '',
        }

        items.value = (cur.items || []).map((it) => {
          const usesBatch = Boolean(
            isBatchesEnabled.value &&
              (it.uses_batch_tracking ?? Boolean(it.item_batch_id || it.batch_number)),
          )

          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            uses_batch_tracking: usesBatch,
            batch_number: usesBatch ? normalizeBatchNumber(it.batch_number) : '',
            expiry_date: usesBatch && it.expiry_date ? String(it.expiry_date).substring(0, 10) : '',
            available_units: it.available_units || [],
            quantity: parseFloat(it.quantity) || 0,
            unit_cost: parseFloat(it.unit_cost) || 0,
            subtotal: parseFloat(it.subtotal) || 0,
            _batchTouched: false,
            _expiryTouched: false,
            _flashing: false,
            _popping: false,
          }
        })

        if (cur.store_id) {
          await itemStore.fetchItems(1, {
            is_active: 1,
            store_id: cur.store_id,
            all: true,
            item_type: 'product',
          })

          const itemsById = new Map((itemStore.items || []).map((i) => [Number(i.id), i]))
          items.value.forEach((row) => {
            const matchedItem = itemsById.get(Number(row.item_id))
            if (matchedItem) {
              row.uses_batch_tracking = resolveItemUsesBatchTracking(matchedItem)
              if (!row.available_units || row.available_units.length === 0) {
                row.available_units = matchedItem.units || []
              }
            }
            recalculateRowSubtotal(row)
          })
        }
      }
      isHydrating.value = false
    } else if (authStore.isStoreLocked) {
      form.value.store_id = authStore.userStoreId
    }

    if (items.value.length === 0) {
      triggerAddNewEmptyLine()
    }
  })

  const validateBeforeSubmit = () => {
    if (!form.value.store_id) {
      toast.warning('يرجى تحديد المستودع المستهدف لبضاعة أول المدة.')
      return false
    }

    if (!form.value.opening_date) {
      toast.warning('يرجى تحديد تاريخ الرصيد الافتتاحي.')
      return false
    }

    const filledIndices = []
    items.value.forEach((row, idx) => {
      if (row.item_id) filledIndices.push(idx)
    })

    if (filledIndices.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل قبل حفظ مستند بضاعة أول المدة.')
      return false
    }

    for (let i = 0; i < filledIndices.length; i++) {
      const idx = filledIndices[i]
      const row = items.value[idx]
      const label = row.item_name || `السطر رقم (${idx + 1})`

      if (!row.item_unit_id) {
        toast.error(`الصنف [${label}]: يرجى اختيار وحدة القياس.`)
        return false
      }

      const qty = parseFloat(row.quantity)
      if (!Number.isFinite(qty) || qty <= 0) {
        toast.error(`الصنف [${label}]: يجب أن تكون الكمية الافتتاحية أكبر من الصفر.`)
        return false
      }

      const cost = parseFloat(row.unit_cost)
      if (!Number.isFinite(cost) || cost < 0) {
        toast.error(`الصنف [${label}]: تكلفة الوحدة لا يمكن أن تكون سالبة.`)
        return false
      }

      if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
        row.batch_number = normalizeBatchNumber(row.batch_number)
        const parsedExpiry = parseSmartExpiryInput(row.expiry_date)

        if (!row.batch_number) {
          toast.error(`الصنف [${label}]: رقم التشغيلة (Batch Number) إلزامي.`)
          return false
        }

        if (!parsedExpiry.valid || !parsedExpiry.isoDate) {
          toast.error(
            `الصنف [${label}]: يرجى إدخال تاريخ صلاحية صحيح (مثل 08/28 أو 2028-08-31).`,
          )
          return false
        }

        row.expiry_date = parsedExpiry.isoDate

        if (isRowBatchDuplicate(idx)) {
          toast.error(
            `الصنف [${label}]: تم تكرار نفس التشغيلة وتاريخ الصلاحية في أكثر من سطر؛ يرجى دمجها في سطر واحد.`,
          )
          return false
        }
      } else if (isRowUnitDuplicate(idx)) {
        toast.error(`الصنف [${label}]: تم تكرار نفس الوحدة في أكثر من سطر؛ يرجى دمج الكمية.`)
        return false
      }
    }

    if (totalValue.value <= 0) {
      toast.warning('يجب أن تكون القيمة الإجمالية لبضاعة أول المدة أكبر من صفر لتوليد القيد المالي.')
      return false
    }

    return true
  }

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) {
      return
    }

    const payloadItems = items.value
      .filter((row) => row.item_id && row.item_unit_id)
      .map((row) => {
        const linePayload = {
          item_id: Number(row.item_id),
          item_unit_id: Number(row.item_unit_id),
          quantity: parseFloat(row.quantity) || 0,
          unit_cost: parseFloat(row.unit_cost) || 0,
        }

        if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
          linePayload.batch_number = normalizeBatchNumber(row.batch_number) || null
          linePayload.expiry_date = parsedExpiry.isoDate || null
        }

        return linePayload
      })

    const finalPayload = {
      store_id: authStore.isStoreLocked ? authStore.userStoreId : Number(form.value.store_id),
      opening_date: form.value.opening_date,
      notes: form.value.notes || null,
      items: payloadItems,
    }

    try {
      if (isEdit.value) {
        await openingStockStore.updateOpeningStock(route.params.id, finalPayload)
        toast.success('تم تحديث مستند بضاعة أول المدة وإعادة احتساب الأثر المخزني والمالي بنجاح.')
      } else {
        await openingStockStore.createOpeningStock(finalPayload)
        toast.success('تم حفظ مستند بضاعة أول المدة وحقن الكميات وتوليد القيد التأسيسي بنجاح.')
      }
      router.push('/app/opening-stocks')
    } catch {
      toast.error(openingStockStore.error || 'تعذر حفظ مستند بضاعة أول المدة، يرجى مراجعة البيانات.')
    }
  }

  const handleCancel = () => {
    router.push('/app/opening-stocks')
  }

  return {
    isEdit,
    isBatchesEnabled,
    expiryWarningDays,
    form,
    items,
    totalItemsCount,
    totalQuantity,
    totalValue,
    getValidationError,
    normalizeBatchNumber,
    parseSmartExpiryInput,
    getExpiryStatus,
    resolveItemUsesBatchTracking,
    getRowUsesBatchTracking,
    computeRowSubtotal,
    recalculateRowSubtotal,
    isRowBatchDuplicate,
    isRowUnitDuplicate,
    duplicateRowForNewBatch,
    triggerAddNewEmptyLine,
    syncUnitCostAndFields,
    createEmptyRow,
    removeRow,
    handleSubmit,
    handleCancel,
    openingStockStore,
    storeStore,
    itemStore,
  }
}
