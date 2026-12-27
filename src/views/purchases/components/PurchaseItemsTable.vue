<!--src/views/purchases/components/PurchaseItemsTable.vue-->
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
  globalProfitMargin: { type: [Number, String], default: null },
  applyGlobalProfitMargin: { type: Function, required: true },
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
  getRowUsesBatchTracking: { type: Function, default: () => false },
  getSelectedBatchForRow: { type: Function, default: () => null },
  getRowBatchAvailableStock: { type: Function, default: () => null },
  isRowQuantityInvalid: { type: Function, default: () => false },
  isRowMarginInvalid: { type: Function, default: () => false },
  isRowBatchNumberInvalid: { type: Function, default: () => false },
  isRowExpiryInvalid: { type: Function, default: () => false },
  isRowBatchDuplicate: { type: Function, default: () => false },
  isRowReturnQtyExceedingBatch: { type: Function, default: () => false },
  handleBatchSelectionChange: { type: Function, default: () => {} },
  duplicateRowForNewBatch: { type: Function, default: () => -1 },
  isReadOnly: { type: Boolean, default: false },
  formatNumber: { type: Function, required: true },
  unformatNumber: { type: Function, required: true },
  handleForeignUnitCostInput: { type: Function, required: true },
  handleUnitCostInput: { type: Function, required: true },
  handleSellingPriceInput: { type: Function, required: true },
  removeRow: { type: Function, required: true },
  triggerAddNewEmptyLine: { type: Function, required: true },
  handleGlobalItemSelect: { type: Function, default: () => {} },
  syncUnitCostPrice: { type: Function, required: true },
})

const emit = defineEmits(['update:globalProfitMargin'])

const itemStore = useItemStore()
const storeStore = useStoreStore()
const toast = useToast()
const tableWrapperRef = ref(null)

const isWholesaleStore = computed(() => {
  const matched = resolveStoreById(storeStore.stores, props.form?.store_id)
  if (matched) return Boolean(matched.wholesale_only)
  const first = itemStore.items?.[0]
  return Boolean(first?.store_wholesale_only)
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

const applyRoundingRule = (price, rule = 'none') => {
  const numericPrice = parseFloat(price) || 0
  if (numericPrice <= 0) return 0

  switch (rule) {
    case 'nearest_50':
      return Math.round(numericPrice / 50) * 50
    case 'nearest_100':
      return Math.round(numericPrice / 100) * 100
    case 'nearest_500':
      return Math.round(numericPrice / 500) * 500
    case 'psychological_90': {
      const base = 100
      const ending = 90
      if (numericPrice <= ending) return ending
      const remainder = numericPrice % base
      const baseFloor = Math.floor(numericPrice / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    case 'psychological_900': {
      const base = 1000
      const ending = 900
      if (numericPrice <= ending) return ending
      const remainder = numericPrice % base
      const baseFloor = Math.floor(numericPrice / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    default:
      return parseFloat(numericPrice.toFixed(4))
  }
}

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
          : item.stock !== undefined
            ? `${item.stock}`
            : '0',
      all_barcodes: allBarcodes,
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

const updateRowTotal = (row) => {
  const q = parseFloat(row.quantity) || 0
  const c = parseFloat(row.unit_cost) || 0
  row.grand_total = parseFloat((q * c).toFixed(4))
}

const getRowAvailableStock = (row) => {
  if (row.base_stock === null || row.base_stock === undefined) return 0
  const matchedUnit = row.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
  const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) || 1 : 1
  return parseFloat((row.base_stock / factor).toFixed(2))
}

const getRowMinAllowedPrice = (row) => {
  const cost = parseFloat(row?.unit_cost) || 0
  if (
    cost <= 0 ||
    row?.min_margin_percentage === null ||
    row?.min_margin_percentage === '' ||
    row?.min_margin_percentage === undefined
  ) {
    return 0
  }
  const minMargin = parseFloat(row.min_margin_percentage) || 0
  if (minMargin <= 0) return 0
  return parseFloat((cost * (1 + minMargin / 100)).toFixed(2))
}

const isReturnMode = computed(() => props.form.invoice_type === 'return')

const getDisplayStockForRow = (row) => {
  if (
    props.isBatchesEnabled &&
    isReturnMode.value &&
    props.getRowUsesBatchTracking(row) &&
    row.item_batch_id
  ) {
    const batchStock = props.getRowBatchAvailableStock(row)
    if (batchStock !== null) {
      return batchStock
    }
  }
  return getRowAvailableStock(row)
}

const getBatchQtyInRowUnit = (batch, row) => {
  const baseQty = parseFloat(batch?.current_quantity) || 0
  const matchedUnit = row?.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
  const factor =
    matchedUnit && parseFloat(matchedUnit.conversion_factor) > 0
      ? parseFloat(matchedUnit.conversion_factor)
      : 1
  return parseFloat((baseQty / factor).toFixed(4))
}

const formatBatchOptionLabel = (batch, row) => {
  const expiryStr = batch?.expiry_date ? String(batch.expiry_date).substring(0, 10) : '-'
  const qtyInUnit = getBatchQtyInRowUnit(batch, row)
  const status = props.getExpiryStatus(batch?.expiry_date)
  const statusTag =
    status === 'expired' ? ' [منتهية]' : status === 'expiring_soon' ? ' [قريبة]' : ''
  return `${batch.batch_number} | ${expiryStr} | متاح: ${formatSmartNumber(qtyInUnit)}${statusTag}`
}

const resolveProductUsesBatch = (product) => {
  if (!props.isBatchesEnabled || !product) return false
  if (typeof product.uses_batch_tracking === 'boolean') {
    return product.uses_batch_tracking
  }
  if (product.item_type === 'service' || product.is_composite) {
    return false
  }
  if (product.track_batches === false || product.track_batches === 0) {
    return false
  }
  return true
}

// ----------------------------------------------------
// 2. دوال وإجراءات البحث السطري والباركود السريع والتنقل
// ----------------------------------------------------
const cellRefs = ref({})
const dropdownItemRefs = ref([])
const activeTargetInput = ref(null)

const activeQtyIndex = ref(null)
const activeForeignCostIndex = ref(null)
const activeCostIndex = ref(null)
const activeMarginIndex = ref(null)
const activeMinMarginIndex = ref(null)
const activePriceIndex = ref(null)
const activeMultiplier = ref(1)
const isDropdownManuallyNavigated = ref(false)

/**
 * ترتيب أعمدة التنقل بلوحة المفاتيح ديناميكياً لكل سطر:
 * - عند تعطيل التشغيلات: نفس الترتيب القديم حرفياً.
 * - عند تفعيل التشغيلات: يمر بعد الكمية مباشرة بـ (التشغيلة + الصلاحية) في الشراء أو (قائمة التشغيلات) في المرتجع،
 *   ويتخطى الخلية تلقائياً للأصناف المستثناة من التتبع.
 */
const getRowColumnsOrder = (row) => {
  const hasCurrency = Boolean(props.form.currency_id)

  if (!props.isBatchesEnabled) {
    return hasCurrency
      ? ['name', 'unit', 'qty', 'foreign_cost', 'cost', 'margin', 'min_margin', 'price', 'expiry']
      : ['name', 'unit', 'qty', 'cost', 'margin', 'min_margin', 'price', 'expiry']
  }

  const usesBatch = row ? props.getRowUsesBatchTracking(row) : false
  const batchCols = usesBatch
    ? isReturnMode.value
      ? ['batch_select']
      : ['batch_number', 'expiry']
    : []

  return hasCurrency
    ? ['name', 'unit', 'qty', ...batchCols, 'foreign_cost', 'cost', 'margin', 'min_margin', 'price']
    : ['name', 'unit', 'qty', ...batchCols, 'cost', 'margin', 'min_margin', 'price']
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
  if (props.isReadOnly) return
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
  if (props.isReadOnly) return
  handleFieldFocus(event)
  openSearchDropdown(index, event)
}

// دوال إدارة التركيز والتطبيع الآمن لحقول التشغيلة والصلاحية الذكية
const onBatchNumberBlur = (row) => {
  row._batchTouched = true
  row.batch_number = props.normalizeBatchNumber(row.batch_number)
}

const commitSmartExpiry = (row) => {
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

const onSmartExpiryBlur = (row) => {
  commitSmartExpiry(row)
}

const getRowExpiryUiStatus = (row) => {
  if (!props.isBatchesEnabled || !row?.expiry_date) return null
  return props.getExpiryStatus(row.expiry_date)
}

const showBatchNumberError = (row, index) => {
  if (props.getValidationError(`items.${index}.batch_number`)) return true
  if (props.isRowBatchDuplicate(index)) return true
  return Boolean(row._batchTouched && props.isRowBatchNumberInvalid(row))
}

const showSmartExpiryError = (row, index) => {
  if (props.getValidationError(`items.${index}.expiry_date`)) return true
  if (props.isRowBatchDuplicate(index)) return true
  return Boolean(row._expiryTouched && props.isRowExpiryInvalid(row))
}

const getSmartExpiryHint = (row, index) => {
  const serverErr = props.getValidationError(`items.${index}.expiry_date`)
  if (serverErr) return { text: serverErr, tone: 'danger' }

  const raw = String(row.expiry_date ?? '').trim()
  if (row._expiryTouched && !raw) {
    return { text: 'تاريخ الصلاحية مطلوب', tone: 'danger' }
  }

  if (raw) {
    const status = getRowExpiryUiStatus(row)
    if (status === 'invalid') {
      return { text: 'صيغة غير صالحة (مثال: 08/28)', tone: 'danger' }
    }
    if (status === 'expired') {
      return { text: 'تنبيه: تشغيلة منتهية الصلاحية', tone: 'danger' }
    }
    if (status === 'expiring_soon') {
      return { text: `قريبة الانتهاء (خلال ${props.expiryWarningDays} يوم)`, tone: 'warning' }
    }
  }

  return null
}

// دوال إدارة التركيز الآمنة للحقول الرقمية
const onModernQtyFocus = (index, event) => {
  if (props.isReadOnly) return
  activeQtyIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernQtyBlur = (row) => {
  activeQtyIndex.value = null
  const parsed = parseFloat(row.quantity)
  row.quantity = isNaN(parsed) || parsed < 0 ? 0 : parsed
  updateRowTotal(row)
}

const onModernForeignCostFocus = (index, event) => {
  if (props.isReadOnly) return
  activeForeignCostIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernCostFocus = (index, event) => {
  if (props.isReadOnly) return
  activeCostIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernMarginFocus = (index, event) => {
  if (props.isReadOnly) return
  activeMarginIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernMinMarginFocus = (index, event) => {
  if (props.isReadOnly) return
  activeMinMarginIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

const onModernMinMarginBlur = (row) => {
  activeMinMarginIndex.value = null
  if (
    row.min_margin_percentage === '' ||
    row.min_margin_percentage === null ||
    row.min_margin_percentage === undefined
  ) {
    row.min_margin_percentage = null
    return
  }
  const parsed = parseFloat(row.min_margin_percentage)
  row.min_margin_percentage = isNaN(parsed) || parsed < 0 ? 0 : parsed
}

const onModernPriceFocus = (index, event) => {
  if (props.isReadOnly) return
  activePriceIndex.value = index
  nextTick(() => {
    handleFieldFocus(event)
  })
}

// دوال عرض القيم في الحقول
const getQtyDisplayValue = (row, index) => {
  if (activeQtyIndex.value === index) {
    return row.quantity === null || row.quantity === undefined ? '' : row.quantity
  }
  return formatSmartNumber(row.quantity)
}

const getForeignCostDisplayValue = (row, index) => {
  if (activeForeignCostIndex.value === index) {
    return row.foreign_unit_cost || ''
  }
  return row.foreign_unit_cost !== null && row.foreign_unit_cost !== ''
    ? formatSmartNumber(row.foreign_unit_cost)
    : ''
}

const getCostDisplayValue = (row, index) => {
  if (activeCostIndex.value === index) {
    return row.unit_cost === 0 || row.unit_cost === null ? '' : row.unit_cost
  }
  return formatSmartNumber(row.unit_cost)
}

const getMarginDisplayValue = (row, index) => {
  if (activeMarginIndex.value === index) {
    return row.profit_margin === 0 || row.profit_margin === null ? '' : row.profit_margin
  }
  return formatSmartNumber(row.profit_margin)
}

const getMinMarginDisplayValue = (row, index) => {
  if (activeMinMarginIndex.value === index) {
    return row.min_margin_percentage === null || row.min_margin_percentage === undefined
      ? ''
      : row.min_margin_percentage
  }
  return row.min_margin_percentage !== null &&
    row.min_margin_percentage !== '' &&
    row.min_margin_percentage !== undefined
    ? formatSmartNumber(row.min_margin_percentage)
    : ''
}

const getPriceDisplayValue = (row, index) => {
  if (activePriceIndex.value === index) {
    return row.selling_price === 0 || row.selling_price === null ? '' : row.selling_price
  }
  return formatSmartNumber(row.selling_price)
}

// معالجات تغيير القيم (مع منع القيم السالبة ودعم الكسور العشرية في الكمية)
const onModernQuantityChange = (row, event) => {
  const cleaned = event.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
  if (event.target.value !== cleaned) {
    event.target.value = cleaned
  }

  if (cleaned === '') {
    row.quantity = ''
  } else if (cleaned.endsWith('.') || cleaned === '0') {
    row.quantity = cleaned
  } else {
    row.quantity = Number(cleaned)
  }

  updateRowTotal(row)
}

const onModernForeignCostChange = (row, event) => {
  props.handleForeignUnitCostInput(row, event.target.value)
  updateRowTotal(row)
}

const onModernUnitCostChange = (row, event) => {
  props.handleUnitCostInput(row, event.target.value)
  updateRowTotal(row)
}

const onModernMarginChange = (row, event) => {
  const val = event.target.value.replace(/[^0-9.-]/g, '')
  row.profit_margin = val === '' ? 0 : Number(val)
  const cost = parseFloat(row.unit_cost) || 0
  if (cost > 0) {
    row.selling_price = applyRoundingRule(
      cost * (1 + row.profit_margin / 100),
      row.rounding_rule || 'none',
    )
  }
}

const onModernMinMarginChange = (row, event) => {
  const cleaned = event.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
  if (event.target.value !== cleaned) {
    event.target.value = cleaned
  }

  if (cleaned === '') {
    row.min_margin_percentage = null
  } else if (cleaned.endsWith('.')) {
    row.min_margin_percentage = cleaned
  } else {
    row.min_margin_percentage = Number(cleaned)
  }
}

const onModernSellingPriceChange = (row, event) => {
  props.handleSellingPriceInput(row, event.target.value)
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

const getLastColumnKeyForRow = (row) => {
  if (!row?.item_id) return 'name'
  const order = getRowColumnsOrder(row)
  return order[order.length - 1] || 'name'
}

const navigateModernHorizontal = (rowIndex, currentColKey, direction) => {
  const currentRow = props.items[rowIndex]
  if (currentRow && !currentRow.item_id && currentColKey === 'name') {
    if (direction < 0 && rowIndex > 0) {
      const prevRow = props.items[rowIndex - 1]
      focusModernCell(rowIndex - 1, getLastColumnKeyForRow(prevRow), true)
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
    focusModernCell(rowIndex - 1, getLastColumnKeyForRow(prevRow), true)
  }
}

const handleAddNewLineWithFocus = async () => {
  if (props.isReadOnly) return
  props.triggerAddNewEmptyLine()
  await nextTick()
  const newIndex = props.items.length - 1
  focusModernCell(newIndex, 'name', true)
}

const handleRemoveRowWithFocus = async (index) => {
  if (props.isReadOnly) return
  props.removeRow(index)
  await nextTick()
  const targetIndex = Math.max(0, Math.min(index, props.items.length - 1))
  focusModernCell(targetIndex, 'name', true)
}

const handleDuplicateBatchRow = async (index) => {
  if (props.isReadOnly || !props.isBatchesEnabled) return
  const insertedIndex = props.duplicateRowForNewBatch(index)
  if (insertedIndex < 0) return

  await nextTick()
  const newRow = props.items[insertedIndex]
  if (newRow) {
    triggerRowFeedback(newRow, false)
  }
  const targetCol = isReturnMode.value ? 'batch_select' : 'batch_number'
  focusModernCell(insertedIndex, targetCol, true)
}

const checkModernShortcuts = (event, index) => {
  if (props.isReadOnly) return false

  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleAddNewLineWithFocus()
    return true
  }

  // اختصار Alt + B (يعمل على لوحتي المفاتيح العربية والإنجليزية) لنسخ السطر بتشغيلة جديدة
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

    if (results.length >= 10) break
  }

  const exactBarcodeMatch = results.find((r) => r.matched_barcode)
  if (immediate) {
    if (exactBarcodeMatch) {
      onSelectModernProduct(props.items[rowIndex], exactBarcodeMatch, rowIndex, multiplier)
      return
    }
    if (results.length === 1) {
      onSelectModernProduct(props.items[rowIndex], results[0], rowIndex, multiplier)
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
  if (props.isReadOnly) return
  isDropdownManuallyNavigated.value = false
  activeDropdownIndex.value = index
  updateDropdownPosition(event.target)
  executeFastSearch(props.items[index]?.item_name || '', index, false)
}

const onItemNameInput = (row, index, event) => {
  if (props.isReadOnly) return
  isDropdownManuallyNavigated.value = false
  if (row.item_id) {
    row.item_id = null
    row.item_unit_id = null
    row.uses_batch_tracking = false
    row.available_batches = []
    row.item_batch_id = null
    row.batch_number = ''
    row.expiry_date = ''
    row._batchTouched = false
    row._expiryTouched = false
    row.rounding_rule = 'none'
    row.available_units = []
    row.unit_cost = 0
    row.foreign_unit_cost = null
    row.min_margin_percentage = null
    row.selling_price = 0
    row.grand_total = 0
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

const onSelectModernProduct = (row, product, index, initialQty = 1) => {
  if (props.isReadOnly || !row || props.items[index] !== row) return

  const allowedUnits = getAllowedUnitsForStore(product, isWholesaleStore.value)
  const defaultUnit = getDefaultUnit(product)
  const defaultUnitId = defaultUnit?.id || ''
  const addQty = Number(initialQty) > 0 ? Number(initialQty) : 1
  const itemUsesBatch = resolveProductUsesBatch(product)

  const conversionNotice = findBarcodeUnitConversionNotice(
    product,
    product.matched_barcode,
    defaultUnit,
    isWholesaleStore.value,
  )
  if (conversionNotice) {
    toast.info(conversionNotice)
  }

  // الدمج التلقائي يُطبق فقط للأصناف غير الخاضعة للتشغيلات (للعملاء القدامى والأصناف المستثناة)
  if (!itemUsesBatch) {
    const existingIndex = props.items.findIndex(
      (it, idx) =>
        idx !== index &&
        it.item_id === product.id &&
        String(it.item_unit_id) === String(defaultUnitId),
    )

    if (existingIndex !== -1) {
      const existingRow = props.items[existingIndex]
      existingRow.quantity = (parseFloat(existingRow.quantity) || 0) + addQty
      updateRowTotal(existingRow)
      triggerRowFeedback(existingRow, true)

      // تصفير السطر الحالي
      row.item_id = null
      row.item_id_display = ''
      row.item_name = ''
      row.uses_batch_tracking = false
      row.available_batches = []
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row._batchTouched = false
      row._expiryTouched = false
      row.rounding_rule = 'none'
      row.available_units = []
      row.item_unit_id = null
      row.unit_cost = 0
      row.foreign_unit_cost = null
      row.profit_margin = 0
      row.min_margin_percentage = null
      row.selling_price = 0
      row.quantity = 1
      row.grand_total = 0

      activeDropdownIndex.value = null
      activeTargetInput.value = null
      searchResults.value = []
      dropdownItemRefs.value = []
      activeMultiplier.value = 1
      isDropdownManuallyNavigated.value = false

      focusModernCell(existingIndex, 'qty', true)
      return
    }
  }

  // تسكين بيانات الصنف الجديد مع الحفاظ التام على سعر البيع المحفوظ في الدليل
  const cost =
    defaultUnit?.cost !== undefined && defaultUnit?.cost !== null ? parseFloat(defaultUnit.cost) : 0
  const foreignCost =
    defaultUnit?.foreign_cost !== undefined && defaultUnit?.foreign_cost !== null
      ? parseFloat(defaultUnit.foreign_cost)
      : null
  const savedUnitPrice =
    defaultUnit?.price !== undefined && defaultUnit?.price !== null
      ? parseFloat(defaultUnit.price)
      : 0
  const roundingRule = product.rounding_rule || 'none'

  const hasGlobalMargin =
    props.globalProfitMargin !== null &&
    props.globalProfitMargin !== '' &&
    parseFloat(props.globalProfitMargin) >= 0

  let margin = 0
  let sellingPrice = 0

  if (hasGlobalMargin) {
    // الأولوية 1: تطبيق نسبة الربح العامة إذا أدخلها المستخدم صراحةً
    margin = parseFloat(props.globalProfitMargin)
    sellingPrice =
      cost > 0 ? applyRoundingRule(cost * (1 + margin / 100), roundingRule) : savedUnitPrice
  } else if (savedUnitPrice > 0) {
    // الأولوية 2: الحفاظ على سعر البيع المحفوظ في الدليل كما هو بدون إعادة ضربه في الكسور المقربة
    sellingPrice = savedUnitPrice
    margin =
      cost > 0
        ? parseFloat((((savedUnitPrice - cost) / cost) * 100).toFixed(2))
        : parseFloat(product.profit_margin) || 0
  } else {
    // الأولوية 3: الحساب من نسبة الربح فقط في حال عدم وجود سعر بيع محفوظ
    margin = parseFloat(product.profit_margin) || 0
    sellingPrice =
      cost > 0 && margin > 0 ? applyRoundingRule(cost * (1 + margin / 100), roundingRule) : 0
  }

  const minMargin =
    product.min_margin_percentage !== null && product.min_margin_percentage !== undefined
      ? parseFloat(product.min_margin_percentage)
      : null

  const availableBatches = Array.isArray(product.batches) ? product.batches : []

  row.item_id = product.id
  row.item_id_display = `PRD-${product.id}`
  row.item_name = product.name || ''
  row.uses_batch_tracking = itemUsesBatch
  row.available_batches = availableBatches
  row.item_batch_id = null
  row.batch_number = ''
  row._batchTouched = false
  row._expiryTouched = false
  row.rounding_rule = roundingRule
  row.available_units = allowedUnits
  row.item_unit_id = defaultUnitId
  row.base_stock = parseFloat(
    product.current_stock !== undefined
      ? product.current_stock
      : product.stock !== undefined
        ? product.stock
        : 0,
  )
  row.foreign_unit_cost = foreignCost
  row.unit_cost = cost
  row.profit_margin = margin
  row.min_margin_percentage = minMargin
  row.selling_price = sellingPrice
  row.quantity = addQty
  // منع وراثة تاريخ تشغيلة قديمة عند تفعيل نظام الباتشات؛ والإبقاء على السلوك القديم عند التعطيل
  row.expiry_date = itemUsesBatch
    ? ''
    : product.expiry_date
      ? String(product.expiry_date).substring(0, 10)
      : ''

  // في مرتجع المشتريات: إذا توفرت تشغيلة وحيدة فقط ولم تُستخدم في سطر آخر نختارها تلقائياً لتسريع الإدخال
  if (itemUsesBatch && isReturnMode.value && availableBatches.length === 1) {
    const onlyBatchId = Number(availableBatches[0].id)
    const alreadyPicked = props.items.some(
      (it, idx) => idx !== index && Number(it.item_batch_id) === onlyBatchId,
    )
    if (!alreadyPicked) {
      row.item_batch_id = onlyBatchId
      props.handleBatchSelectionChange(row)
    }
  }

  updateRowTotal(row)
  triggerRowFeedback(row, false)

  activeDropdownIndex.value = null
  activeTargetInput.value = null
  searchResults.value = []
  dropdownItemRefs.value = []
  activeMultiplier.value = 1
  isDropdownManuallyNavigated.value = false

  focusModernCell(index, 'qty', true)
}

const onModernUnitSelectChange = (row) => {
  props.syncUnitCostPrice(row)
  updateRowTotal(row)
}

// معالجات لوحة المفاتيح والأسهم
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
        onSelectModernProduct(row, selected, index, activeMultiplier.value)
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

const resolveVerticalTargetCol = (targetRow, preferredColKey) => {
  if (!targetRow?.item_id) return 'name'
  const targetOrder = getRowColumnsOrder(targetRow)
  if (targetOrder.includes(preferredColKey)) {
    return preferredColKey
  }
  return 'qty'
}

const handleModernGenericKeydown = (event, row, index, colKey) => {
  if (checkModernShortcuts(event, index)) return

  if (event.key === 'Enter') {
    event.preventDefault()

    // تطبيع رقم التشغيلة أو تحويل صيغة الصلاحية الذكية فور ضغط Enter
    if (colKey === 'batch_number') {
      row._batchTouched = true
      row.batch_number = props.normalizeBatchNumber(row.batch_number)
    } else if (colKey === 'expiry' && props.isBatchesEnabled && !isReturnMode.value) {
      const ok = commitSmartExpiry(row)
      if (!ok && String(row.expiry_date ?? '').trim() !== '') {
        return
      }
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
      } else if (colKey === 'expiry' && props.isBatchesEnabled && !isReturnMode.value) {
        commitSmartExpiry(row)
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
      } else if (colKey === 'expiry' && props.isBatchesEnabled && !isReturnMode.value) {
        commitSmartExpiry(row)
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

  if (!props.isReadOnly && props.items.length === 0) {
    props.triggerAddNewEmptyLine()
  }
  if (!props.isReadOnly) {
    nextTick(() => {
      focusModernCell(0, 'name', true)
    })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScrollOrResize, true)
  window.removeEventListener('resize', handleScrollOrResize)
})
</script>

<template>
  <div ref="tableWrapperRef" class="p-0 bg-transparent space-y-2.5 font-sans text-right" dir="rtl">
    <!-- شريط أداة نسبة الربح العامة المدمج -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-surface-section rounded-xl border border-surface-border shadow-2xs"
    >
      <span class="text-[11px] font-bold text-text-muted flex items-center gap-1.5">
        <span class="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
        <span>إدخال الأصناف المباشر بالباركود أو الاسم</span>
        <span
          v-if="isBatchesEnabled"
          class="hidden md:inline text-[10px] font-semibold text-info bg-info/10 border border-info/25 px-2 py-0.5 rounded-md mr-1"
        >
          {{
            isReturnMode
              ? 'اختر التشغيلة من المستودع لكل صنف مرتجع'
              : 'أدخل الصلاحية سريعاً مثل 08/28 أو 2028-08-31'
          }}
        </span>
      </span>

      <div v-if="!isReadOnly" class="flex items-center gap-2">
        <div class="flex items-center gap-1 text-primary">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
            />
          </svg>
          <span class="text-[11px] font-bold text-text-secondary whitespace-nowrap">
            نسبة الربح العامة:
          </span>
        </div>

        <div class="relative flex items-center">
          <input
            type="number"
            :value="globalProfitMargin"
            @input="
              emit(
                'update:globalProfitMargin',
                $event.target.value ? Number($event.target.value) : null,
              )
            "
            @keyup.enter="applyGlobalProfitMargin"
            placeholder="0"
            min="0"
            step="0.5"
            class="w-16 h-7 px-1.5 bg-surface-ground text-text-primary border border-surface-border focus:border-primary rounded-lg text-xs font-bold text-center font-mono outline-none transition-all"
          />
          <span class="mr-1 text-[11px] font-bold text-text-muted">%</span>
        </div>

        <button
          type="button"
          @click="applyGlobalProfitMargin"
          class="h-7 px-3 bg-primary hover:bg-primary-dark active:scale-95 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-all whitespace-nowrap cursor-pointer"
          title="تطبيق النسبة على كل الأصناف الحالية"
        >
          تطبيق
        </button>
      </div>
    </div>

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
                class="px-3 py-2.5 min-w-[230px] text-right font-black text-white dark:text-slate-900 text-[13px]"
              >
                <span class="inline-flex items-center gap-2">
                  <span
                    class="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/25 inline-block"
                  ></span>
                  بيان الصنف أو مسح الباركود
                </span>
              </th>
              <th
                class="px-3 py-2.5 min-w-[115px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                وحدة التعبئة
              </th>
              <th
                class="px-3 py-2.5 min-w-[90px] w-24 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                الكمية
              </th>

              <!-- عمود التشغيلات والصلاحية المدمج (يظهر فقط عند تفعيل نظام التشغيلات) -->
              <th
                v-if="isBatchesEnabled"
                class="px-3 py-2.5 text-center font-black text-sky-300 dark:text-sky-700"
                :class="isReturnMode ? 'min-w-[235px] w-60' : 'min-w-[220px] w-56'"
              >
                {{ isReturnMode ? 'التشغيلة المرتجعة' : 'التشغيلة والصلاحية' }}
              </th>

              <th
                v-if="form.currency_id"
                class="px-3 py-2.5 min-w-[110px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                التكلفة بالأجنبي
              </th>
              <th
                class="px-3 py-2.5 min-w-[110px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                التكلفة (محلي)
              </th>
              <th
                class="px-3 py-2.5 min-w-[85px] w-24 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                الربح %
              </th>
              <th
                class="px-3 py-2.5 min-w-[85px] w-24 text-center font-bold text-amber-300 dark:text-amber-700"
                title="الحد الأدنى لنسبة هامش الربح المسموح بها للصنف"
              >
                أقل ربح %
              </th>
              <th
                class="px-3 py-2.5 min-w-[110px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                سعر البيع
              </th>

              <!-- عمود الصلاحية التقليدي (يظهر حصراً للعملاء القدامى عند تعطيل نظام التشغيلات) -->
              <th
                v-if="!isBatchesEnabled"
                class="px-3 py-2.5 min-w-[115px] w-28 text-center font-bold text-slate-200 dark:text-slate-800"
              >
                الصلاحية
              </th>

              <th
                class="px-3 py-2.5 min-w-[115px] w-28 text-center font-black text-primary-light dark:text-primary-dark text-[13px]"
              >
                الإجمالي
              </th>
              <th
                class="px-3 py-2.5 min-w-[90px] w-24 text-center font-bold text-slate-300 dark:text-slate-700"
              >
                {{ isBatchesEnabled && isReturnMode ? 'متاح التشغيلة' : 'المخزون' }}
              </th>
              <th
                v-if="!isReadOnly"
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

              <!-- 2. بيان الصنف ومسح الباركود السطري المباشر -->
              <td class="px-3 py-2 align-middle">
                <div class="relative w-full h-10 flex items-center">
                  <input
                    :ref="(el) => setCellRef(el, index, 'name')"
                    type="text"
                    v-model="row.item_name"
                    :disabled="isReadOnly"
                    @focus="onNameInputFocus(index, $event)"
                    @input="onItemNameInput(row, index, $event)"
                    @blur="closeSearchDropdownDelayed"
                    @keydown="handleModernNameKeydown($event, row, index)"
                    placeholder="امسح الباركود أو اكتب اسم الصنف..."
                    :class="[
                      'w-full h-10 pl-3 rounded-xl text-text-primary outline-none transition-all placeholder:text-text-muted placeholder:font-normal disabled:opacity-75 disabled:cursor-not-allowed',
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

              <!-- 3. وحدة التعبئة -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <div class="relative inline-flex items-center justify-center h-9 max-w-full">
                    <select
                      :ref="(el) => setCellRef(el, index, 'unit')"
                      v-model="row.item_unit_id"
                      @focus="handleFieldFocus($event)"
                      @change="onModernUnitSelectChange(row)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'unit')"
                      :disabled="
                        isReadOnly || !row.available_units || row.available_units.length === 0
                      "
                      class="invoice-pill-editable h-9 min-w-[92px] max-w-[136px] pr-3 pl-6 border rounded-xl text-text-secondary text-xs font-bold outline-none appearance-none cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed transition-all"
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

              <!-- 4. الكمية (مع منع الكمية صفر وفحص رصيد التشغيلة في المرتجع) -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'qty')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getQtyDisplayValue(row, index)"
                      @focus="onModernQtyFocus(index, $event)"
                      @blur="onModernQtyBlur(row)"
                      @input="onModernQuantityChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'qty')"
                      placeholder="1"
                      :class="[
                        'invoice-pill-editable w-full h-9 px-2 text-center font-mono font-black text-sm border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed',
                        { 'animate-qty-pop !border-primary !text-primary': row._popping },
                        (isRowQuantityInvalid(row) && activeQtyIndex !== index) ||
                        isRowReturnQtyExceedingBatch(row)
                          ? '!border-danger !bg-danger/10 !text-danger'
                          : '',
                      ]"
                    />
                  </div>

                  <p
                    v-if="
                      getValidationError(`items.${index}.quantity`) ||
                      (isRowQuantityInvalid(row) && activeQtyIndex !== index) ||
                      isRowReturnQtyExceedingBatch(row)
                    "
                    class="text-danger text-[10px] font-bold mt-1 text-center leading-tight"
                  >
                    {{
                      getValidationError(`items.${index}.quantity`) ||
                      (isRowReturnQtyExceedingBatch(row)
                        ? `تتجاوز متاح التشغيلة (${formatSmartNumber(getRowBatchAvailableStock(row))})`
                        : 'الكمية يجب أن تكون أكبر من 0')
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

              <!-- 4.5. خلية التشغيلة والصلاحية الذكية (تظهر فقط عند تفعيل نظام التشغيلات) -->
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

                  <!-- حالة مرتجع المشتريات: اختيار مباشر من تشغيلات المستودع -->
                  <div v-else-if="isReturnMode" class="space-y-1">
                    <div class="relative w-full h-9 flex items-center">
                      <select
                        :ref="(el) => setCellRef(el, index, 'batch_select')"
                        v-model="row.item_batch_id"
                        :disabled="isReadOnly"
                        @focus="handleFieldFocus($event)"
                        @change="handleBatchSelectionChange(row)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'batch_select')"
                        :class="[
                          'invoice-pill-editable w-full h-9 pr-2.5 pl-6 border rounded-xl text-[11px] font-mono font-bold text-text-primary outline-none appearance-none cursor-pointer transition-all disabled:opacity-65 disabled:cursor-not-allowed',
                          getValidationError(`items.${index}.item_batch_id`) ||
                          isRowBatchDuplicate(index)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : '',
                        ]"
                      >
                        <option :value="null" class="bg-surface-section text-text-muted font-sans">
                          {{
                            row.available_batches?.length
                              ? 'اختر التشغيلة من المستودع...'
                              : 'لا توجد تشغيلات متاحة بالمستودع'
                          }}
                        </option>
                        <option
                          v-for="batch in row.available_batches"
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
                        'تشغيلة مكررة في المرتجع'
                      }}
                    </p>
                  </div>

                  <!-- حالة فاتورة الشراء: حقلان متجاوران (رقم التشغيلة + الصلاحية الذكية MM/YY) -->
                  <div v-else class="space-y-1">
                    <div class="flex items-center gap-1.5 h-9">
                      <input
                        :ref="(el) => setCellRef(el, index, 'batch_number')"
                        type="text"
                        dir="ltr"
                        :disabled="isReadOnly"
                        v-model="row.batch_number"
                        @focus="handleFieldFocus($event)"
                        @blur="onBatchNumberBlur(row)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'batch_number')"
                        placeholder="LOT / رقم الباتش"
                        title="رقم التشغيلة (Batch Number)"
                        :class="[
                          'invoice-pill-editable w-[52%] h-9 px-2 text-center font-mono font-bold text-xs uppercase border rounded-xl text-text-primary outline-none transition-all placeholder:normal-case placeholder:font-sans placeholder:text-[10px] placeholder:text-text-muted/80 disabled:opacity-65 disabled:cursor-not-allowed',
                          showBatchNumberError(row, index)
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : '',
                        ]"
                      />

                      <input
                        :ref="(el) => setCellRef(el, index, 'expiry')"
                        type="text"
                        dir="ltr"
                        inputmode="numeric"
                        :disabled="isReadOnly"
                        v-model="row.expiry_date"
                        @focus="handleFieldFocus($event)"
                        @blur="onSmartExpiryBlur(row)"
                        @keydown="handleModernGenericKeydown($event, row, index, 'expiry')"
                        placeholder="MM/YY"
                        title="تاريخ الصلاحية: اكتب مثلاً 08/28 أو 08/2028 أو 2028-08-31"
                        :class="[
                          'invoice-pill-editable w-[48%] h-9 px-1.5 text-center font-mono font-bold text-[11px] border rounded-xl text-text-primary outline-none transition-all placeholder:text-[10px] placeholder:text-text-muted/80 disabled:opacity-65 disabled:cursor-not-allowed',
                          showSmartExpiryError(row, index) ||
                          getRowExpiryUiStatus(row) === 'expired'
                            ? '!border-danger !bg-danger/10 !text-danger'
                            : getRowExpiryUiStatus(row) === 'expiring_soon'
                              ? '!border-warning !bg-warning/10 !text-warning'
                              : '',
                        ]"
                      />
                    </div>

                    <p
                      v-if="
                        getValidationError(`items.${index}.batch_number`) ||
                        isRowBatchDuplicate(index) ||
                        (row._batchTouched && isRowBatchNumberInvalid(row))
                      "
                      class="text-danger text-[10px] font-bold text-center leading-tight"
                    >
                      {{
                        getValidationError(`items.${index}.batch_number`) ||
                        (isRowBatchDuplicate(index)
                          ? 'تشغيلة مكررة لنفس الصنف والصلاحية'
                          : 'رقم التشغيلة مطلوب')
                      }}
                    </p>

                    <p
                      v-else-if="getSmartExpiryHint(row, index)"
                      class="text-[10px] font-bold text-center leading-tight"
                      :class="
                        getSmartExpiryHint(row, index).tone === 'danger'
                          ? 'text-danger'
                          : 'text-warning'
                      "
                    >
                      {{ getSmartExpiryHint(row, index).text }}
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

              <!-- 5. التكلفة بالعملة الأجنبية -->
              <td v-if="form.currency_id" class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'foreign_cost')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getForeignCostDisplayValue(row, index)"
                      @focus="onModernForeignCostFocus(index, $event)"
                      @blur="activeForeignCostIndex = null"
                      @input="onModernForeignCostChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'foreign_cost')"
                      placeholder="-"
                      class="invoice-pill-editable w-full h-9 px-2 text-center font-mono font-bold text-xs border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed"
                    />
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 6. تكلفة الوحدة (محلي) -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'cost')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getCostDisplayValue(row, index)"
                      @focus="onModernCostFocus(index, $event)"
                      @blur="activeCostIndex = null"
                      @input="onModernUnitCostChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'cost')"
                      placeholder="0"
                      class="invoice-pill-editable w-full h-9 px-2 text-center font-mono font-bold text-xs border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed"
                    />
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 7. نسبة الربح % (مع التنبيه عند الانخفاض عن أقل هامش ربح) -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'margin')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getMarginDisplayValue(row, index)"
                      @focus="onModernMarginFocus(index, $event)"
                      @blur="activeMarginIndex = null"
                      @input="onModernMarginChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'margin')"
                      placeholder="0"
                      :class="[
                        'invoice-pill-editable w-full h-9 px-1.5 text-center font-mono font-bold text-xs border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed',
                        isRowMarginInvalid(row) ? '!border-danger !bg-danger/10 !text-danger' : '',
                      ]"
                    />
                  </div>
                  <p
                    v-if="
                      getValidationError(`items.${index}.profit_margin`) || isRowMarginInvalid(row)
                    "
                    class="text-danger text-[10px] font-bold mt-1 text-center leading-tight"
                  >
                    {{
                      getValidationError(`items.${index}.profit_margin`) ||
                      (getRowMinAllowedPrice(row) > 0
                        ? `أقل من ${formatSmartNumber(getRowMinAllowedPrice(row))} (${row.min_margin_percentage}%)`
                        : `أقل من الحد (${row.min_margin_percentage}%)`)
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

              <!-- 8. أقل هامش ربح % -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'min_margin')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getMinMarginDisplayValue(row, index)"
                      @focus="onModernMinMarginFocus(index, $event)"
                      @blur="onModernMinMarginBlur(row)"
                      @input="onModernMinMarginChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'min_margin')"
                      placeholder="-"
                      title="الحد الأدنى لنسبة هامش الربح %"
                      class="invoice-pill-editable w-full h-9 px-1.5 text-center font-mono font-bold text-xs border rounded-xl text-warning outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed"
                    />
                  </div>
                  <p
                    v-if="getValidationError(`items.${index}.min_margin_percentage`)"
                    class="text-danger text-[10px] font-bold mt-1 text-center leading-tight"
                  >
                    {{ getValidationError(`items.${index}.min_margin_percentage`) }}
                  </p>
                  <p
                    v-else-if="getRowMinAllowedPrice(row) > 0"
                    class="text-text-muted text-[10px] font-mono font-semibold mt-0.5 text-center whitespace-nowrap"
                    title="أقل سعر بيع مسموح محسوباً من التكلفة وأقل هامش ربح"
                  >
                    الأدنى: {{ formatSmartNumber(getRowMinAllowedPrice(row)) }}
                  </p>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 9. سعر البيع -->
              <td class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'price')"
                      type="text"
                      inputmode="decimal"
                      :disabled="isReadOnly"
                      :value="getPriceDisplayValue(row, index)"
                      @focus="onModernPriceFocus(index, $event)"
                      @blur="activePriceIndex = null"
                      @input="onModernSellingPriceChange(row, $event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'price')"
                      placeholder="0"
                      class="invoice-pill-editable w-full h-9 px-2 text-center font-mono font-bold text-xs border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed"
                    />
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 10. تاريخ الصلاحية التقليدي (للعملاء القدامى عند تعطيل التشغيلات فقط) -->
              <td v-if="!isBatchesEnabled" class="px-3 py-2 align-middle">
                <template v-if="row.item_id">
                  <div class="h-9 flex items-center justify-center">
                    <input
                      :ref="(el) => setCellRef(el, index, 'expiry')"
                      type="date"
                      :disabled="isReadOnly"
                      v-model="row.expiry_date"
                      @focus="handleFieldFocus($event)"
                      @keydown="handleModernGenericKeydown($event, row, index, 'expiry')"
                      class="invoice-pill-editable w-full h-9 px-1.5 text-center font-mono text-xs border rounded-xl text-text-primary outline-none transition-all disabled:opacity-65 disabled:cursor-not-allowed"
                    />
                  </div>
                </template>
                <div
                  v-else
                  class="h-9 flex items-center justify-center text-text-muted/35 font-mono select-none"
                >
                  —
                </div>
              </td>

              <!-- 11. الإجمالي -->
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

              <!-- 12. المخزون الحالي (أو المتاح في التشغيلة المختارة عند المرتجع) -->
              <td class="px-3 py-2 text-center align-middle select-none">
                <div class="h-9 flex items-center justify-center">
                  <span
                    v-if="row.item_id"
                    :title="
                      isBatchesEnabled && isReturnMode && row.item_batch_id
                        ? 'الرصيد المتاح حالياً في التشغيلة المختارة بالوحدة المحددة'
                        : 'إجمالي الرصيد المتاح للصنف في المستودع بالوحدة المحددة'
                    "
                    :class="[
                      'font-mono font-bold text-xs px-2.5 py-1 rounded-lg',
                      isRowReturnQtyExceedingBatch(row)
                        ? 'bg-danger/15 text-danger border border-danger/30'
                        : isBatchesEnabled && isReturnMode && row.item_batch_id
                          ? 'bg-info/10 text-info border border-info/25'
                          : 'text-text-secondary bg-surface-ground/80',
                    ]"
                  >
                    {{ formatSmartNumber(getDisplayStockForRow(row)) }}
                  </span>
                  <span v-else class="text-text-muted/35 font-mono">—</span>
                </div>
              </td>

              <!-- 13. إجراءات السطر (إضافة تشغيلة جديدة لنفس الصنف + حذف السطر) -->
              <td v-if="!isReadOnly" class="px-2 py-2 text-center align-middle">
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
                    class="p-1.5 text-text-muted hover:text-danger hover:bg-danger/10 rounded-xl transition-colors cursor-pointer"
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
                :colspan="(form.currency_id ? 13 : 12) - (isReadOnly ? 1 : 0)"
                class="py-10 text-center text-text-muted font-medium text-xs"
              >
                لا توجد أصناف مضافة حالياً.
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
          v-if="!isReadOnly"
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
        <div v-else class="text-[11px] text-text-muted font-bold">
          وضع الاستعراض فقط - لا يمكن تعديل الأصناف
        </div>

        <div class="flex items-center gap-3 text-xs text-text-secondary">
          <span v-if="!isReadOnly" class="hidden sm:inline text-[11px] text-text-muted">
            تلميح: استخدم
            <kbd
              class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
              >2*</kbd
            >
            قبل الباركود لمضاعفة الكمية
            <template v-if="isBatchesEnabled">
              • و
              <kbd
                class="px-1.5 py-0.5 bg-surface-card border border-surface-border rounded text-[10px] font-mono"
                >Alt+B</kbd
              >
              لتشغيلة إضافية لنفس الصنف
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
          !isReadOnly &&
          activeDropdownIndex !== null &&
          items[activeDropdownIndex] &&
          searchResults.length > 0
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
              <span
                v-if="
                  isBatchesEnabled && Array.isArray(product.batches) && product.batches.length > 0
                "
                class="text-[9px] bg-info/15 text-info px-1.5 py-0.5 rounded font-mono font-bold border border-info/25"
              >
                تشغيلات: {{ product.batches.length }}
              </span>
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
                الرصيد:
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
              title="تكلفة الوحدة الحالية"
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
