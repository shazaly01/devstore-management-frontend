<!--src/views/stock-adjustments/components/StockAdjustmentItemsTable.vue-->
<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useItemStore } from '@/stores/itemStore'
import { useStoreStore } from '@/stores/storeStore'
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
  isBatchesEnabled: { type: Boolean, default: false },
  expiryWarningDays: { type: Number, default: 90 },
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
  getSelectedBatchForRow: { type: Function, default: () => null },
  getBatchPreAdjustmentBaseQty: {
    type: Function,
    default: (b) => parseFloat(b?.current_quantity) || 0,
  },
  buildMergedBatchesForItem: {
    type: Function,
    default: (_itemId, batches) => (Array.isArray(batches) ? batches : []),
  },
  computeRowBookQty: { type: Function, default: () => 0 },
  recalculateRowQuantities: { type: Function, default: () => {} },
  pickNextUnusedBatchForItem: { type: Function, default: () => null },
  isRowBatchDuplicate: { type: Function, default: () => false },
  isRowBatchMissing: { type: Function, default: () => false },
  isRowPhysicalInvalid: { type: Function, default: () => false },
  handleBatchSelectChange: { type: Function, default: () => {} },
  tryAutoLinkExistingBatch: { type: Function, default: () => false },
  stepPhysicalQuantity: { type: Function, default: () => {} },
  applyRowDifference: { type: Function, default: () => ({ clamped: false, appliedDiff: 0 }) },
  matchBookQuantityRow: { type: Function, default: () => {} },
  zeroOutBatchRow: { type: Function, default: () => {} },
  duplicateRowForNewBatch: { type: Function, default: () => -1 },
  removeRow: { type: Function, required: true },
  triggerAddNewEmptyLine: { type: Function, required: true },
  handleGlobalItemSelect: { type: Function, default: () => {} },
  syncUnitCostAndFields: { type: Function, required: true },
})

const itemStore = useItemStore()
const storeStore = useStoreStore()
const toast = useToast()

const isWholesaleStore = computed(() => {
  const matched = resolveStoreById(storeStore.stores, props.form?.store_id)
  if (matched) return Boolean(matched.wholesale_only)
  return Boolean(itemStore.items?.[0]?.store_wholesale_only)
})

const prefersLargestUnit = computed(() =>
  storePrefersLargestUnit(
    resolveStoreById(storeStore.stores, props.form?.store_id),
    itemStore.items?.[0],
  ),
)

const getDefaultUnit = (product) =>
  getDefaultUnitForStore(product, isWholesaleStore.value, prefersLargestUnit.value)

// الرصيد بجانب وحدة أكبر من الأساسية يُعرض باسم وحدته حتى لا يُقرأ عدد الحبات على أنه كراتين
const formatDropdownStock = (product, field = 'current_stock') =>
  getDisplayStockInfo(product, isWholesaleStore.value, field).label

const tableWrapperRef = ref(null)

// ----------------------------------------------------
// 1. تجهيز بيانات الأصناف للبحث والمسح الفوري
// ----------------------------------------------------
const searchableItems = computed(() => {
  if (!itemStore.items) return []
  return itemStore.items.map((item) => {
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
    const allBatchesList = usesBatch && Array.isArray(item.batches) ? item.batches : []
    const activeBatchesList = allBatchesList.filter(
      (b) => (parseFloat(b?.current_quantity) || 0) > 0.0001,
    )
    const zeroBatchesCount = Math.max(0, allBatchesList.length - activeBatchesList.length)
    const nearestBatch = activeBatchesList[0] || null
    const expiredStock = usesBatch ? Number(item.expired_stock ?? 0) : 0

    const displayStock = getDisplayStockInfo(item, isWholesaleStore.value, 'current_stock')
    const defaultUnit = getDefaultUnit(item)

    return {
      ...item,
      id_display: `PRD-${item.id}`,
      name: item.name || '',
      price_display: defaultUnit ? `${parseFloat(defaultUnit.price).toFixed(2)}` : '0.00',
      stock_display: isWholesaleStore.value
        ? displayStock.label
        : item.current_stock !== undefined
          ? `${item.current_stock}`
          : '0',
      all_barcodes: allBarcodes,
      _uses_batch: usesBatch,
      _batches_count: activeBatchesList.length,
      _zero_batches_count: zeroBatchesCount,
      _expired_stock: expiredStock,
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

const updateRowDifferences = (row) => {
  props.recalculateRowQuantities(row)
}

// ----------------------------------------------------
// 1.5. دوال عرض وتنسيق التشغيلات الجردية
// ----------------------------------------------------
const getRowBatchSelectValue = (row) => {
  if (!row) return ''
  if (row.is_new_batch_mode) return '__NEW__'
  if (row.item_batch_id) return String(row.item_batch_id)
  return ''
}

const getBatchBookQtyInRowUnit = (batch, row) => {
  const preBase = props.getBatchPreAdjustmentBaseQty(batch)
  const factor = props.getRowUnitFactor(row) || 1
  return parseFloat((preBase / factor).toFixed(4))
}

const formatBatchOptionLabel = (batch, row) => {
  const expiryStr = batch?.expiry_date ? String(batch.expiry_date).substring(0, 10) : '-'
  const qtyInUnit = getBatchBookQtyInRowUnit(batch, row)
  const status = props.getExpiryStatus(batch?.expiry_date)
  const statusTag =
    status === 'expired' ? ' [منتهية]' : status === 'expiring_soon' ? ' [قريبة]' : ''

  if (qtyInUnit <= 0.0001) {
    return `${batch.batch_number} | ${expiryStr} | [رصيد: 0]${statusTag}`
  }

  return `${batch.batch_number} | ${expiryStr} | دفتري: ${formatSmartNumber(qtyInUnit)}${statusTag}`
}

const getSelectedBatchExpiryStatus = (row) => {
  if (!props.isBatchesEnabled || !row || !props.getRowUsesBatchTracking(row)) return null
  if (row.is_new_batch_mode) {
    return row.expiry_date ? props.getExpiryStatus(row.expiry_date) : null
  }
  const selected = props.getSelectedBatchForRow(row)
  return selected?.expiry_date ? props.getExpiryStatus(selected.expiry_date) : null
}

const hasRowDifference = (row) => {
  if (!row?.item_id) return false
  return Math.abs(parseFloat(row.quantity_difference) || 0) >= 0.0001
}

const canQuickMatchBookRow = (row) => {
  if (!props.isBatchesEnabled || !row?.item_id || !props.getRowUsesBatchTracking(row)) return false
  if (row.is_new_batch_mode || !row.item_batch_id) return false
  return hasRowDifference(row)
}

const canQuickZeroOutRow = (row) => {
  if (!props.isBatchesEnabled || !row?.item_id || !props.getRowUsesBatchTracking(row)) return false
  if (row.is_new_batch_mode || !row.item_batch_id) return false
  return parseFloat(row.book_quantity) > 0.0001 && parseFloat(row.physical_quantity) > 0.0001
}

const onBatchSelectDropdownChange = async (row, index, event) => {
  const val = event.target.value
  props.handleBatchSelectChange(row, val)
  if (val === '__NEW__') {
    await nextTick()
    focusModernCell(index, 'batch_number', true)
  }
}

const onNewBatchNumberBlur = (row) => {
  row._batchTouched = true
  row.batch_number = props.normalizeBatchNumber(row.batch_number)
  props.tryAutoLinkExistingBatch(row)
}

const commitNewBatchExpiry = (row) => {
  row._expiryTouched = true
  const raw = String(row.expiry_date ?? '').trim()
  if (!raw) {
    row.expiry_date = ''
    return true
  }
  const parsed = props.parseSmartExpiryInput(raw)
  if (parsed.valid && parsed.isoDate) {
    row.expiry_date = parsed.isoDate
    props.tryAutoLinkExistingBatch(row)
    return true
  }
  return false
}

const onNewBatchExpiryBlur = (row) => {
  commitNewBatchExpiry(row)
}

const getNewBatchExpiryHint = (row, index) => {
  const serverErr = props.getValidationError(`items.${index}.expiry_date`)
  if (serverErr) return { text: serverErr, tone: 'danger' }

  const raw = String(row.expiry_date ?? '').trim()
  if (row._expiryTouched && !raw) {
    return { text: 'تاريخ الصلاحية مطلوب', tone: 'danger' }
  }

  if (raw) {
    const status = props.getExpiryStatus(raw)
    if (status === 'invalid') {
      return { text: 'صيغة غير صالحة (مثال: 08/28)', tone: 'danger' }
    }
    if (status === 'expired') {
      return { text: 'تنبيه: تاريخ صلاحية منتهٍ', tone: 'danger' }
    }
    if (status === 'expiring_soon') {
      return { text: `قريبة الانتهاء (خلال ${props.expiryWarningDays} يوم)`, tone: 'warning' }
    }
  }

  return null
}

const handleQuickStepQty = (row, delta) => {
  props.stepPhysicalQuantity(row, delta)
  triggerRowFeedback(row, false)
}

const handleQuickMatchBook = (row) => {
  props.matchBookQuantityRow(row)
  triggerRowFeedback(row, false)
}

const handleQuickZeroOut = (row) => {
  props.zeroOutBatchRow(row)
  triggerRowFeedback(row, false)
}

// ----------------------------------------------------
// 2. دوال وإجراءات البحث السطري والباركود السريع والتنقل
// ----------------------------------------------------
const cellRefs = ref({})
const dropdownItemRefs = ref([])
const activeTargetInput = ref(null)
const activeQtyIndex = ref(null)
const activeDiffIndex = ref(null)
const activeDiffRaw = ref('')
const isDiffDirty = ref(false)
const activeMultiplier = ref(1)
const hasExplicitMultiplier = ref(false)
const isDropdownManuallyNavigated = ref(false)

/**
 * ترتيب أعمدة التنقل الأفقي بالأسهم لكل سطر:
 * - التنقل بالأسهم يسمح بالمرور بسلاسة عبر جميع الخلايا بما فيها خلية الفارق التفاعلي (`diff`).
 * - بينما الضغط على Enter من `qty` أو `diff` ينتقل فوراً للسطر التالي لسرعة الجرد.
 */
const getRowColumnsOrder = (row) => {
  if (!props.isBatchesEnabled || !row || !props.getRowUsesBatchTracking(row)) {
    return ['name', 'unit', 'qty', 'diff']
  }

  if (row.is_new_batch_mode) {
    return ['name', 'unit', 'batch_select', 'batch_number', 'expiry', 'qty', 'diff']
  }

  return ['name', 'unit', 'batch_select', 'qty', 'diff']
}

const parseMultiplierQuery = (input) => {
  if (!input) return { multiplier: 1, cleanQuery: '', hasMultiplier: false }
  const match = input.trim().match(/^(\d+(\.\d+)?)\s*[*xX×]\s*(.*)$/)
  if (match) {
    return {
      multiplier: parseFloat(match[1]) || 1,
      cleanQuery: match[3]?.trim() || '',
      hasMultiplier: true,
    }
  }
  return { multiplier: 1, cleanQuery: input.trim(), hasMultiplier: false }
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

const onModernQtyFocus = (index, event) => {
  activeQtyIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernQtyBlur = (row) => {
  activeQtyIndex.value = null
  const parsed = parseFloat(row.physical_quantity)
  row.physical_quantity = isNaN(parsed) || parsed < 0 ? 0 : parsed
  updateRowDifferences(row)
}

const getQtyDisplayValue = (row, index) => {
  if (activeQtyIndex.value === index) {
    return row.physical_quantity === null || row.physical_quantity === undefined
      ? ''
      : row.physical_quantity
  }
  return formatSmartNumber(row.physical_quantity)
}

const onModernQuantityChange = (row, event) => {
  const cleaned = event.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
  if (event.target.value !== cleaned) {
    event.target.value = cleaned
  }

  if (cleaned === '') {
    row.physical_quantity = ''
  } else if (cleaned.endsWith('.')) {
    row.physical_quantity = cleaned
  } else {
    row.physical_quantity = Number(cleaned)
  }

  updateRowDifferences(row)
}

// ----------------------------------------------------
// 2.5. إدخال الفارق الجردي المباشر (+ زيادة / - نقصان)
// ----------------------------------------------------
const getDiffDisplayValue = (row, index) => {
  if (activeDiffIndex.value === index) {
    return activeDiffRaw.value
  }

  const diff = parseFloat(row.quantity_difference) || 0
  if (Math.abs(diff) < 0.0001) return '0'
  return diff > 0 ? `+${formatSmartNumber(diff)}` : formatSmartNumber(diff)
}

const onDiffFocus = (row, index, event) => {
  activeDiffIndex.value = index
  isDiffDirty.value = false
  const diff = parseFloat(row.quantity_difference) || 0
  if (Math.abs(diff) < 0.0001) {
    activeDiffRaw.value = ''
  } else {
    activeDiffRaw.value = diff > 0 ? `+${diff}` : String(diff)
  }
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const sanitizeSignedDecimalInput = (rawValue) => {
  let str = String(rawValue ?? '').replace(/[^\d.+-]/g, '')
  let sign = ''
  if (str.startsWith('+') || str.startsWith('-')) {
    sign = str[0]
    str = str.slice(1)
  }
  str = str.replace(/[+-]/g, '')
  const firstDot = str.indexOf('.')
  if (firstDot !== -1) {
    str = str.slice(0, firstDot + 1) + str.slice(firstDot + 1).replace(/\./g, '')
  }
  return sign + str
}

const onDiffInput = (row, event) => {
  const cleaned = sanitizeSignedDecimalInput(event.target.value)
  if (event.target.value !== cleaned) {
    event.target.value = cleaned
  }
  activeDiffRaw.value = cleaned
  isDiffDirty.value = true

  if (
    cleaned === '' ||
    cleaned === '+' ||
    cleaned === '-' ||
    cleaned === '.' ||
    cleaned === '+.' ||
    cleaned === '-.' ||
    cleaned.endsWith('.')
  ) {
    return
  }

  const parsed = Number(cleaned)
  if (Number.isFinite(parsed)) {
    props.applyRowDifference(row, parsed)
  }
}

const commitDiffInput = (row) => {
  if (!isDiffDirty.value) return

  const raw = String(activeDiffRaw.value ?? '').trim()
  if (raw === '' || raw === '+' || raw === '-' || raw === '.' || raw === '+.' || raw === '-.') {
    if (raw === '') {
      props.matchBookQuantityRow(row)
    }
    return
  }

  const parsed = Number(raw)
  if (Number.isFinite(parsed)) {
    const result = props.applyRowDifference(row, parsed)
    if (result?.clamped) {
      toast.info('لا يمكن أن يتجاوز العجز الرصيد الدفتري؛ تم تصفير الكمية الفعلية للحد الأدنى.')
    }
  }
}

const onDiffBlur = (row) => {
  commitDiffInput(row)
  activeDiffIndex.value = null
  activeDiffRaw.value = ''
  isDiffDirty.value = false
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
      focusModernCell(rowIndex - 1, prevRow?.item_id ? 'qty' : 'name', true)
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
    focusModernCell(rowIndex - 1, prevRow?.item_id ? 'diff' : 'name', true)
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
    const targetCol = newRow.is_new_batch_mode ? 'batch_number' : 'qty'
    focusModernCell(insertedIndex, targetCol, true)
  }
}

const checkModernShortcuts = (event, index) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleAddNewLineWithFocus()
    return true
  }

  // اختصار Alt + B (يعمل على اللوحتين العربية والإنجليزية) لإضافة التشغيلة التالية لنفس الصنف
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

// قائمة المقترحات الطافية الذكية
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
  const { multiplier, cleanQuery, hasMultiplier } = parseMultiplierQuery(queryText)
  activeMultiplier.value = multiplier
  hasExplicitMultiplier.value = hasMultiplier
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

    if (results.length >= 10) break
  }

  const exactBarcodeMatch = results.find((r) => r.matched_barcode)
  if (immediate) {
    if (exactBarcodeMatch) {
      onSelectModernProduct(
        props.items[rowIndex],
        exactBarcodeMatch,
        rowIndex,
        multiplier,
        true,
        hasMultiplier,
      )
      return
    }
    if (results.length === 1) {
      const isBarcodeMatch = Boolean(results[0].matched_barcode)
      onSelectModernProduct(
        props.items[rowIndex],
        results[0],
        rowIndex,
        multiplier,
        isBarcodeMatch,
        hasMultiplier,
      )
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
    row.is_new_batch_mode = false
    row.item_batch_id = null
    row.batch_number = ''
    row.expiry_date = ''
    row.batch_base_book_qty = 0
    row._batchTouched = false
    row._expiryTouched = false
    row.book_quantity = 0
    row.physical_quantity = 0
    row.quantity_difference = 0
    row.unit_cost = 0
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

const onSelectModernProduct = async (
  row,
  product,
  index,
  initialQty = 1,
  isBarcode = false,
  isExplicitMultiplier = false,
) => {
  if (!row || props.items[index] !== row) return

  if (!props.form.store_id) {
    toast.warning('عفواً، يجب تحديد مستودع الجرد والتسوية أولاً لشحن الأرصدة الدفترية.')
    return
  }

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

  // الدمج التلقائي يُطبق فقط للعملاء القدامى والأصناف غير الخاضعة للتشغيلات
  if (!itemUsesBatch) {
    const existingIndex = props.items.findIndex(
      (it, idx) =>
        idx !== index &&
        it.item_id === product.id &&
        String(it.item_unit_id) === String(defaultUnitId),
    )

    if (existingIndex !== -1) {
      const existingRow = props.items[existingIndex]
      existingRow.physical_quantity = (parseFloat(existingRow.physical_quantity) || 0) + addQty
      updateRowDifferences(existingRow)
      triggerRowFeedback(existingRow, true)

      // تصفير السطر الحالي ليبقى جاهزاً لقراءة الصنف التالي
      row.item_id = null
      row.item_id_display = ''
      row.item_name = ''
      row.available_units = []
      row.item_unit_id = null
      row.uses_batch_tracking = false
      row.available_batches = []
      row.is_new_batch_mode = false
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row.batch_base_book_qty = 0
      row._batchTouched = false
      row._expiryTouched = false
      row.book_quantity = 0
      row.physical_quantity = 0
      row.quantity_difference = 0
      row.unit_cost = 0

      activeDropdownIndex.value = null
      activeTargetInput.value = null
      searchResults.value = []
      dropdownItemRefs.value = []
      activeMultiplier.value = 1
      hasExplicitMultiplier.value = false
      isDropdownManuallyNavigated.value = false

      focusModernCell(index, 'name', true)
      return
    }
  }

  const availableBatches = itemUsesBatch
    ? props.buildMergedBatchesForItem(product.id, product.batches || [], null)
    : []
  const nextUnusedBatch = itemUsesBatch
    ? props.pickNextUnusedBatchForItem(product.id, availableBatches, index)
    : null

  // التحقق من وجود تشغيلات صفرية غير مستخدمة لتمكين المستخدم من اختيارها مباشرة عند الزيادة
  const usedBatchIds = new Set()
  if (itemUsesBatch) {
    props.items.forEach((r, idx) => {
      if (idx !== index && Number(r.item_id) === Number(product.id) && r.item_batch_id) {
        usedBatchIds.add(Number(r.item_batch_id))
      }
    })
  }
  const hasUnusedZeroBatch =
    itemUsesBatch &&
    !nextUnusedBatch &&
    availableBatches.some((b) => !usedBatchIds.has(Number(b.id)))

  // تسكين صنف جديد
  row.item_id = product.id
  row.item_id_display = `PRD-${product.id}`
  row.item_name = product.name || ''
  row.available_units = allowedUnits
  row.item_unit_id = defaultUnitId
  row.base_stock = parseFloat(
    product.current_stock !== undefined
      ? product.current_stock
      : product.stock !== undefined
        ? product.stock
        : 0,
  )
  row.unit_cost = defaultUnit?.cost || 0
  row.uses_batch_tracking = itemUsesBatch
  row.available_batches = availableBatches
  row._batchTouched = false
  row._expiryTouched = false

  if (itemUsesBatch) {
    if (nextUnusedBatch) {
      row.is_new_batch_mode = false
      row.item_batch_id = Number(nextUnusedBatch.id)
      row.batch_number = props.normalizeBatchNumber(nextUnusedBatch.batch_number)
      row.expiry_date = nextUnusedBatch.expiry_date
        ? String(nextUnusedBatch.expiry_date).substring(0, 10)
        : ''
      row.batch_base_book_qty = props.getBatchPreAdjustmentBaseQty(nextUnusedBatch)
      row.physical_quantity = isExplicitMultiplier ? addQty : props.computeRowBookQty(row)
    } else if (hasUnusedZeroBatch) {
      // توجد تشغيلات صفرية سابقة بالمستودع: نفتح القائمة ليختار المستخدم منها (للزيادة) أو يضيف تشغيلة جديدة
      row.is_new_batch_mode = false
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row.batch_base_book_qty = 0
      row.physical_quantity = isExplicitMultiplier ? addQty : 0
    } else {
      row.is_new_batch_mode = true
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row.batch_base_book_qty = 0
      row.physical_quantity = isExplicitMultiplier ? addQty : 0
    }
  } else {
    row.is_new_batch_mode = false
    row.item_batch_id = null
    row.batch_number = ''
    row.expiry_date = ''
    row.physical_quantity = addQty
  }

  updateRowDifferences(row)
  triggerRowFeedback(row, false)

  activeDropdownIndex.value = null
  activeTargetInput.value = null
  searchResults.value = []
  dropdownItemRefs.value = []
  activeMultiplier.value = 1
  hasExplicitMultiplier.value = false
  isDropdownManuallyNavigated.value = false

  if (itemUsesBatch) {
    await nextTick()
    if (row.is_new_batch_mode) {
      focusModernCell(index, 'batch_number', true)
      return
    }
    if (!row.item_batch_id) {
      focusModernCell(index, 'batch_select', true)
      return
    }
    if (isBarcode && isExplicitMultiplier) {
      const nextEmptyIndex = props.items.findIndex((r, idx) => idx > index && !r.item_id)
      if (nextEmptyIndex !== -1) {
        focusModernCell(nextEmptyIndex, 'name', true)
      } else {
        await handleAddNewLineWithFocus()
      }
      return
    }
    focusModernCell(index, 'qty', true)
    return
  }

  if (isBarcode) {
    const nextEmptyIndex = props.items.findIndex((r, idx) => idx > index && !r.item_id)
    if (nextEmptyIndex !== -1) {
      focusModernCell(nextEmptyIndex, 'name', true)
    } else {
      await handleAddNewLineWithFocus()
    }
  } else {
    focusModernCell(index, 'qty', true)
  }
}

const onModernUnitSelectChange = (row) => {
  props.syncUnitCostAndFields(row)
  updateRowDifferences(row)
}

// معالجات لوحة المفاتيح والأسهم
const handleModernNameKeydown = async (event, row, index) => {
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
        await onSelectModernProduct(
          row,
          selected,
          index,
          activeMultiplier.value,
          isBarcode,
          hasExplicitMultiplier.value,
        )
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
      focusModernCell(index, row.is_new_batch_mode ? 'batch_number' : 'qty', true)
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

const resolveVerticalTargetCol = (targetRow, preferredColKey) => {
  if (!targetRow?.item_id) return 'name'
  const order = getRowColumnsOrder(targetRow)
  if (order.includes(preferredColKey)) {
    return preferredColKey
  }
  return 'qty'
}

const handleModernGenericKeydown = (event, row, index, colKey) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'Enter') {
    event.preventDefault()

    if (colKey === 'batch_number') {
      row._batchTouched = true
      row.batch_number = props.normalizeBatchNumber(row.batch_number)
      if (props.tryAutoLinkExistingBatch(row)) {
        focusModernCell(index, 'qty', true)
        return
      }
    } else if (colKey === 'expiry') {
      const ok = commitNewBatchExpiry(row)
      if (!ok && String(row.expiry_date ?? '').trim() !== '') {
        return
      }
    } else if (colKey === 'diff') {
      commitDiffInput(row)
    }

    // عند الضغط على Enter من الكمية الفعلية أو الفارق، ننتقل مباشرة للسطر التالي للحفاظ على سرعة الجرد
    if (colKey === 'qty' || colKey === 'diff') {
      if (index < props.items.length - 1) {
        focusModernCell(index + 1, 'name', true)
      } else {
        handleAddNewLineWithFocus()
      }
      return
    }

    const order = getRowColumnsOrder(row)
    const currentIdx = order.indexOf(colKey)
    if (currentIdx < order.length - 1) {
      focusModernCell(index, order[currentIdx + 1], true)
    } else {
      if (index < props.items.length - 1) {
        focusModernCell(index + 1, 'name', true)
      } else {
        handleAddNewLineWithFocus()
      }
    }
    return
  }

  if (event.key === 'ArrowDown') {
    if (event.target?.tagName === 'SELECT') return
    event.preventDefault()
    if (colKey === 'diff') {
      commitDiffInput(row)
    }
    if (index < props.items.length - 1) {
      const nextRow = props.items[index + 1]
      focusModernCell(index + 1, resolveVerticalTargetCol(nextRow, colKey), true)
    } else {
      handleAddNewLineWithFocus()
    }
    return
  }

  if (event.key === 'ArrowUp') {
    if (event.target?.tagName === 'SELECT') return
    if (index > 0) {
      event.preventDefault()
      if (colKey === 'diff') {
        commitDiffInput(row)
      }
      const prevRow = props.items[index - 1]
      focusModernCell(index - 1, resolveVerticalTargetCol(prevRow, colKey), true)
    }
    return
  }

  const el = event.target
  if (event.key === 'ArrowLeft') {
    if (isTextFullySelected(el) || isCursorAtEnd(el) || el.tagName === 'SELECT') {
      event.preventDefault()
      if (colKey === 'batch_number') {
        row._batchTouched = true
        row.batch_number = props.normalizeBatchNumber(row.batch_number)
        props.tryAutoLinkExistingBatch(row)
      } else if (colKey === 'expiry') {
        commitNewBatchExpiry(row)
      } else if (colKey === 'diff') {
        commitDiffInput(row)
      }
      navigateModernHorizontal(index, colKey, 1)
    }
    return
  }

  if (event.key === 'ArrowRight') {
    if (isTextFullySelected(el) || isCursorAtStart(el) || el.tagName === 'SELECT') {
      event.preventDefault()
      if (colKey === 'batch_number') {
        row._batchTouched = true
        row.batch_number = props.normalizeBatchNumber(row.batch_number)
        props.tryAutoLinkExistingBatch(row)
      } else if (colKey === 'expiry') {
        commitNewBatchExpiry(row)
      } else if (colKey === 'diff') {
        commitDiffInput(row)
      }
      navigateModernHorizontal(index, colKey, -1)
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
  <div ref="tableWrapperRef" class="p-0 bg-transparent space-y-2.5 font-sans text-right" dir="rtl">
    <!-- رسائل التحقق العامة للأصناف -->
    <p
      v-if="getValidationError('items')"
      class="p-2.5 bg-danger/10 text-danger rounded-lg text-xs font-bold border border-danger/30 shadow-sm"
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
                :class="isBatchesEnabled ? 'min-w-[220px]' : 'min-w-[270px]'"
              >
                <span class="inline-flex items-center gap-2">
                  <span
                    class="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/25 inline-block"
                  ></span>
                  بيان الصنف أو مسح الباركود
                </span>
              </th>
              <th
                class="px-3 py-2.5 min-w-[115px] w-32 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                وحدة الجرد
              </th>

              <!-- عمود التشغيلة الجردي (يظهر حصراً عند تفعيل نظام الباتشات) -->
              <th
                v-if="isBatchesEnabled"
                class="px-3 py-2.5 min-w-[245px] w-64 text-center font-black text-sky-300 dark:text-sky-700"
              >
                التشغيلة والصلاحية
              </th>

              <th
                class="px-3 py-2.5 min-w-[95px] w-24 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                {{ isBatchesEnabled ? 'دفتري التشغيلة' : 'الكمية الدفترية' }}
              </th>
              <th
                class="px-3 py-2.5 min-w-[140px] w-36 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                الكمية الفعلية
              </th>
              <th
                class="px-3 py-2.5 min-w-[155px] w-40 text-center font-black text-primary-light dark:text-primary-dark text-[13px]"
                title="يمكنك إدخال الفارق مباشرةً (+ للزيادة أو - للنقصان)"
              >
                الفارق (± زيادة/نقص)
              </th>
              <th
                class="px-3 py-2.5 min-w-[95px] w-24 text-center font-bold text-slate-300 dark:text-slate-700"
              >
                تكلفة الوحدة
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
              <!-- 1. التسلسل والشارة -->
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

              <!-- 2. بيان الصنف ومسح الباركود المباشر -->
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

              <!-- 3. وحدة الجرد -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <div class="relative inline-flex items-center justify-center h-9 max-w-full">
                    <select
                      :ref="(el) => setCellRef(el, index, 'unit')"
                      v-model="row.item_unit_id"
                      @focus="handleFieldFocus($event)"
                      @change="onModernUnitSelectChange(row)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'unit')"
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
                    {{ getValidationError(`items.${index}.item_unit_id`) }}
                  </p>
                </template>
                <span v-else class="text-text-muted/35 font-mono select-none">—</span>
              </td>

              <!-- 3.5. خلية التشغيلة والصلاحية الجردية (تظهر حصراً عند تفعيل الباتشات) -->
              <td v-if="isBatchesEnabled" class="px-2.5 py-2 align-middle">
                <template v-if="row.item_id">
                  <!-- حالة الصنف المستثنى من تتبع التشغيلات -->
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

                  <!-- الصنف الخاضع للتشغيلات: اختيار تشغيلة قائمة (متاحة أو صفرية) أو إنشاء تشغيلة جديدة -->
                  <div v-else class="space-y-1.5">
                    <div class="relative w-full h-9 flex items-center">
                      <select
                        :ref="(el) => setCellRef(el, index, 'batch_select')"
                        :value="getRowBatchSelectValue(row)"
                        @focus="handleFieldFocus($event)"
                        @change="onBatchSelectDropdownChange(row, index, $event)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'batch_select')"
                        :class="[
                          'invoice-pill-editable w-full h-9 pr-2.5 pl-6 border rounded-xl text-[11px] font-mono font-bold text-text-primary outline-none appearance-none cursor-pointer transition-all',
                          getValidationError(`items.${index}.item_batch_id`) ||
                          isRowBatchDuplicate(index)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : !row.is_new_batch_mode &&
                                getSelectedBatchExpiryStatus(row) === 'expired'
                              ? '!border-danger/60 !bg-danger/5'
                              : !row.is_new_batch_mode &&
                                  getSelectedBatchExpiryStatus(row) === 'expiring_soon'
                                ? '!border-warning/60 !bg-warning/5'
                                : row.is_new_batch_mode
                                  ? '!border-success/60 !bg-success/5'
                                  : '',
                        ]"
                      >
                        <option value="" class="bg-surface-section text-text-muted font-sans">
                          اختر التشغيلة...
                        </option>
                        <option
                          v-for="batch in row.available_batches"
                          :key="batch.id"
                          :value="String(batch.id)"
                          class="bg-surface-section text-text-primary font-mono"
                        >
                          {{ formatBatchOptionLabel(batch, row) }}
                        </option>
                        <option
                          value="__NEW__"
                          class="bg-surface-section text-success font-sans font-bold"
                        >
                          + تشغيلة جديدة (فائض / رصيد افتتاحي)
                        </option>
                      </select>
                      <span
                        class="absolute left-2 inset-y-0 flex items-center text-text-muted pointer-events-none text-[8px]"
                      >
                        ▼
                      </span>
                    </div>

                    <!-- حقول التشغيلة الجديدة الذكية (LOT + MM/YY) -->
                    <div v-if="row.is_new_batch_mode" class="flex items-center gap-1">
                      <input
                        :ref="(el) => setCellRef(el, index, 'batch_number')"
                        type="text"
                        dir="ltr"
                        v-model="row.batch_number"
                        @focus="handleFieldFocus($event)"
                        @blur="onNewBatchNumberBlur(row)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'batch_number')"
                        placeholder="LOT / رقم الباتش"
                        title="رقم التشغيلة الجديدة"
                        :class="[
                          'invoice-pill-editable w-[52%] h-7 px-1.5 text-center font-mono font-bold text-[11px] uppercase border rounded-lg text-text-primary outline-none transition-all placeholder:normal-case placeholder:font-sans placeholder:text-[10px]',
                          getValidationError(`items.${index}.batch_number`) ||
                          isRowBatchDuplicate(index) ||
                          (row._batchTouched && !normalizeBatchNumber(row.batch_number))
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
                        @blur="onNewBatchExpiryBlur(row)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'expiry')"
                        placeholder="MM/YY"
                        title="تاريخ الصلاحية: اكتب مثلاً 08/28 أو 08/2028 أو 2028-08-31"
                        :class="[
                          'invoice-pill-editable w-[48%] h-7 px-1 text-center font-mono font-bold text-[10px] border rounded-lg text-text-primary outline-none transition-all placeholder:text-[10px]',
                          getValidationError(`items.${index}.expiry_date`) ||
                          isRowBatchDuplicate(index) ||
                          getNewBatchExpiryHint(row, index)?.tone === 'danger'
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : getNewBatchExpiryHint(row, index)?.tone === 'warning'
                              ? '!border-warning !bg-warning/10 !text-warning'
                              : '',
                        ]"
                      />
                    </div>

                    <!-- شريط الحالة والإجراءات السريعة (مطابقة / تصفير / إتلاف المنتهي) -->
                    <div
                      v-else-if="row.item_batch_id"
                      class="flex items-center justify-between gap-1 px-1 flex-wrap"
                    >
                      <span
                        v-if="getSelectedBatchExpiryStatus(row) === 'expired'"
                        class="text-[10px] font-bold text-danger"
                      >
                        تشغيلة منتهية الصلاحية
                      </span>
                      <span
                        v-else-if="getSelectedBatchExpiryStatus(row) === 'expiring_soon'"
                        class="text-[10px] font-bold text-warning"
                      >
                        قريبة الانتهاء
                      </span>
                      <span
                        v-else-if="parseFloat(row.book_quantity) <= 0.0001"
                        class="text-[10px] font-bold text-info"
                      >
                        رصيد صفر (متاحة للزيادة)
                      </span>
                      <span v-else class="text-[10px] font-medium text-text-muted">
                        تشغيلة صالحة
                      </span>

                      <div class="flex items-center gap-1">
                        <button
                          v-if="canQuickMatchBookRow(row)"
                          type="button"
                          tabindex="-1"
                          @click="handleQuickMatchBook(row)"
                          class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-info/10 text-info border border-info/30 hover:bg-info hover:text-white transition-colors cursor-pointer"
                          title="إرجاع الكمية الفعلية لمطابقة الرصيد الدفتري وإلغاء الفارق"
                        >
                          مطابقة
                        </button>

                        <button
                          v-if="canQuickZeroOutRow(row)"
                          type="button"
                          tabindex="-1"
                          @click="handleQuickZeroOut(row)"
                          class="px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer"
                          :class="
                            getSelectedBatchExpiryStatus(row) === 'expired'
                              ? 'bg-danger text-white hover:bg-danger/90 shadow-2xs'
                              : 'bg-surface-ground text-text-secondary border border-surface-border hover:bg-danger/10 hover:text-danger hover:border-danger/35'
                          "
                          :title="
                            getSelectedBatchExpiryStatus(row) === 'expired'
                              ? 'تصفير وإتلاف كامل رصيد هذه التشغيلة المنتهية الصلاحية'
                              : 'ضبط الكمية الفعلية على صفر لتصفير رصيد هذه التشغيلة'
                          "
                        >
                          {{
                            getSelectedBatchExpiryStatus(row) === 'expired'
                              ? 'إتلاف المنتهي'
                              : 'تصفير'
                          }}
                        </button>
                      </div>
                    </div>

                    <!-- رسائل التحقق والتكرار -->
                    <p
                      v-if="
                        getValidationError(`items.${index}.item_batch_id`) ||
                        getValidationError(`items.${index}.batch_number`) ||
                        isRowBatchDuplicate(index)
                      "
                      class="text-danger text-[10px] font-bold text-center leading-tight"
                    >
                      {{
                        getValidationError(`items.${index}.item_batch_id`) ||
                        getValidationError(`items.${index}.batch_number`) ||
                        'تم تكرار نفس التشغيلة في أكثر من سطر'
                      }}
                    </p>

                    <p
                      v-else-if="row.is_new_batch_mode && getNewBatchExpiryHint(row, index)"
                      class="text-[10px] font-bold text-center leading-tight"
                      :class="
                        getNewBatchExpiryHint(row, index).tone === 'danger'
                          ? 'text-danger'
                          : 'text-warning'
                      "
                    >
                      {{ getNewBatchExpiryHint(row, index).text }}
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

              <!-- 4. الكمية الدفترية (أو دفتري التشغيلة المختارة) -->
              <td class="px-3 py-2 text-center align-middle select-none">
                <div class="h-9 flex items-center justify-center">
                  <span
                    v-if="row.item_id"
                    :title="
                      isBatchesEnabled && getRowUsesBatchTracking(row)
                        ? row.is_new_batch_mode
                          ? 'تشغيلة جديدة — الرصيد الدفتري صفر'
                          : 'الرصيد الدفتري للتشغيلة المختارة بوحدة الجرد'
                        : 'الرصيد الدفتري للصنف بالمستودع'
                    "
                    class="font-mono font-bold text-xs px-2.5 py-1 rounded-lg min-w-[68px]"
                    :class="
                      isBatchesEnabled && getRowUsesBatchTracking(row) && row.is_new_batch_mode
                        ? 'bg-success/10 text-success border border-success/25'
                        : 'text-text-secondary bg-surface-ground/80'
                    "
                  >
                    {{ formatSmartNumber(row.book_quantity) }}
                  </span>
                  <span v-else class="text-text-muted/35 font-mono">—</span>
                </div>
              </td>

              <!-- 5. الكمية الفعلية الجردية مع أزرار الزيادة والنقصان السريعة (- / +) -->
              <td class="px-2.5 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center gap-1">
                    <button
                      type="button"
                      tabindex="-1"
                      :disabled="(parseFloat(row.physical_quantity) || 0) <= 0"
                      @click="handleQuickStepQty(row, -1)"
                      class="w-7 h-9 shrink-0 rounded-lg border border-surface-border bg-surface-ground/80 text-text-secondary hover:bg-danger/10 hover:text-danger hover:border-danger/40 disabled:opacity-35 disabled:cursor-not-allowed font-mono font-black text-sm flex items-center justify-center transition-colors cursor-pointer"
                      title="إنقاص الكمية الفعلية بمقدار 1 (عجز / نقص)"
                    >
                      −
                    </button>

                    <input
                      :ref="(el) => setCellRef(el, index, 'qty')"
                      type="text"
                      inputmode="decimal"
                      :value="getQtyDisplayValue(row, index)"
                      @focus="onModernQtyFocus(index, $event)"
                      @blur="onModernQtyBlur(row)"
                      @input="onModernQuantityChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'qty')"
                      placeholder="0"
                      :class="[
                        'invoice-pill-editable w-full min-w-[58px] h-9 px-1.5 text-center font-mono font-black text-sm border rounded-xl text-text-primary outline-none transition-all',
                        { 'animate-qty-pop !border-primary !text-primary': row._popping },
                        isRowPhysicalInvalid(row) ||
                        getValidationError(`items.${index}.physical_quantity`)
                          ? '!border-danger !bg-danger/10 !text-danger'
                          : '',
                      ]"
                    />

                    <button
                      type="button"
                      tabindex="-1"
                      @click="handleQuickStepQty(row, 1)"
                      class="w-7 h-9 shrink-0 rounded-lg border border-surface-border bg-surface-ground/80 text-text-secondary hover:bg-success/10 hover:text-success hover:border-success/40 font-mono font-black text-sm flex items-center justify-center transition-colors cursor-pointer"
                      title="زيادة الكمية الفعلية بمقدار 1 (فائض / زيادة)"
                    >
                      +
                    </button>
                  </div>

                  <p
                    v-if="
                      getValidationError(`items.${index}.physical_quantity`) ||
                      isRowPhysicalInvalid(row)
                    "
                    class="text-danger text-[10px] font-bold mt-1 text-center"
                  >
                    {{
                      getValidationError(`items.${index}.physical_quantity`) ||
                      'لا يمكن أن تكون سالبة'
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

              <!-- 6. الفارق الجردي التفاعلي (يدعم الكتابة المباشرة: +5 للزيادة أو -3 للنقصان) -->
              <td class="px-2.5 py-2 text-center align-middle">
                <div class="h-9 flex items-center justify-center">
                  <template v-if="row.item_id">
                    <div
                      :class="[
                        'w-full h-9 px-1.5 rounded-xl border flex items-center justify-between gap-1 shadow-2xs transition-all focus-within:ring-2',
                        { 'animate-qty-pop': row._popping },
                        row.quantity_difference > 0
                          ? 'bg-success/10 border-success/35 text-success focus-within:ring-success/25'
                          : row.quantity_difference < 0
                            ? 'bg-danger/10 border-danger/35 text-danger focus-within:ring-danger/25'
                            : 'bg-surface-ground/80 border-surface-border/70 text-text-muted focus-within:border-primary/60 focus-within:ring-primary/20',
                      ]"
                      title="أدخل الفارق مباشرة بدون حساب ذهني: مثلاً +5 للزيادة أو -3 للنقصان"
                    >
                      <input
                        :ref="(el) => setCellRef(el, index, 'diff')"
                        type="text"
                        dir="ltr"
                        inputmode="decimal"
                        :value="getDiffDisplayValue(row, index)"
                        @focus="onDiffFocus(row, index, $event)"
                        @blur="onDiffBlur(row)"
                        @input="onDiffInput(row, $event)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'diff')"
                        placeholder="±0"
                        class="w-full min-w-[52px] h-full bg-transparent text-center font-mono font-black text-xs outline-none placeholder:text-text-muted/60"
                      />
                      <span
                        class="shrink-0 text-[10px] font-black px-1.5 py-0.5 rounded-md select-none"
                        :class="
                          row.quantity_difference > 0
                            ? 'bg-success/15 text-success'
                            : row.quantity_difference < 0
                              ? 'bg-danger/15 text-danger'
                              : 'bg-surface-card/70 text-text-muted'
                        "
                      >
                        {{
                          row.quantity_difference > 0
                            ? 'فائض'
                            : row.quantity_difference < 0
                              ? 'عجز'
                              : 'مطابق'
                        }}
                      </span>
                    </div>
                  </template>
                  <span v-else class="text-text-muted/35 font-mono select-none">—</span>
                </div>
              </td>

              <!-- 7. تكلفة الوحدة -->
              <td class="px-3 py-2 text-center align-middle select-none">
                <div class="h-9 flex items-center justify-center">
                  <span
                    v-if="row.item_id"
                    class="font-mono font-bold text-xs px-2.5 py-1 rounded-lg text-text-secondary bg-surface-ground/80"
                  >
                    {{ formatSmartNumber(row.unit_cost) }}
                  </span>
                  <span v-else class="text-text-muted/35 font-mono">—</span>
                </div>
              </td>

              <!-- 8. إجراءات السطر (إضافة التشغيلة التالية لنفس الصنف + حذف السطر) -->
              <td class="px-2 py-2 text-center align-middle">
                <div class="h-9 flex items-center justify-center gap-1">
                  <button
                    v-if="isBatchesEnabled && row.item_id && getRowUsesBatchTracking(row)"
                    type="button"
                    tabindex="-1"
                    @click="handleDuplicateBatchRow(index)"
                    class="p-1.5 text-info hover:text-white hover:bg-info rounded-xl transition-colors cursor-pointer"
                    title="إضافة تشغيلة أخرى لنفس الصنف (Alt + B)"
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
                لم تسجل أي أصناف جردية بعد. انقر على الزر أدناه لإضافة سطر فحص جديد.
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
            تلميح: اكتب الفارق مباشرةً (مثل
            <kbd
              class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
              >+5</kbd
            >
            للزيادة أو
            <kbd
              class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
              >-3</kbd
            >
            للنقصان)
            <template v-if="isBatchesEnabled">
              • و
              <kbd
                class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
                >Alt+B</kbd
              >
              لتشغيلة أخرى لنفس الصنف
            </template>
          </span>
          <span
            class="px-2.5 py-1 rounded-lg bg-surface-card border border-surface-border font-mono shadow-2xs"
          >
            الأصناف الجردية:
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
              hasExplicitMultiplier,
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
                v-if="hasExplicitMultiplier && activeMultiplier > 0"
                class="text-[9px] bg-warning/15 text-warning px-1.5 py-0.5 rounded font-mono font-black border border-warning/30"
              >
                × {{ activeMultiplier }}
              </span>

              <!-- شارات التشغيلات والصلاحية في البحث الجردي (تظهر حصراً عند تفعيل الباتشات) -->
              <template v-if="isBatchesEnabled && product._uses_batch">
                <span
                  v-if="product._batches_count > 0"
                  class="text-[9px] bg-info/15 text-info px-1.5 py-0.5 rounded font-mono font-bold border border-info/25"
                >
                  تشغيلات: {{ product._batches_count }}
                </span>
                <span
                  v-else-if="product._zero_batches_count > 0"
                  class="text-[9px] bg-surface-ground text-text-secondary px-1.5 py-0.5 rounded font-sans font-bold border border-surface-border"
                >
                  تشغيلات صفرية: {{ product._zero_batches_count }}
                </span>
                <span
                  v-else
                  class="text-[9px] bg-surface-ground text-text-muted px-1.5 py-0.5 rounded font-sans font-bold border border-surface-border"
                >
                  بدون تشغيلات قائمة
                </span>
                <span
                  v-if="product._expired_stock > 0.0001"
                  class="text-[9px] bg-danger/15 text-danger px-1.5 py-0.5 rounded font-mono font-bold border border-danger/30"
                >
                  منتهي: {{ formatSmartNumber(product._expired_stock) }}
                </span>
                <span
                  v-else-if="product._nearest_expiry"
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
              <span class="font-sans font-bold text-info">
                الرصيد الدفتري:
                {{
                  prefersLargestUnit
                    ? formatDropdownStock(product)
                    : formatSmartNumber(product.current_stock ?? product.stock ?? 0)
                }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-3 pl-1">
            <span
              v-if="getDefaultUnit(product)?.cost"
              class="text-xs font-mono font-bold text-primary whitespace-nowrap"
              title="تكلفة الوحدة"
            >
              ت: {{ formatSmartNumber(getDefaultUnit(product).cost) }}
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
