<!--src/views/sales/components/SaleItemsTable.vue-->
<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useLookupStore } from '@/stores/lookupStore'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from 'vue-toastification'
import {
  getAllowedUnitsForStore,
  getDefaultUnitForStore,
  findBarcodeUnitConversionNotice,
  getDisplayStockInfo,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

const props = defineProps({
  items: { type: Array, required: true },
  form: { type: Object, required: true },
  visibleTableSchema: { type: Array, default: () => [] },
  getValidationError: { type: Function, required: true },
  formatNumber: { type: Function, required: true },
  unformatNumber: { type: Function, required: true },
  removeRow: { type: Function, required: true },
  triggerAddNewEmptyLine: { type: Function, required: true },
  handleGlobalItemSelect: { type: Function, default: () => {} },
  isFormLoaded: { type: Boolean, default: false },
  isHydrating: { type: Boolean, default: false },
  isBatchesEnabled: { type: Boolean, default: false },
  expiryWarningDays: { type: Number, default: 90 },
  blockExpiredSale: { type: Boolean, default: true },
  normalizeBatchNumber: {
    type: Function,
    default: (v) =>
      String(v ?? '')
        .trim()
        .toUpperCase(),
  },
  parseSmartExpiryInput: {
    type: Function,
    default: (v) => ({ valid: true, isoDate: String(v ?? '').trim() }),
  },
  getExpiryStatus: { type: Function, default: () => null },
  resolveItemUsesBatchTracking: { type: Function, default: () => false },
  getRowUsesBatchTracking: { type: Function, default: () => false },
  getRowUnitFactor: { type: Function, default: () => 1 },
  getRowBatchSimulation: { type: Function, default: () => null },
  getRowSelectableBatches: { type: Function, default: () => [] },
  getRowEffectiveStock: { type: Function, default: () => 0 },
  isRowBatchShortage: { type: Function, default: () => false },
  isRowReturnBatchInvalid: { type: Function, default: () => false },
  isRowReturnQtyExceedingParentBatch: { type: Function, default: () => false },
  hydrateRowBatchesFromStore: { type: Function, default: () => {} },
  handleBatchSelectionChange: { type: Function, default: () => {} },
  duplicateRowForNewBatch: { type: Function, default: () => -1 },
})

const lookupStore = useLookupStore()
const authStore = useAuthStore()
const toast = useToast()

const isWholesaleStore = computed(() => {
  const matched = resolveStoreById(lookupStore.stores, props.form?.store_id)
  if (matched) return Boolean(matched.wholesale_only)
  if (authStore.isStoreLocked) return Boolean(authStore.userStore?.wholesale_only)
  return false
})

const prefersLargestUnit = computed(() =>
  storePrefersLargestUnit(
    resolveStoreById(lookupStore.stores, props.form?.store_id) ||
      (authStore.isStoreLocked ? authStore.userStore : null),
  ),
)

const getDefaultUnit = (product) =>
  getDefaultUnitForStore(product, isWholesaleStore.value, prefersLargestUnit.value)

// الرصيد بجانب وحدة أكبر من الأساسية يُعرض باسم وحدته حتى لا يُقرأ عدد الحبات على أنه كراتين
const formatDropdownStock = (product, field = 'current_stock') =>
  getDisplayStockInfo(product, isWholesaleStore.value, field).label

const tableWrapperRef = ref(null)

const isReturnMode = computed(() => props.form?.invoice_type === 'return')

// تفعيل إخفاء الأصناف الصفرية حصراً في فواتير البيع عند تفعيل ضبط المخزون للمستخدم الحالي
const shouldHideOutOfStock = computed(() => {
  return props.form?.invoice_type === 'sale' && Boolean(authStore.user?.stock_control)
})

// ----------------------------------------------------
// 1. تجهيز بيانات الأصناف للبحث والمسح
// ----------------------------------------------------
const searchableItems = computed(() => {
  if (!lookupStore.items) return []

  const filteredItems = shouldHideOutOfStock.value
    ? lookupStore.items.filter((item) => {
        if (item.is_composite) return true
        if (props.isBatchesEnabled && props.resolveItemUsesBatchTracking(item)) {
          const sellable = Number(item.sellable_stock ?? 0)
          return sellable > 0.0001
        }
        const availableStock = Number(item.current_stock ?? item.stock ?? 0)
        return availableStock > 0
      })
    : lookupStore.items

  return filteredItems.map((item) => {
    const directBarcodes = Array.isArray(item.barcodes)
      ? item.barcodes.map((b) => (typeof b === 'object' ? b.barcode : b))
      : []

    const unitBarcodes = Array.isArray(item.units)
      ? item.units.flatMap((u) =>
          Array.isArray(u.barcodes)
            ? u.barcodes.map((b) => (typeof b === 'object' ? b.barcode : b))
            : [],
        )
      : []

    const allBarcodes = [...new Set([...directBarcodes, ...unitBarcodes])].filter(Boolean)

    const usesBatch = props.isBatchesEnabled && props.resolveItemUsesBatchTracking(item)
    const batchesList = usesBatch && Array.isArray(item.batches) ? item.batches : []
    const nearestBatch = batchesList[0] || null
    const sellableStock = usesBatch
      ? Number(item.sellable_stock ?? 0)
      : Number(item.current_stock ?? item.stock ?? 0)
    const expiredStock = usesBatch ? Number(item.expired_stock ?? 0) : 0
    const displayStock = getDisplayStockInfo(
      item,
      isWholesaleStore.value,
      usesBatch ? 'sellable_stock' : 'current_stock',
    )
    const defaultUnit = getDefaultUnit(item)

    return {
      ...item,
      id_display: `PRD-${item.id}`,
      name: item.name || '',
      price_display: defaultUnit ? `${parseFloat(defaultUnit.price).toFixed(2)}` : '0.00',
      stock_display: isWholesaleStore.value ? displayStock.label : `${sellableStock}`,
      all_barcodes: allBarcodes,
      _uses_batch: usesBatch,
      _sellable_stock: sellableStock,
      _expired_stock: expiredStock,
      _batches_count: batchesList.length,
      _nearest_expiry: nearestBatch?.expiry_date
        ? String(nearestBatch.expiry_date).substring(0, 10)
        : null,
    }
  })
})

const formatSmartNumber = (value) => {
  if (value === null || value === undefined || value === '') return '0'
  const num = Number(value)
  if (isNaN(num)) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(num)
}

// مزامنة المخزون والأصناف والتشغيلات المتاحة عند تغير المستودع أو نوع الفاتورة (بيع / مردود)
watch(
  () => [props.form.store_id, props.form.invoice_type],
  async ([newStoreId, newInvoiceType], [oldStoreId] = []) => {
    if (props.isHydrating) return

    if (!newStoreId) {
      lookupStore.items = []
      return
    }

    await lookupStore.fetchItems({
      is_active: 1,
      store_id: newStoreId,
      all: true,
      for_sale: newInvoiceType === 'sale' ? 1 : 0,
    })

    const storeChanged = oldStoreId !== undefined && String(newStoreId) !== String(oldStoreId)
    const itemsById = new Map((lookupStore.items || []).map((i) => [Number(i.id), i]))

    // تحديث تشغيلات وأرصدة الأصناف الخاضعة للباتش مباشرة من استجابة المستودع المحدثة
    if (props.isBatchesEnabled) {
      props.items.forEach((row) => {
        if (!row.item_id) return
        const matchedItem = itemsById.get(Number(row.item_id))
        if (matchedItem) {
          props.hydrateRowBatchesFromStore(row, matchedItem, storeChanged && props.isFormLoaded)
          if (storeChanged) {
            const allowedUnits = getAllowedUnitsForStore(matchedItem, isWholesaleStore.value)
            row.available_units = allowedUnits
            if (isWholesaleStore.value && allowedUnits.length > 0 && !allowedUnits.some((u) => Number(u.id) === Number(row.item_unit_id))) {
              row.item_unit_id = allowedUnits[0].id
              syncUnitSalePrice(row)
            }
          }
        } else if (storeChanged && props.getRowUsesBatchTracking(row)) {
          row.available_batches = []
          row.sellable_stock = 0
          row.base_stock = 0
          if (newInvoiceType === 'sale' || !row.parent_has_batch_allocations) {
            row.item_batch_id = null
            row.batch_number = ''
            row.expiry_date = ''
          }
        }
      })
    }

    // للعملاء القدامى والأصناف غير الخاضعة للتشغيلات: الإبقاء التام على مسار تحديث الرصيد المعتاد
    if (storeChanged) {
      const nonBatchItemIds = props.items
        .filter(
          (row) => row.item_id && (!props.isBatchesEnabled || !props.getRowUsesBatchTracking(row)),
        )
        .map((row) => row.item_id)

      if (nonBatchItemIds.length > 0) {
        try {
          const stockMap = await lookupStore.refreshItemsStock({
            store_id: newStoreId,
            item_ids: nonBatchItemIds,
          })

          props.items.forEach((row) => {
            if (!row.item_id) return
            if (props.isBatchesEnabled && props.getRowUsesBatchTracking(row)) return
            if (stockMap[row.item_id] !== undefined) {
              row.base_stock = parseFloat(stockMap[row.item_id]) || 0
            } else {
              row.base_stock = 0
            }
            const matchedItem = itemsById.get(Number(row.item_id))
            if (matchedItem) {
              const allowedUnits = getAllowedUnitsForStore(matchedItem, isWholesaleStore.value)
              row.available_units = allowedUnits
              if (isWholesaleStore.value && allowedUnits.length > 0 && !allowedUnits.some((u) => Number(u.id) === Number(row.item_unit_id))) {
                row.item_unit_id = allowedUnits[0].id
                syncUnitSalePrice(row)
              }
            }
          })
        } catch (err) {
          console.error('فشل في مزامنة الأسطر الحالية مع جرد المستودع الجديد:', err)
        }
      }
    }
  },
  { immediate: true },
)

// مزامنة أسعار العملاء
watch(
  () => props.form.customer_id,
  () => {
    if (!props.isFormLoaded || props.isHydrating) return

    props.items?.forEach((row) => {
      if (row.item_id && row.item_unit_id) {
        syncUnitSalePrice(row)
      }
    })
  },
)

const updateRowTotal = (row) => {
  const q = parseFloat(row.quantity) || 0
  const p = parseFloat(row.unit_price) || 0
  row.grand_total = parseFloat((q * p).toFixed(4))
}

const getCustomerPriceForUnit = (productOrUnits, unitId) => {
  const units = Array.isArray(productOrUnits) ? productOrUnits : productOrUnits?.units || []
  const matchedUnit = units.find((u) => u.id === unitId)
  if (!matchedUnit) return 0

  const currentCustomer = lookupStore.customers?.find((c) => c.id === props.form.customer_id)
  const priceListId = currentCustomer ? currentCustomer.price_list_id : null

  const matchedPriceEntry =
    priceListId && matchedUnit.prices
      ? matchedUnit.prices.find((p) => p.price_list_id === priceListId)
      : null

  if (
    matchedPriceEntry &&
    matchedPriceEntry.price !== null &&
    matchedPriceEntry.price !== undefined
  ) {
    return Number(matchedPriceEntry.price) || 0
  }

  return Number(matchedUnit.price) || 0
}

const syncUnitSalePrice = (row) => {
  if (row.is_price_overridden) {
    updateRowTotal(row)
    return
  }

  if (row.available_units && row.item_unit_id) {
    row.unit_price = getCustomerPriceForUnit(row.available_units, row.item_unit_id)
  }
  updateRowTotal(row)
}

const getUnitCost = (row) => {
  if (!row.available_units || !row.item_unit_id) return 0
  const matchedUnit = row.available_units.find((u) => Number(u.id) === Number(row.item_unit_id))
  return matchedUnit ? Number(matchedUnit.cost) || 0 : 0
}

const getMinAllowedPrice = (row) => {
  if (!row.available_units || !row.item_unit_id) return 0
  const matchedUnit = row.available_units.find((u) => Number(u.id) === Number(row.item_unit_id))
  return matchedUnit && matchedUnit.min_allowed_price !== undefined
    ? Number(matchedUnit.min_allowed_price) || 0
    : 0
}

const getPriceProtectionState = (row) => {
  if (props.form?.invoice_type === 'return') return 'ok'
  const currentPrice = Number(row.unit_price) || 0
  const unitCost = getUnitCost(row)
  if (unitCost > 0 && currentPrice + 0.009 < unitCost) {
    return 'below_cost'
  }
  const minPrice = getMinAllowedPrice(row)
  if (minPrice > 0 && currentPrice + 0.009 < minPrice) {
    return row.is_price_overridden ? 'manual_below_min' : 'auto_below_min'
  }
  return 'ok'
}

const getRowAvailableStock = (row, index) => {
  if (props.isBatchesEnabled && props.getRowUsesBatchTracking(row)) {
    return props.getRowEffectiveStock(row, index)
  }

  if (row.base_stock === null || row.base_stock === undefined) return 0
  const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
  const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) || 1 : 1
  return parseFloat((row.base_stock / factor).toFixed(2))
}

// ----------------------------------------------------
// 1.5. دوال عرض وتنسيق التشغيلات ومعاينة الصرف التلقائي (FEFO)
// ----------------------------------------------------
const isLegacyManualReturnRow = (row) => {
  return (
    props.isBatchesEnabled &&
    isReturnMode.value &&
    props.getRowUsesBatchTracking(row) &&
    !row.parent_has_batch_allocations &&
    !row.item_batch_id
  )
}

const getBatchQtyInRowUnit = (batch, row) => {
  const baseQty = isReturnMode.value
    ? row.parent_has_batch_allocations
      ? parseFloat(batch?.sold_base_quantity) || 0
      : parseFloat(batch?.current_quantity) || 0
    : parseFloat(batch?.effective_base_quantity ?? batch?.current_quantity) || 0

  const factor = props.getRowUnitFactor(row) || 1
  return parseFloat((baseQty / factor).toFixed(4))
}

const formatBatchOptionLabel = (batch, row) => {
  const expiryStr = batch?.expiry_date ? String(batch.expiry_date).substring(0, 10) : '-'
  const qtyInUnit = getBatchQtyInRowUnit(batch, row)
  const status = props.getExpiryStatus(batch?.expiry_date)
  const statusTag =
    status === 'expired' ? ' [منتهية]' : status === 'expiring_soon' ? ' [قريبة]' : ''

  const qtyPrefix = isReturnMode.value
    ? row.parent_has_batch_allocations
      ? 'مباع'
      : 'بالمخزن'
    : 'متاح'

  return `${batch.batch_number} | ${expiryStr} | ${qtyPrefix}: ${formatSmartNumber(qtyInUnit)}${statusTag}`
}

const getRowAutoFefoSummary = (row, index) => {
  if (!props.isBatchesEnabled || isReturnMode.value || !props.getRowUsesBatchTracking(row)) {
    return null
  }

  const sim = props.getRowBatchSimulation(index)
  if (!sim) return null

  if (sim.errorMessage) {
    return {
      text: sim.errorMessage,
      tooltip: sim.errorMessage,
      tone: 'danger',
    }
  }

  if (sim.mode === 'manual') {
    const alloc = sim.allocations[0] || sim.nextBatch
    if (!alloc) return null
    const expStatus = props.getExpiryStatus(alloc.expiry_date)
    return {
      text: `يدوي: ${alloc.batch_number}${alloc.expiry_date ? ` • ${alloc.expiry_date}` : ''}`,
      tooltip: `سيتم الصرف يدوياً من التشغيلة ${alloc.batch_number} (صلاحية: ${alloc.expiry_date || '-'})`,
      tone: expStatus === 'expired' ? 'danger' : expStatus === 'expiring_soon' ? 'warning' : 'info',
    }
  }

  if (sim.allocations.length === 1) {
    const a = sim.allocations[0]
    const expStatus = props.getExpiryStatus(a.expiry_date)
    return {
      text: `FEFO: ${a.batch_number}${a.expiry_date ? ` • ${a.expiry_date}` : ''}`,
      tooltip: `صرف تلقائي (الأقرب انتهاءً): ${a.batch_number} | الصلاحية: ${a.expiry_date || '-'} | الكمية: ${formatSmartNumber(a.unit_quantity)}`,
      tone: expStatus === 'expiring_soon' ? 'warning' : 'success',
    }
  }

  if (sim.allocations.length > 1) {
    const nearestDate = sim.allocations[0]?.expiry_date || '-'
    const details = sim.allocations
      .map(
        (a) =>
          `${a.batch_number} (${a.expiry_date || '-'}) ← ${formatSmartNumber(a.unit_quantity)}`,
      )
      .join('\n')
    const hasSoon = sim.allocations.some(
      (a) => props.getExpiryStatus(a.expiry_date) === 'expiring_soon',
    )

    return {
      text: `FEFO: ${sim.allocations.length} تشغيلات • الأقرب ${nearestDate}`,
      tooltip: `توزيع تلقائي متعدد التشغيلات:\n${details}`,
      tone: hasSoon ? 'warning' : 'info',
    }
  }

  if (sim.nextBatch) {
    return {
      text: `التالي: ${sim.nextBatch.batch_number}${sim.nextBatch.expiry_date ? ` • ${sim.nextBatch.expiry_date}` : ''}`,
      tooltip: `أقرب تشغيلة جاهزة للصرف: ${sim.nextBatch.batch_number} (${sim.nextBatch.expiry_date || '-'})`,
      tone: 'muted',
    }
  }

  return null
}

const onLegacyBatchNumberBlur = (row) => {
  row._batchTouched = true
  row.batch_number = props.normalizeBatchNumber(row.batch_number)
}

const commitLegacySmartExpiry = (row) => {
  row._expiryTouched = true
  const raw = String(row.expiry_date ?? '').trim()
  if (!raw) {
    row.expiry_date = ''
    return true
  }
  const parsed = props.parseSmartExpiryInput(raw)
  if (parsed.valid && parsed.isoDate) {
    row.expiry_date = parsed.isoDate
    return true
  }
  return false
}

const onLegacySmartExpiryBlur = (row) => {
  commitLegacySmartExpiry(row)
}

// ----------------------------------------------------
// 2. دوال وإجراءات البحث السطري والباركود السريع والتنقل
// ----------------------------------------------------
const cellRefs = ref({})
const dropdownItemRefs = ref([])
const activeTargetInput = ref(null)

const activePriceIndex = ref(null)
const activeQtyIndex = ref(null)
const activeMultiplier = ref(1)

const isDropdownManuallyNavigated = ref(false)

/**
 * ترتيب أعمدة التنقل الأفقي بالأسهم:
 * - عند تعطيل التشغيلات أو للأصناف المستثناة: نفس الترتيب الأصلي ['name', 'unit', 'qty', 'price'] حرفياً.
 * - عند تفعيل التشغيلات: يتيح الوصول للخلية بالأسهم مع الحفاظ على سرعة Enter المباشرة للكاشير.
 */
const getRowColumnsOrder = (row) => {
  if (!props.isBatchesEnabled || !row || !props.getRowUsesBatchTracking(row)) {
    return ['name', 'unit', 'qty', 'price']
  }

  if (isLegacyManualReturnRow(row)) {
    return ['name', 'unit', 'qty', 'batch_select', 'batch_number', 'expiry', 'price']
  }

  return ['name', 'unit', 'qty', 'batch_select', 'price']
}

const parseMultiplierQuery = (input) => {
  if (!input) return { multiplier: 1, cleanQuery: '' }
  const match = input.trim().match(/^(\d+(\.\d+)?)\s*[*xX×]\s*(.*)$/)
  if (match) {
    return {
      multiplier: parseFloat(match[1]) || 1,
      cleanQuery: match[3]?.trim() || '',
    }
  }
  return { multiplier: 1, cleanQuery: input.trim() }
}

const setCellRef = (el, rowIndex, colKey) => {
  if (!cellRefs.value[rowIndex]) {
    cellRefs.value[rowIndex] = {}
  }
  if (el) {
    cellRefs.value[rowIndex][colKey] = el
  }
}

const setDropdownItemRef = (el, index) => {
  if (el) {
    dropdownItemRefs.value[index] = el
  }
}

const focusModernCell = (rowIndex, colKey, shouldScroll = true) => {
  nextTick(() => {
    const target = cellRefs.value[rowIndex]?.[colKey]
    if (target) {
      target.focus()
      nextTick(() => {
        if (typeof target.select === 'function') {
          target.select()
        }
      })
      if (shouldScroll && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
      }
    }
  })
}

const handleFieldFocus = (event) => {
  const el = event.target
  if (el) {
    if (typeof el.select === 'function') {
      el.select()
    }
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
    }
  }
}

const onNameInputFocus = (index, event) => {
  handleFieldFocus(event)
  openSearchDropdown(index, event)
}

const getQtyDisplayValue = (row, index) => {
  if (activeQtyIndex.value === index) {
    return row.quantity === 0 || row.quantity === null ? '' : row.quantity
  }
  return formatSmartNumber(row.quantity)
}

const onQtyFocus = (index, event) => {
  activeQtyIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onQtyBlur = (row, index, event) => {
  activeQtyIndex.value = null
  const val = event.target.value.replace(/[^0-9.-]/g, '')
  row.quantity = val === '' ? 0 : Number(val)
  updateRowTotal(row)
}

const onQuantityChange = (row, event) => {
  const val = event.target.value.replace(/[^0-9.-]/g, '')
  row.quantity = val === '' ? 0 : Number(val)
  updateRowTotal(row)
}

const getPriceDisplayValue = (row, index) => {
  if (activePriceIndex.value === index) {
    return row.unit_price === 0 || row.unit_price === null ? '' : row.unit_price
  }
  return formatSmartNumber(row.unit_price)
}

const onPriceFocus = (index, event) => {
  activePriceIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onPriceBlur = (row, index, event) => {
  activePriceIndex.value = null
  const val = event.target.value.replace(/[^0-9.-]/g, '')
  const nextPrice = val === '' ? 0 : Number(val)
  const previousPrice = Number(row.unit_price) || 0
  if (Math.abs(nextPrice - previousPrice) > 0.009) {
    row.is_price_overridden = true
  }
  row.unit_price = nextPrice
  updateRowTotal(row)
}

const onPriceChange = (row, event) => {
  const val = event.target.value.replace(/[^0-9.-]/g, '')
  const nextPrice = val === '' ? 0 : Number(val)
  const previousPrice = Number(row.unit_price) || 0
  if (Math.abs(nextPrice - previousPrice) > 0.009) {
    row.is_price_overridden = true
  }
  row.unit_price = nextPrice
  updateRowTotal(row)
}

const isCursorAtStart = (el) => {
  if (!el || el.selectionStart === undefined) return true
  return el.selectionStart === 0
}

const isCursorAtEnd = (el) => {
  if (!el || el.selectionEnd === undefined) return true
  return el.selectionEnd >= el.value.length
}

const isTextFullySelected = (el) => {
  if (!el || el.selectionStart === undefined) return false
  return el.selectionStart === 0 && el.selectionEnd === el.value.length
}

const navigateModernHorizontal = (rowIndex, currentColKey, direction) => {
  const currentRow = props.items[rowIndex]
  if (currentRow && !currentRow.item_id && currentColKey === 'name') {
    if (direction < 0 && rowIndex > 0) {
      const prevRow = props.items[rowIndex - 1]
      focusModernCell(rowIndex - 1, prevRow?.item_id ? 'price' : 'name', true)
    }
    return
  }

  const order = getRowColumnsOrder(currentRow)
  const currentIdx = order.indexOf(currentColKey)
  const targetIdx = currentIdx + direction

  if (targetIdx >= 0 && targetIdx < order.length) {
    focusModernCell(rowIndex, order[targetIdx], true)
  } else if (targetIdx >= order.length) {
    if (rowIndex === props.items.length - 1) {
      handleAddNewLineWithFocus()
    } else {
      focusModernCell(rowIndex + 1, 'name', true)
    }
  } else if (targetIdx < 0 && rowIndex > 0) {
    const prevRow = props.items[rowIndex - 1]
    focusModernCell(rowIndex - 1, prevRow?.item_id ? 'price' : 'name', true)
  }
}

const handleAddNewLineWithFocus = async () => {
  props.triggerAddNewEmptyLine()
  await nextTick()
  const newIndex = props.items.length - 1
  focusModernCell(newIndex, 'name', true)
}

const handleRemoveRowWithFocus = async (index) => {
  props.removeRow(index)
  await nextTick()
  const targetIndex = Math.max(0, Math.min(index, props.items.length - 1))
  focusModernCell(targetIndex, 'name', true)
}

const handleDuplicateBatchRow = async (index) => {
  if (!props.isBatchesEnabled) return
  const insertedIndex = props.duplicateRowForNewBatch(index)
  if (insertedIndex < 0) return

  await nextTick()
  const newRow = props.items[insertedIndex]
  if (newRow) {
    triggerRowFeedback(newRow, false)
  }
  focusModernCell(insertedIndex, 'batch_select', true)
}

const checkModernShortcuts = (event, index) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleAddNewLineWithFocus()
    return true
  }

  // اختصار Alt + B لتقسيم الصنف على تشغيلة أخرى (يعمل على اللوحتين العربية والإنجليزية)
  if (
    props.isBatchesEnabled &&
    event.altKey &&
    event.code === 'KeyB' &&
    props.items[index]?.item_id &&
    props.getRowUsesBatchTracking(props.items[index])
  ) {
    event.preventDefault()
    handleDuplicateBatchRow(index)
    return true
  }

  if (
    (event.altKey && event.key === 'Delete') ||
    (event.ctrlKey && (event.key === 'Delete' || event.key === 'Backspace'))
  ) {
    event.preventDefault()
    handleRemoveRowWithFocus(index)
    return true
  }

  return false
}

// قائمة المقترحات الطافية
const activeDropdownIndex = ref(null)
const highlightedProductIndex = ref(0)
const searchResults = ref([])

const dropdownStyle = ref({
  top: 'auto',
  bottom: 'auto',
  right: '0px',
  width: '520px',
})

const updateDropdownPosition = (targetElement) => {
  if (!targetElement) return
  activeTargetInput.value = targetElement
  const rect = targetElement.getBoundingClientRect()
  const dropdownEstimatedHeight = 260
  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top

  const shouldOpenUpwards = spaceBelow < dropdownEstimatedHeight && spaceAbove > spaceBelow

  const preferredWidth = Math.max(rect.width, 520)
  const maxWidth = Math.min(preferredWidth, window.innerWidth - 20)
  const rightOffset = Math.max(10, window.innerWidth - rect.right)

  if (shouldOpenUpwards) {
    dropdownStyle.value = {
      top: 'auto',
      bottom: `${window.innerHeight - rect.top + 4}px`,
      right: `${rightOffset}px`,
      width: `${maxWidth}px`,
    }
  } else {
    dropdownStyle.value = {
      top: `${rect.bottom + 4}px`,
      bottom: 'auto',
      right: `${rightOffset}px`,
      width: `${maxWidth}px`,
    }
  }
}

const scrollHighlightedDropdownItemIntoView = () => {
  nextTick(() => {
    const el = dropdownItemRefs.value[highlightedProductIndex.value]
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' })
    }
  })
}

const onDropdownItemHover = (pIndex) => {
  highlightedProductIndex.value = pIndex
  isDropdownManuallyNavigated.value = true
}

const executeFastSearch = (queryText, rowIndex, immediate = false) => {
  isDropdownManuallyNavigated.value = false
  const { multiplier, cleanQuery } = parseMultiplierQuery(queryText)
  activeMultiplier.value = multiplier
  const clean = cleanQuery ? cleanQuery.toLowerCase() : ''

  if (!clean) {
    searchResults.value = []
    return
  }

  const results = []
  for (const it of searchableItems.value) {
    const matchedBarcode = it.all_barcodes?.find((b) => b && b.toLowerCase() === clean)
    const isNameMatch = it.name && it.name.toLowerCase().includes(clean)
    const isIdMatch = `prd-${it.id}`.includes(clean) || String(it.id) === clean
    const isCodeMatch = it.code && it.code.toLowerCase().includes(clean)

    if (matchedBarcode) {
      results.unshift({ ...it, matched_barcode: matchedBarcode })
    } else if (isNameMatch || isIdMatch || isCodeMatch) {
      results.push(it)
    }
  }

  const exactBarcodeMatch = results.find((r) => r.matched_barcode)
  if (immediate) {
    if (exactBarcodeMatch) {
      onSelectModernProduct(props.items[rowIndex], exactBarcodeMatch, rowIndex, multiplier, true)
      return
    }
    if (results.length === 1) {
      const isBarcodeMatch = Boolean(results[0].matched_barcode)
      onSelectModernProduct(props.items[rowIndex], results[0], rowIndex, multiplier, isBarcodeMatch)
      return
    }
  }

  searchResults.value = results
  highlightedProductIndex.value = 0
  dropdownItemRefs.value = []

  if (activeTargetInput.value) {
    updateDropdownPosition(activeTargetInput.value)
  }
}

const openSearchDropdown = (index, event) => {
  isDropdownManuallyNavigated.value = false
  activeDropdownIndex.value = index
  updateDropdownPosition(event.target)
  executeFastSearch(props.items[index]?.item_name || '', index, false)
}

const onItemNameInput = (row, index, event) => {
  isDropdownManuallyNavigated.value = false
  if (row.item_id) {
    row.item_id = null
    row.item_unit_id = null
    row.available_units = []
    row.uses_batch_tracking = false
    row.available_batches = []
    row.parent_return_batches = []
    row.parent_has_batch_allocations = false
    row.item_batch_id = null
    row.batch_number = ''
    row.expiry_date = ''
    row.sellable_stock = null
    row.expired_stock = 0
    row._original_allocations = []
    row._batchTouched = false
    row._expiryTouched = false
    row.unit_price = 0
    updateRowTotal(row)
  }
  activeDropdownIndex.value = index
  updateDropdownPosition(event.target)
  executeFastSearch(row.item_name, index, false)
}

const closeSearchDropdownDelayed = () => {
  setTimeout(() => {
    activeDropdownIndex.value = null
    activeTargetInput.value = null
    searchResults.value = []
    isDropdownManuallyNavigated.value = false
  }, 200)
}

const triggerRowFeedback = (targetRow, withFlash = true) => {
  if (withFlash) {
    targetRow._flashing = false
    nextTick(() => {
      targetRow._flashing = true
    })
    setTimeout(() => {
      targetRow._flashing = false
    }, 800)
  }

  targetRow._popping = false
  nextTick(() => {
    targetRow._popping = true
  })
  setTimeout(() => {
    targetRow._popping = false
  }, 400)
}

/**
 * تسكين واختيار الصنف مع دمج التكرار الذكي والتوجيه السريع للمؤشر
 * - للعملاء القدامى والأصناف غير الخاضعة للتشغيلات: نفس الدمج التلقائي تماماً.
 * - لأصناف التشغيلات: يُدمج فقط مع السطر المماثل الذي يعمل بالصرف التلقائي (FEFO) ولا يُمس السطر ذو التشغيلة اليدوية.
 */
const onSelectModernProduct = async (row, product, index, initialQty = 1, isBarcode = false) => {
  if (!row || props.items[index] !== row) return

  const allowedUnits = getAllowedUnitsForStore(product, isWholesaleStore.value)
  const defaultUnit = getDefaultUnit(product)
  const defaultUnitId = defaultUnit?.id || ''
  const addQty = Number(initialQty) > 0 ? Number(initialQty) : 1
  const itemUsesBatch = props.isBatchesEnabled && props.resolveItemUsesBatchTracking(product)

  const conversionNotice = findBarcodeUnitConversionNotice(
    product,
    product.matched_barcode,
    defaultUnit,
    isWholesaleStore.value,
  )
  if (conversionNotice) {
    toast.info(conversionNotice)
  }

  // 1. فحص التكرار التلقائي والدمج الفوري للكمية
  const existingIndex = props.items.findIndex((it, idx) => {
    if (idx === index) return false
    if (it.item_id !== product.id || it.item_unit_id !== defaultUnitId) return false
    if (itemUsesBatch && it.item_batch_id) return false
    return true
  })

  if (existingIndex !== -1) {
    const existingRow = props.items[existingIndex]
    existingRow.quantity = (parseFloat(existingRow.quantity) || 0) + addQty
    updateRowTotal(existingRow)
    triggerRowFeedback(existingRow, true)

    // تصفير السطر الحالي ليبقى فارغاً وجاهزاً لقراءة الصنف التالي
    row.item_id = null
    row.item_id_display = ''
    row.item_name = ''
    row.available_units = []
    row.item_unit_id = null
    row.uses_batch_tracking = false
    row.available_batches = []
    row.parent_return_batches = []
    row.parent_has_batch_allocations = false
    row.item_batch_id = null
    row.batch_number = ''
    row.expiry_date = ''
    row.sellable_stock = null
    row.expired_stock = 0
    row._original_allocations = []
    row._batchTouched = false
    row._expiryTouched = false
    row.unit_price = 0
    row.quantity = 1
    row.grand_total = 0
    updateRowTotal(row)

    activeDropdownIndex.value = null
    activeTargetInput.value = null
    searchResults.value = []
    dropdownItemRefs.value = []
    activeMultiplier.value = 1
    isDropdownManuallyNavigated.value = false

    focusModernCell(index, 'name', true)
    return
  }

  // 2. تسكين صنف جديد في السطر
  const rawBaseStock = parseFloat(
    product.current_stock !== undefined
      ? product.current_stock
      : product.stock !== undefined
        ? product.stock
        : 0,
  )

  row.item_id = product.id
  row.item_id_display = `PRD-${product.id}`
  row.item_name = product.name || ''
  row.available_units = allowedUnits
  row.item_unit_id = defaultUnitId
  row.base_stock = rawBaseStock
  row.sellable_stock =
    product.sellable_stock !== undefined && product.sellable_stock !== null
      ? parseFloat(product.sellable_stock)
      : rawBaseStock
  row.expired_stock = parseFloat(product.expired_stock) || 0
  row.uses_batch_tracking = itemUsesBatch
  row.available_batches = itemUsesBatch && Array.isArray(product.batches) ? product.batches : []
  row.parent_return_batches = []
  row.parent_has_batch_allocations = false
  row.item_batch_id = null
  row.batch_number = ''
  row.expiry_date = ''
  row._original_allocations = []
  row._batchTouched = false
  row._expiryTouched = false
  row.is_price_overridden = false

  if (defaultUnitId) {
    row.unit_price = getCustomerPriceForUnit(product.units, defaultUnitId)
  } else {
    row.unit_price = Number(defaultUnit?.price) || 0
  }

  row.quantity = addQty
  updateRowTotal(row)
  triggerRowFeedback(row, false)

  activeDropdownIndex.value = null
  activeTargetInput.value = null
  searchResults.value = []
  dropdownItemRefs.value = []
  activeMultiplier.value = 1
  isDropdownManuallyNavigated.value = false

  // 3. توجيه المؤشر حسب نوع العملية
  if (isBarcode) {
    // عند المسح بالباركود: الانتقال مباشرة لسطر جديد فارغ (التشغيلة تلقائية FEFO)
    const nextEmptyIndex = props.items.findIndex((r, idx) => idx > index && !r.item_id)
    if (nextEmptyIndex !== -1) {
      focusModernCell(nextEmptyIndex, 'name', true)
    } else {
      await handleAddNewLineWithFocus()
    }
  } else {
    // في البحث اليدوي: الانتقال للكمية مباشرة وتظليل قيمتها
    focusModernCell(index, 'qty', true)
  }
}

const onModernUnitSelectChange = (row) => {
  syncUnitSalePrice(row)
}

const handleModernNameKeydown = (event, row, index) => {
  if (checkModernShortcuts(event, index)) return

  const isDropdownOpen = activeDropdownIndex.value === index && searchResults.value.length > 0

  if (isDropdownOpen) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      isDropdownManuallyNavigated.value = true
      highlightedProductIndex.value =
        (highlightedProductIndex.value + 1) % searchResults.value.length
      scrollHighlightedDropdownItemIntoView()
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      isDropdownManuallyNavigated.value = true
      highlightedProductIndex.value =
        (highlightedProductIndex.value - 1 + searchResults.value.length) %
        searchResults.value.length
      scrollHighlightedDropdownItemIntoView()
      return
    }

    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      const selected = searchResults.value[highlightedProductIndex.value]
      if (selected) {
        const isBarcode = Boolean(selected.matched_barcode && !isDropdownManuallyNavigated.value)
        onSelectModernProduct(row, selected, index, activeMultiplier.value, isBarcode)
      }
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      activeDropdownIndex.value = null
      searchResults.value = []
      isDropdownManuallyNavigated.value = false
      return
    }
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    if (!row.item_id && row.item_name && row.item_name.trim().length > 0) {
      executeFastSearch(row.item_name, index, true)
      return
    }
    activeDropdownIndex.value = null
    if (row.item_id) {
      focusModernCell(index, 'qty', true)
    }
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeDropdownIndex.value = null
    if (index < props.items.length - 1) {
      focusModernCell(index + 1, 'name', true)
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowUp') {
    if (index > 0) {
      event.preventDefault()
      activeDropdownIndex.value = null
      if (!row.item_name || row.item_name.trim() === '') {
        const prevRow = props.items[index - 1]
        focusModernCell(index - 1, prevRow?.item_id ? 'qty' : 'name', true)
      } else {
        focusModernCell(index - 1, 'name', true)
      }
    }
    return
  }

  if (event.key === 'ArrowLeft') {
    const el = event.target
    if (isTextFullySelected(el) || isCursorAtEnd(el) || !row.item_name) {
      event.preventDefault()
      activeDropdownIndex.value = null
      navigateModernHorizontal(index, 'name', 1)
    }
    return
  }

  if (event.key === 'ArrowRight') {
    const el = event.target
    if (isTextFullySelected(el) || isCursorAtStart(el)) {
      if (index > 0) {
        event.preventDefault()
        activeDropdownIndex.value = null
        navigateModernHorizontal(index, 'name', -1)
      }
    }
  }
}

const handleModernUnitKeydown = (event, row, index) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'ArrowLeft') {
    event.preventDefault()
    navigateModernHorizontal(index, 'unit', 1)
    return
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault()
    navigateModernHorizontal(index, 'unit', -1)
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    focusModernCell(index, 'qty', true)
  }
}

const handleModernQtyKeydown = (event, row, index) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'Enter') {
    event.preventDefault()
    // في مرتجع فاتورة قديمة تحتاج تشغيلة يدوية نوجّه للتشغيلة؛ وفي البيع السريع نقفز للسعر مباشرة
    if (isLegacyManualReturnRow(row) && props.isRowReturnBatchInvalid(row)) {
      focusModernCell(index, 'batch_select', true)
    } else {
      focusModernCell(index, 'price', true)
    }
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (index < props.items.length - 1) {
      const nextRow = props.items[index + 1]
      focusModernCell(index + 1, nextRow?.item_id ? 'qty' : 'name', true)
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowUp') {
    if (index > 0) {
      event.preventDefault()
      const prevRow = props.items[index - 1]
      focusModernCell(index - 1, prevRow?.item_id ? 'qty' : 'name', true)
    }
    return
  }

  const el = event.target
  if (event.key === 'ArrowLeft') {
    if (isTextFullySelected(el) || isCursorAtEnd(el)) {
      event.preventDefault()
      navigateModernHorizontal(index, 'qty', 1)
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (isTextFullySelected(el) || isCursorAtStart(el)) {
      event.preventDefault()
      navigateModernHorizontal(index, 'qty', -1)
    }
  }
}

const handleModernBatchKeydown = (event, row, index, colKey) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'Enter') {
    event.preventDefault()
    if (colKey === 'batch_number') {
      row._batchTouched = true
      row.batch_number = props.normalizeBatchNumber(row.batch_number)
      focusModernCell(index, 'expiry', true)
      return
    }
    if (colKey === 'expiry') {
      const ok = commitLegacySmartExpiry(row)
      if (!ok && String(row.expiry_date ?? '').trim() !== '') {
        return
      }
      focusModernCell(index, 'price', true)
      return
    }
    if (isLegacyManualReturnRow(row)) {
      focusModernCell(index, 'batch_number', true)
    } else {
      focusModernCell(index, 'price', true)
    }
    return
  }

  if (event.key === 'ArrowDown' && event.target?.tagName !== 'SELECT') {
    event.preventDefault()
    if (index < props.items.length - 1) {
      const nextRow = props.items[index + 1]
      focusModernCell(
        index + 1,
        nextRow?.item_id && props.getRowUsesBatchTracking(nextRow) ? 'batch_select' : 'name',
        true,
      )
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowUp' && event.target?.tagName !== 'SELECT') {
    if (index > 0) {
      event.preventDefault()
      const prevRow = props.items[index - 1]
      focusModernCell(
        index - 1,
        prevRow?.item_id && props.getRowUsesBatchTracking(prevRow) ? 'batch_select' : 'name',
        true,
      )
    }
    return
  }

  const el = event.target
  if (event.key === 'ArrowLeft') {
    if (el.tagName === 'SELECT' || isTextFullySelected(el) || isCursorAtEnd(el)) {
      event.preventDefault()
      if (colKey === 'batch_number') {
        row._batchTouched = true
        row.batch_number = props.normalizeBatchNumber(row.batch_number)
      } else if (colKey === 'expiry') {
        commitLegacySmartExpiry(row)
      }
      navigateModernHorizontal(index, colKey, 1)
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (el.tagName === 'SELECT' || isTextFullySelected(el) || isCursorAtStart(el)) {
      event.preventDefault()
      if (colKey === 'batch_number') {
        row._batchTouched = true
        row.batch_number = props.normalizeBatchNumber(row.batch_number)
      } else if (colKey === 'expiry') {
        commitLegacySmartExpiry(row)
      }
      navigateModernHorizontal(index, colKey, -1)
    }
  }
}

const handleModernPriceKeydown = (event, row, index) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'Enter') {
    event.preventDefault()
    if (index < props.items.length - 1) {
      focusModernCell(index + 1, 'name', true)
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (index < props.items.length - 1) {
      const nextRow = props.items[index + 1]
      focusModernCell(index + 1, nextRow?.item_id ? 'price' : 'name', true)
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowUp') {
    if (index > 0) {
      event.preventDefault()
      const prevRow = props.items[index - 1]
      focusModernCell(index - 1, prevRow?.item_id ? 'price' : 'name', true)
    }
    return
  }

  const el = event.target
  if (event.key === 'ArrowLeft') {
    if (isTextFullySelected(el) || isCursorAtEnd(el)) {
      if (index < props.items.length - 1) {
        event.preventDefault()
        focusModernCell(index + 1, 'name', true)
      } else {
        event.preventDefault()
        handleAddNewLineWithFocus()
      }
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (isTextFullySelected(el) || isCursorAtStart(el)) {
      event.preventDefault()
      navigateModernHorizontal(index, 'price', -1)
    }
  }
}

const handleScrollOrResize = () => {
  if (activeDropdownIndex.value !== null && activeTargetInput.value) {
    updateDropdownPosition(activeTargetInput.value)
  }
}

onMounted(() => {
  window.addEventListener('scroll', handleScrollOrResize, true)
  window.addEventListener('resize', handleScrollOrResize)

  if (props.items.length === 0) {
    props.triggerAddNewEmptyLine()
  }
  nextTick(() => {
    focusModernCell(0, 'name', true)
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScrollOrResize, true)
  window.removeEventListener('resize', handleScrollOrResize)
})
</script>

<template>
  <div ref="tableWrapperRef" class="p-0 bg-transparent space-y-2.5 font-sans" dir="rtl">
    <!-- رسائل التحقق العامة للأصناف -->
    <p
      v-if="getValidationError('items')"
      class="p-2.5 bg-danger/10 text-danger border border-danger/30 rounded-lg text-xs font-bold shadow-sm"
    >
      {{ getValidationError('items') }}
    </p>

    <!-- منصة جدول الأصناف المجسّمة (3D Elevated Stage) -->
    <div
      class="invoice-stage-3d rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200"
    >
      <!-- مساحة الجدول بارتفاع متوازن يبرز الأصناف دون فراغ زائد -->
      <div class="overflow-x-auto min-h-[195px] flex flex-col justify-between">
        <table class="w-full border-collapse text-right text-xs">
          <thead class="invoice-thead-3d select-none h-11 tracking-tight">
            <tr>
              <th class="px-3 py-2.5 w-16 text-center text-slate-400 dark:text-slate-600 font-mono">
                #
              </th>
              <th
                class="px-3 py-2.5 text-right font-black text-white dark:text-slate-900 text-[13px]"
                :class="isBatchesEnabled ? 'min-w-[235px]' : 'min-w-[290px]'"
              >
                <span class="inline-flex items-center gap-2">
                  <span
                    class="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/25 inline-block"
                  ></span>
                  بيان الصنف أو مسح الباركود
                </span>
              </th>
              <th
                class="px-3 py-2.5 min-w-[120px] w-32 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                وحدة البيع
              </th>
              <th
                class="px-3 py-2.5 min-w-[105px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                الكمية المباعة
              </th>

              <!-- عمود التشغيلات الذكي (يظهر حصراً عند تفعيل نظام الباتشات) -->
              <th
                v-if="isBatchesEnabled"
                class="px-3 py-2.5 min-w-[220px] w-56 text-center font-black text-sky-300 dark:text-sky-700"
              >
                {{ isReturnMode ? 'التشغيلة المرتجعة' : 'التشغيلة (FEFO)' }}
              </th>

              <th
                class="px-3 py-2.5 min-w-[120px] w-32 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                سعر الوحدة
              </th>
              <th
                class="px-3 py-2.5 min-w-[120px] w-32 text-center font-black text-primary-light dark:text-primary-dark text-[13px]"
              >
                الإجمالي
              </th>
              <th
                class="px-3 py-2.5 min-w-[95px] w-24 text-center font-bold text-slate-300 dark:text-slate-700"
              >
                {{
                  isBatchesEnabled ? (isReturnMode ? 'المتاح/مباع' : 'المتاح الصالح') : 'المخزون'
                }}
              </th>
              <th
                class="px-3 py-2.5 text-center font-bold text-slate-400 dark:text-slate-600"
                :class="isBatchesEnabled ? 'w-20' : 'w-14'"
              >
                إجراء
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-surface-border/70">
            <tr
              v-for="(row, index) in items"
              :key="index"
              class="invoice-row-3d animate-row-enter h-13"
              :class="[
                row.item_id ? 'invoice-row-filled' : 'invoice-row-empty',
                { 'animate-flash-merge': row._flashing },
              ]"
            >
              <!-- 1. تسلسل السطر وشارة الكود -->
              <td class="px-3 py-2 text-center font-mono align-middle">
                <div class="flex items-center justify-center gap-1.5">
                  <span
                    class="w-5 h-5 rounded-md flex items-center justify-center font-black text-[11px]"
                    :class="
                      row.item_id
                        ? 'bg-primary text-white shadow-2xs'
                        : 'bg-surface-ground text-text-muted border border-surface-border'
                    "
                  >
                    {{ index + 1 }}
                  </span>
                  <span
                    v-if="row.item_id"
                    class="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-primary/10 text-primary border border-primary/25 whitespace-nowrap"
                  >
                    PRD-{{ row.item_id }}
                  </span>
                  <span
                    v-else
                    class="text-[9px] px-1.5 py-0.5 rounded font-sans font-bold bg-warning/15 text-warning border border-warning/30 whitespace-nowrap"
                  >
                    مسح
                  </span>
                </div>
              </td>

              <!-- 2. بيان الصنف والبحث والباركود المباشر -->
              <td class="px-3 py-2 align-middle">
                <div class="relative w-full h-10 flex items-center">
                  <input
                    :ref="(el) => setCellRef(el, index, 'name')"
                    type="text"
                    v-model="row.item_name"
                    @focus="onNameInputFocus(index, $event)"
                    @input="onItemNameInput(row, index, $event)"
                    @blur="closeSearchDropdownDelayed"
                    @keydown="handleModernNameKeydown($event, row, index)"
                    placeholder="امسح الباركود أو اكتب اسم الصنف..."
                    :class="[
                      'w-full h-10 pl-3 rounded-xl text-text-primary outline-none transition-all placeholder:text-text-muted placeholder:font-normal',
                      row.item_id
                        ? 'invoice-input-seamless pr-3.5 border text-sm font-black'
                        : 'invoice-cell-input-3d pr-9 bg-surface-card border border-primary/45 hover:border-primary focus:border-primary text-[13px] font-bold',
                    ]"
                  />

                  <span
                    v-if="!row.item_id"
                    class="absolute right-3 inset-y-0 flex items-center text-primary/80 pointer-events-none"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                      />
                    </svg>
                  </span>
                </div>

                <p
                  v-if="getValidationError(`items.${index}.item_id`)"
                  class="text-danger text-[10px] font-bold mt-1 pr-1"
                >
                  {{ getValidationError(`items.${index}.item_id`) }}
                </p>
              </td>

              <!-- 3. وحدة البيع -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <div class="relative inline-flex items-center justify-center h-9 max-w-full">
                    <select
                      :ref="(el) => setCellRef(el, index, 'unit')"
                      v-model="row.item_unit_id"
                      @focus="handleFieldFocus($event)"
                      @change="onModernUnitSelectChange(row)"
                      @keydown="handleModernUnitKeydown($event, row, index)"
                      :disabled="!row.available_units || row.available_units.length === 0"
                      class="invoice-pill-editable h-9 min-w-[92px] max-w-[136px] pr-3 pl-6 border rounded-xl text-text-secondary text-xs font-bold outline-none appearance-none cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-all"
                    >
                      <option value="" class="bg-surface-section text-text-muted">
                        اختر الوحدة...
                      </option>
                      <option
                        v-for="u in row.available_units"
                        :key="u.id"
                        :value="u.id"
                        class="bg-surface-section text-text-primary font-bold"
                      >
                        {{ u.unit_name || u.unit?.name || 'وحدة' }}
                      </option>
                    </select>
                    <span
                      class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none text-[8px]"
                    >
                      ▼
                    </span>
                  </div>

                  <p
                    v-if="getValidationError(`items.${index}.item_unit_id`)"
                    class="text-danger text-[10px] font-bold mt-1"
                  >
                    الوحدة مطلوبة
                  </p>
                </template>
                <span v-else class="text-text-muted/35 font-mono select-none">—</span>
              </td>

              <!-- 4. الكمية المباعة -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'qty')"
                      type="text"
                      inputmode="decimal"
                      :value="getQtyDisplayValue(row, index)"
                      @focus="onQtyFocus(index, $event)"
                      @blur="onQtyBlur(row, index, $event)"
                      @input="onQuantityChange(row, $event)"
                      @keydown="handleModernQtyKeydown($event, row, index)"
                      placeholder="0"
                      :class="[
                        'invoice-pill-editable w-full h-9 px-2 text-center font-mono font-black text-sm border rounded-xl text-text-primary outline-none transition-all',
                        { 'animate-qty-pop !border-primary !text-primary': row._popping },
                        isRowBatchShortage(row, index) || isRowReturnQtyExceedingParentBatch(row)
                          ? '!border-danger !bg-danger/10 !text-danger'
                          : '',
                      ]"
                    />
                  </div>

                  <p
                    v-if="
                      getValidationError(`items.${index}.quantity`) ||
                      isRowBatchShortage(row, index) ||
                      isRowReturnQtyExceedingParentBatch(row)
                    "
                    class="text-danger text-[10px] font-bold mt-1 text-center leading-tight"
                  >
                    {{
                      getValidationError(`items.${index}.quantity`) ||
                      (isRowReturnQtyExceedingParentBatch(row)
                        ? 'تتجاوز المباع من التشغيلة'
                        : getRowBatchSimulation(index)?.errorMessage || 'الرصيد الصالح غير كافٍ')
                    }}
                  </p>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 4.5. عمود التشغيلات الذكي (يظهر حصراً عند تفعيل نظام الباتشات) -->
              <td v-if="isBatchesEnabled" class="px-2.5 py-2 align-middle">
                <template v-if="row.item_id">
                  <!-- حالة الصنف المستثنى من التتبع -->
                  <div
                    v-if="!getRowUsesBatchTracking(row)"
                    class="h-9 flex items-center justify-center"
                    title="هذا الصنف مستثنى من نظام التشغيلات وتواريخ الصلاحية"
                  >
                    <span
                      class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-surface-ground/80 text-text-muted border border-dashed border-surface-border select-none"
                    >
                      بدون تشغيلة
                    </span>
                  </div>

                  <!-- حالة البيع: صرف تلقائي (FEFO) افتراضياً أو اختيار تشغيلة يدوياً -->
                  <div v-else-if="!isReturnMode" class="space-y-1">
                    <div class="relative w-full h-9 flex items-center">
                      <select
                        :ref="(el) => setCellRef(el, index, 'batch_select')"
                        v-model="row.item_batch_id"
                        @focus="handleFieldFocus($event)"
                        @change="handleBatchSelectionChange(row)"
                        @keydown="handleModernBatchKeydown($event, row, index, 'batch_select')"
                        :class="[
                          'invoice-pill-editable w-full h-9 pr-2.5 pl-6 border rounded-xl text-[11px] font-mono font-bold text-text-primary outline-none appearance-none cursor-pointer transition-all',
                          getValidationError(`items.${index}.item_batch_id`) ||
                          isRowBatchShortage(row, index)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : row.item_batch_id
                              ? '!border-info/60 !bg-info/5'
                              : '',
                        ]"
                      >
                        <option
                          :value="null"
                          class="bg-surface-section text-primary font-sans font-bold"
                        >
                          تلقائي (الأقرب انتهاءً FEFO)
                        </option>
                        <option
                          v-for="batch in getRowSelectableBatches(row)"
                          :key="batch.id"
                          :value="Number(batch.id)"
                          class="bg-surface-section text-text-primary font-mono"
                        >
                          {{ formatBatchOptionLabel(batch, row) }}
                        </option>
                      </select>
                      <span
                        class="absolute left-2 inset-y-0 flex items-center text-text-muted pointer-events-none text-[8px]"
                      >
                        ▼
                      </span>
                    </div>

                    <p
                      v-if="getValidationError(`items.${index}.item_batch_id`)"
                      class="text-danger text-[10px] font-bold text-center leading-tight"
                    >
                      {{ getValidationError(`items.${index}.item_batch_id`) }}
                    </p>

                    <div
                      v-else-if="getRowAutoFefoSummary(row, index)"
                      :title="getRowAutoFefoSummary(row, index).tooltip"
                      class="text-[10px] font-mono font-bold text-center truncate px-1.5 py-0.5 rounded-md cursor-help"
                      :class="{
                        'bg-danger/10 text-danger':
                          getRowAutoFefoSummary(row, index).tone === 'danger',
                        'bg-warning/15 text-warning':
                          getRowAutoFefoSummary(row, index).tone === 'warning',
                        'bg-success/10 text-success':
                          getRowAutoFefoSummary(row, index).tone === 'success',
                        'bg-info/10 text-info': getRowAutoFefoSummary(row, index).tone === 'info',
                        'text-text-muted': getRowAutoFefoSummary(row, index).tone === 'muted',
                      }"
                    >
                      {{ getRowAutoFefoSummary(row, index).text }}
                    </div>
                  </div>

                  <!-- حالة المرتجع: تشغيلات الفاتورة الأصلية أو إدخال لمرتجع فاتورة قديمة -->
                  <div v-else class="space-y-1">
                    <div class="relative w-full h-9 flex items-center">
                      <select
                        :ref="(el) => setCellRef(el, index, 'batch_select')"
                        v-model="row.item_batch_id"
                        @focus="handleFieldFocus($event)"
                        @change="handleBatchSelectionChange(row)"
                        @keydown="handleModernBatchKeydown($event, row, index, 'batch_select')"
                        :class="[
                          'invoice-pill-editable w-full h-9 pr-2.5 pl-6 border rounded-xl text-[11px] font-mono font-bold text-text-primary outline-none appearance-none cursor-pointer transition-all',
                          getValidationError(`items.${index}.item_batch_id`) ||
                          isRowReturnQtyExceedingParentBatch(row)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : '',
                        ]"
                      >
                        <option
                          :value="null"
                          class="bg-surface-section text-primary font-sans font-bold"
                        >
                          {{
                            row.parent_has_batch_allocations
                              ? 'تلقائي (حسب الفاتورة الأصلية)'
                              : 'إدخال يدوي (تشغيلة جديدة)'
                          }}
                        </option>
                        <option
                          v-for="batch in getRowSelectableBatches(row)"
                          :key="batch.id"
                          :value="Number(batch.id)"
                          class="bg-surface-section text-text-primary font-mono"
                        >
                          {{ formatBatchOptionLabel(batch, row) }}
                        </option>
                      </select>
                      <span
                        class="absolute left-2 inset-y-0 flex items-center text-text-muted pointer-events-none text-[8px]"
                      >
                        ▼
                      </span>
                    </div>

                    <!-- حقول الإدخال الذكي لمرتجع فاتورة قديمة لم تكن تحتوي تشغيلات -->
                    <div v-if="isLegacyManualReturnRow(row)" class="flex items-center gap-1">
                      <input
                        :ref="(el) => setCellRef(el, index, 'batch_number')"
                        type="text"
                        dir="ltr"
                        v-model="row.batch_number"
                        @focus="handleFieldFocus($event)"
                        @blur="onLegacyBatchNumberBlur(row)"
                        @keydown="handleModernBatchKeydown($event, row, index, 'batch_number')"
                        placeholder="LOT / التشغيلة"
                        :class="[
                          'invoice-pill-editable w-[52%] h-7 px-1.5 text-center font-mono font-bold text-[10px] uppercase border rounded-lg text-text-primary outline-none transition-all',
                          row._batchTouched && !normalizeBatchNumber(row.batch_number)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : '',
                        ]"
                      />
                      <input
                        :ref="(el) => setCellRef(el, index, 'expiry')"
                        type="text"
                        dir="ltr"
                        inputmode="numeric"
                        v-model="row.expiry_date"
                        @focus="handleFieldFocus($event)"
                        @blur="onLegacySmartExpiryBlur(row)"
                        @keydown="handleModernBatchKeydown($event, row, index, 'expiry')"
                        placeholder="MM/YY"
                        title="صيغة سريعة مثل 08/28 أو 2028-08-31"
                        :class="[
                          'invoice-pill-editable w-[48%] h-7 px-1 text-center font-mono font-bold text-[10px] border rounded-lg text-text-primary outline-none transition-all',
                          row._expiryTouched && !parseSmartExpiryInput(row.expiry_date).isoDate
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : '',
                        ]"
                      />
                    </div>

                    <p
                      v-if="
                        getValidationError(`items.${index}.item_batch_id`) ||
                        getValidationError(`items.${index}.batch_number`) ||
                        getValidationError(`items.${index}.expiry_date`)
                      "
                      class="text-danger text-[10px] font-bold text-center leading-tight"
                    >
                      {{
                        getValidationError(`items.${index}.item_batch_id`) ||
                        getValidationError(`items.${index}.batch_number`) ||
                        getValidationError(`items.${index}.expiry_date`)
                      }}
                    </p>
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 5. سعر الوحدة -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex flex-col items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'price')"
                      type="text"
                      inputmode="decimal"
                      :value="getPriceDisplayValue(row, index)"
                      @focus="onPriceFocus(index, $event)"
                      @blur="onPriceBlur(row, index, $event)"
                      @input="onPriceChange(row, $event)"
                      @keydown="handleModernPriceKeydown($event, row, index)"
                      placeholder="0"
                      :class="[
                        'w-full h-9 px-2 text-center font-mono font-bold text-xs rounded-xl outline-none transition-all',
                        getPriceProtectionState(row) === 'below_cost' ||
                        getPriceProtectionState(row) === 'manual_below_min'
                          ? 'bg-danger/10 text-danger border border-danger/50 focus:border-danger shadow-sm'
                          : getPriceProtectionState(row) === 'auto_below_min'
                            ? 'bg-warning/10 text-warning border border-warning/50 focus:border-warning shadow-sm'
                            : 'invoice-pill-editable border text-text-primary',
                      ]"
                    />
                    <span
                      v-if="getPriceProtectionState(row) === 'below_cost'"
                      class="text-[9px] text-danger font-bold mt-0.5 whitespace-nowrap animate-pulse"
                    >
                      أقل من التكلفة: {{ formatSmartNumber(getUnitCost(row)) }}
                    </span>
                    <span
                      v-else-if="getPriceProtectionState(row) === 'manual_below_min'"
                      class="text-[9px] text-danger font-bold mt-0.5 whitespace-nowrap animate-pulse"
                    >
                      الأدنى: {{ formatSmartNumber(getMinAllowedPrice(row)) }}
                    </span>
                    <span
                      v-else-if="getPriceProtectionState(row) === 'auto_below_min'"
                      class="text-[9px] text-warning font-bold mt-0.5 whitespace-nowrap"
                      title="السعر المعتمد أقل قليلاً من الحد الأدنى (بسبب التقريب أو فئة السعر) — مسموح بالبيع طالما فوق التكلفة"
                    >
                      تنبيه — الأدنى: {{ formatSmartNumber(getMinAllowedPrice(row)) }}
                    </span>
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 6. الإجمالي -->
              <td class="px-3 py-2 text-center align-middle select-none">
                <div class="h-9 flex items-center justify-center">
                  <div
                    v-if="row.item_id"
                    :class="[
                      'inline-flex items-center justify-center min-w-[92px] h-9 px-3 rounded-xl border transition-all',
                      Number(row.grand_total) > 0
                        ? 'bg-primary/12 border-primary/35 text-primary shadow-2xs'
                        : 'bg-surface-ground/80 border-surface-border/60 text-text-secondary',
                      { 'animate-qty-pop !bg-primary/20': row._popping },
                    ]"
                  >
                    <span class="font-mono font-black text-sm">
                      {{ formatSmartNumber(row.grand_total) }}
                    </span>
                  </div>
                  <span v-else class="text-text-muted/35 font-mono">—</span>
                </div>
              </td>

              <!-- 7. المخزون المتاح (أو المتاح الصالح / متاح التشغيلة عند تفعيل الباتش) -->
              <td class="px-3 py-2 text-center align-middle select-none">
                <div class="h-9 flex items-center justify-center">
                  <span
                    v-if="row.item_id"
                    :title="
                      isBatchesEnabled && getRowUsesBatchTracking(row)
                        ? row.item_batch_id
                          ? 'الرصيد المتاح في التشغيلة المختارة بوحدة السطر'
                          : 'إجمالي الرصيد الصالح للبيع في التشغيلات بوحدة السطر'
                        : 'المخزون المتاح بوحدة السطر'
                    "
                    :class="[
                      'font-mono font-bold text-xs px-2.5 py-1 rounded-lg',
                      isRowBatchShortage(row, index) || isRowReturnQtyExceedingParentBatch(row)
                        ? 'bg-danger/15 text-danger border border-danger/30'
                        : isBatchesEnabled && getRowUsesBatchTracking(row) && row.item_batch_id
                          ? 'bg-info/10 text-info border border-info/25'
                          : 'text-text-secondary bg-surface-ground/80',
                    ]"
                  >
                    {{ formatSmartNumber(getRowAvailableStock(row, index)) }}
                  </span>
                  <span v-else class="text-text-muted/35 font-mono">—</span>
                </div>
              </td>

              <!-- 8. إجراءات السطر (تكرار لتشغيلة أخرى عند تفعيل الباتش + زر الحذف) -->
              <td class="px-2 py-2 text-center align-middle">
                <div class="h-9 flex items-center justify-center gap-1">
                  <button
                    v-if="isBatchesEnabled && row.item_id && getRowUsesBatchTracking(row)"
                    type="button"
                    tabindex="-1"
                    @click="handleDuplicateBatchRow(index)"
                    class="p-1.5 text-info hover:text-white hover:bg-info rounded-xl transition-colors cursor-pointer"
                    title="إضافة سطر بتشغيلة أخرى لنفس الصنف (Alt + B)"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2"
                      />
                    </svg>
                  </button>

                  <button
                    type="button"
                    tabindex="-1"
                    @click="handleRemoveRowWithFocus(index)"
                    class="p-2 text-text-muted hover:text-danger hover:bg-danger/10 rounded-xl transition-colors cursor-pointer"
                    title="حذف هذا السطر (Alt + Delete)"
                  >
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>

            <!-- الحالة الافتراضية إذا فرغ الجدول -->
            <tr v-if="items.length === 0">
              <td
                :colspan="isBatchesEnabled ? 9 : 8"
                class="py-10 text-center text-text-muted font-medium text-xs"
              >
                لا توجد أصناف مضافة حالياً. انقر على الزر أدناه لإضافة سطر صنف جديد.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- شريط الإضافة السريع ومؤشر عدد البنود المدمج أسفل المنصة -->
      <div
        class="px-4 py-2 bg-surface-ground/60 border-t border-surface-border/80 flex flex-wrap items-center justify-between gap-2"
      >
        <button
          type="button"
          tabindex="-1"
          @click="handleAddNewLineWithFocus"
          class="h-8 px-3.5 bg-surface-card hover:bg-primary hover:text-white text-primary border border-primary/45 hover:border-primary text-xs font-black rounded-xl transition-all flex items-center gap-1.5 active:scale-95 shadow-2xs cursor-pointer"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2.2"
              d="M12 4v16m8-8H4"
            />
          </svg>
          <span>إضافة سطر صنف جديد (Ctrl + Enter)</span>
        </button>

        <div class="flex items-center gap-3 text-xs text-text-secondary">
          <span class="hidden sm:inline text-[11px] text-text-muted">
            تلميح: استخدم
            <kbd
              class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
              >2*</kbd
            >
            قبل الباركود لمضاعفة الكمية تلقائياً
            <template v-if="isBatchesEnabled">
              • و
              <kbd
                class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
                >Alt+B</kbd
              >
              لتقسيم الصنف على تشغيلة أخرى
            </template>
          </span>
          <span
            class="px-2.5 py-1 rounded-lg bg-surface-card border border-surface-border font-mono shadow-2xs"
          >
            الأصناف المدرجة:
            <strong class="text-primary font-black text-sm mr-1">{{
              items.filter((r) => r.item_id).length
            }}</strong>
          </span>
        </div>
      </div>
    </div>

    <!-- قائمة المقترحات الطافية الذكية عبر Teleport -->
    <Teleport to="body">
      <div
        v-if="
          activeDropdownIndex !== null && items[activeDropdownIndex] && searchResults.length > 0
        "
        :style="dropdownStyle"
        class="fixed bg-surface-section border border-surface-border rounded-xl shadow-2xl z-[9999] max-h-64 overflow-y-auto divide-y divide-surface-border/60 text-right font-sans transition-all"
        dir="rtl"
      >
        <div
          v-for="(product, pIndex) in searchResults"
          :key="product.id"
          :ref="(el) => setDropdownItemRef(el, pIndex)"
          @mousedown.prevent="
            onSelectModernProduct(
              items[activeDropdownIndex],
              product,
              activeDropdownIndex,
              activeMultiplier,
              false,
            )
          "
          @mouseenter="onDropdownItemHover(pIndex)"
          class="p-2.5 cursor-pointer flex items-center justify-between transition-colors"
          :class="
            highlightedProductIndex === pIndex
              ? 'bg-primary/10 border-r-4 border-primary'
              : 'hover:bg-surface-ground'
          "
        >
          <div class="flex flex-col gap-1 pr-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-bold text-text-primary">{{ product.name }}</span>
              <span
                v-if="product.matched_barcode"
                class="text-[9px] bg-primary/15 text-primary px-1.5 py-0.5 rounded font-mono font-bold border border-primary/25"
              >
                باركود: {{ product.matched_barcode }}
              </span>
              <span
                v-if="activeMultiplier > 1"
                class="text-[9px] bg-warning/15 text-warning px-1.5 py-0.5 rounded font-mono font-black border border-warning/30"
              >
                × {{ activeMultiplier }}
              </span>

              <!-- شارات التشغيلات في البحث (تظهر حصراً عند تفعيل الباتشات) -->
              <template v-if="isBatchesEnabled && product._uses_batch">
                <span
                  v-if="product._sellable_stock <= 0.0001 && product._expired_stock > 0.0001"
                  class="text-[9px] bg-danger/15 text-danger px-1.5 py-0.5 rounded font-sans font-bold border border-danger/30"
                >
                  منتهي الصلاحية فقط
                </span>
                <span
                  v-else-if="product._sellable_stock <= 0.0001 && !isReturnMode"
                  class="text-[9px] bg-danger/15 text-danger px-1.5 py-0.5 rounded font-sans font-bold border border-danger/30"
                >
                  لا يوجد رصيد صالح
                </span>
                <template v-else-if="product._batches_count > 0">
                  <span
                    class="text-[9px] bg-info/15 text-info px-1.5 py-0.5 rounded font-mono font-bold border border-info/25"
                  >
                    تشغيلات: {{ product._batches_count }}
                  </span>
                  <span
                    v-if="product._nearest_expiry"
                    class="text-[9px] px-1.5 py-0.5 rounded font-mono font-bold border"
                    :class="
                      getExpiryStatus(product._nearest_expiry) === 'expiring_soon'
                        ? 'bg-warning/15 text-warning border-warning/30'
                        : 'bg-surface-ground text-text-secondary border-surface-border'
                    "
                  >
                    أقرب صلاحية: {{ product._nearest_expiry }}
                  </span>
                </template>
              </template>
            </div>

            <div class="flex items-center gap-3 text-[10px] text-text-muted font-mono">
              <span>كود: PRD-{{ product.id }}</span>
              <span
                v-if="getDefaultUnit(product)?.unit_name || getDefaultUnit(product)?.unit?.name"
                class="font-sans text-text-secondary"
              >
                الوحدة:
                {{ getDefaultUnit(product).unit_name || getDefaultUnit(product).unit?.name }}
              </span>
              <span
                class="font-sans font-bold"
                :class="
                  isBatchesEnabled && product._uses_batch && product._sellable_stock <= 0.0001
                    ? 'text-danger'
                    : 'text-info'
                "
              >
                {{ isBatchesEnabled && product._uses_batch ? 'المتاح الصالح:' : 'الرصيد:' }}
                {{
                  prefersLargestUnit
                    ? formatDropdownStock(
                        product,
                        isBatchesEnabled && product._uses_batch ? 'sellable_stock' : 'current_stock',
                      )
                    : formatSmartNumber(
                        isBatchesEnabled && product._uses_batch
                          ? product._sellable_stock
                          : (product.current_stock ?? product.stock ?? 0),
                      )
                }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-3 pl-1">
            <span
              v-if="getDefaultUnit(product)?.price"
              class="text-xs font-mono font-bold text-success whitespace-nowrap"
            >
              {{ formatSmartNumber(getDefaultUnit(product).price) }}
            </span>
            <span
              class="text-[11px] font-bold px-2.5 py-1 rounded-lg transition-all whitespace-nowrap shadow-sm"
              :class="
                highlightedProductIndex === pIndex
                  ? 'bg-primary text-white'
                  : 'text-primary bg-primary/10 border border-primary/20'
              "
            >
              اختيار ↵
            </span>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
