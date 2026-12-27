<!--src/views/opening-stocks/components/OpeningStockItemsTable.vue-->
<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useItemStore } from '@/stores/itemStore'
import { useStoreStore } from '@/stores/storeStore'
import { useToast } from 'vue-toastification'
import { formatCurrency } from '@/utils/formatters'
import {
  getAllowedUnitsForStore,
  getDefaultUnitForStore,
  findBarcodeUnitConversionNotice,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

const props = defineProps({
  items: { type: Array, required: true },
  form: { type: Object, required: true },
  getValidationError: { type: Function, required: true },
  isBatchesEnabled: { type: Boolean, default: false },
  expiryWarningDays: { type: Number, default: 90 },
  normalizeBatchNumber: {
    type: Function,
    default: (v) => String(v ?? '').trim().toUpperCase(),
  },
  parseSmartExpiryInput: {
    type: Function,
    default: (v) => ({ valid: true, isoDate: String(v ?? '').trim() }),
  },
  getExpiryStatus: { type: Function, default: () => null },
  resolveItemUsesBatchTracking: { type: Function, default: () => false },
  getRowUsesBatchTracking: { type: Function, default: () => false },
  computeRowSubtotal: { type: Function, default: () => 0 },
  recalculateRowSubtotal: { type: Function, default: () => {} },
  isRowBatchDuplicate: { type: Function, default: () => false },
  isRowUnitDuplicate: { type: Function, default: () => false },
  duplicateRowForNewBatch: { type: Function, default: () => -1 },
  removeRow: { type: Function, required: true },
  triggerAddNewEmptyLine: { type: Function, required: true },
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

const cellRefs = ref({})
const dropdownItemRefs = ref([])
const activeTargetInput = ref(null)
const activeDropdownIndex = ref(null)
const highlightedProductIndex = ref(0)
const searchResults = ref([])
const activeMultiplier = ref(1)
const hasExplicitMultiplier = ref(false)
const isDropdownManuallyNavigated = ref(false)

const dropdownStyle = ref({
  top: 'auto',
  bottom: 'auto',
  right: '0px',
  width: '520px',
})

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

    const defaultUnit = getDefaultUnit(item)

    return {
      ...item,
      id_display: `PRD-${item.id}`,
      name: item.name || '',
      cost_display: defaultUnit ? `${parseFloat(defaultUnit.cost || 0).toFixed(2)}` : '0.00',
      all_barcodes: allBarcodes,
      _uses_batch: props.isBatchesEnabled && props.resolveItemUsesBatchTracking(item),
    }
  })
})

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

const focusCell = (rowIndex, colKey, shouldScroll = true) => {
  nextTick(() => {
    const target = cellRefs.value[rowIndex]?.[colKey]
    if (target) {
      target.focus()
      nextTick(() => {
        if (typeof target.select === 'function') target.select()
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
    if (typeof el.select === 'function') el.select()
  }
}

const getRowColumnsOrder = (row) => {
  if (props.isBatchesEnabled && props.getRowUsesBatchTracking(row)) {
    return ['name', 'unit', 'batch_number', 'expiry', 'qty', 'cost']
  }
  return ['name', 'unit', 'qty', 'cost']
}

const updateDropdownPosition = (targetElement) => {
  if (!targetElement) return
  activeTargetInput.value = targetElement
  const rect = targetElement.getBoundingClientRect()
  const dropdownEstimatedHeight = 260
  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top
  const shouldOpenUpwards = spaceBelow < dropdownEstimatedHeight && spaceAbove > spaceBelow

  const preferredWidth = Math.max(rect.width, 480)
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

    if (matchedBarcode) {
      results.unshift({ ...it, matched_barcode: matchedBarcode })
    } else if (isNameMatch || isIdMatch) {
      results.push(it)
    }

    if (results.length >= 10) break
  }

  const exactBarcodeMatch = results.find((r) => r.matched_barcode)
  if (immediate) {
    if (exactBarcodeMatch) {
      onSelectProduct(props.items[rowIndex], exactBarcodeMatch, rowIndex, multiplier, true)
      return
    }
    if (results.length === 1) {
      onSelectProduct(
        props.items[rowIndex],
        results[0],
        rowIndex,
        multiplier,
        Boolean(results[0].matched_barcode),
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

const onNameInputFocus = (index, event) => {
  handleFieldFocus(event)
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
    row.batch_number = ''
    row.expiry_date = ''
    row._batchTouched = false
    row._expiryTouched = false
    row.quantity = 1
    row.unit_cost = 0
    row.subtotal = 0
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
    }, 700)
  }
}

const onSelectProduct = async (row, product, index, initialQty = 1, isBarcode = false) => {
  if (!row || props.items[index] !== row) return

  if (!props.form.store_id) {
    toast.warning('يرجى تحديد المستودع أولاً قبل اختيار الأصناف.')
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
      props.recalculateRowSubtotal(existingRow)
      triggerRowFeedback(existingRow, true)

      row.item_id = null
      row.item_id_display = ''
      row.item_name = ''
      row.available_units = []
      row.item_unit_id = null
      row.quantity = 1
      row.unit_cost = 0
      row.subtotal = 0

      activeDropdownIndex.value = null
      searchResults.value = []
      focusCell(index, 'name', true)
      return
    }
  }

  row.item_id = product.id
  row.item_id_display = `PRD-${product.id}`
  row.item_name = product.name || ''
  row.available_units = allowedUnits
  row.item_unit_id = defaultUnitId
  row.uses_batch_tracking = itemUsesBatch
  row.batch_number = ''
  row.expiry_date = ''
  row._batchTouched = false
  row._expiryTouched = false
  row.quantity = addQty
  row.unit_cost = parseFloat(defaultUnit?.cost) || 0
  props.recalculateRowSubtotal(row)
  triggerRowFeedback(row, false)

  activeDropdownIndex.value = null
  activeTargetInput.value = null
  searchResults.value = []
  dropdownItemRefs.value = []
  activeMultiplier.value = 1
  hasExplicitMultiplier.value = false
  isDropdownManuallyNavigated.value = false

  await nextTick()
  if (itemUsesBatch) {
    focusCell(index, 'batch_number', true)
  } else if (isBarcode) {
    const nextEmptyIndex = props.items.findIndex((r, idx) => idx > index && !r.item_id)
    if (nextEmptyIndex !== -1) {
      focusCell(nextEmptyIndex, 'name', true)
    } else {
      await handleAddNewLineWithFocus()
    }
  } else {
    focusCell(index, 'qty', true)
  }
}

const handleAddNewLineWithFocus = async () => {
  props.triggerAddNewEmptyLine()
  await nextTick()
  focusCell(props.items.length - 1, 'name', true)
}

const handleRemoveRowWithFocus = async (index) => {
  props.removeRow(index)
  await nextTick()
  if (props.items.length === 0) {
    props.triggerAddNewEmptyLine()
    await nextTick()
  }
  const targetIndex = Math.max(0, Math.min(index, props.items.length - 1))
  focusCell(targetIndex, 'name', true)
}

const handleDuplicateBatchRow = async (index) => {
  if (!props.isBatchesEnabled) return
  const insertedIndex = props.duplicateRowForNewBatch(index)
  if (insertedIndex < 0) return

  await nextTick()
  focusCell(insertedIndex, 'batch_number', true)
}

const onBatchNumberBlur = (row) => {
  row._batchTouched = true
  row.batch_number = props.normalizeBatchNumber(row.batch_number)
}

const commitBatchExpiry = (row) => {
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

const getExpiryHint = (row, index) => {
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

const handleNameKeydown = async (event, row, index) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleAddNewLineWithFocus()
    return
  }

  const isDropdownOpen = activeDropdownIndex.value === index && searchResults.value.length > 0
  if (isDropdownOpen) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      isDropdownManuallyNavigated.value = true
      highlightedProductIndex.value = (highlightedProductIndex.value + 1) % searchResults.value.length
      scrollHighlightedDropdownItemIntoView()
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      isDropdownManuallyNavigated.value = true
      highlightedProductIndex.value =
        (highlightedProductIndex.value - 1 + searchResults.value.length) % searchResults.value.length
      scrollHighlightedDropdownItemIntoView()
      return
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      const selected = searchResults.value[highlightedProductIndex.value]
      if (selected) {
        const isBarcode = Boolean(selected.matched_barcode && !isDropdownManuallyNavigated.value)
        await onSelectProduct(row, selected, index, activeMultiplier.value, isBarcode)
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      activeDropdownIndex.value = null
      searchResults.value = []
      return
    }
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    if (!row.item_id && row.item_name?.trim()) {
      executeFastSearch(row.item_name, index, true)
      return
    }
    activeDropdownIndex.value = null
    if (row.item_id) {
      focusCell(
        index,
        props.isBatchesEnabled && props.getRowUsesBatchTracking(row) ? 'batch_number' : 'qty',
        true,
      )
    }
  }
}

const handleGenericKeydown = (event, row, index, colKey) => {
  if (event.ctrlKey && event.key === 'Enter') {
    event.preventDefault()
    handleAddNewLineWithFocus()
    return
  }

  if (
    props.isBatchesEnabled &&
    event.altKey &&
    event.code === 'KeyB' &&
    row?.item_id &&
    props.getRowUsesBatchTracking(row)
  ) {
    event.preventDefault()
    handleDuplicateBatchRow(index)
    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()
    if (colKey === 'batch_number') {
      onBatchNumberBlur(row)
    } else if (colKey === 'expiry') {
      if (!commitBatchExpiry(row) && String(row.expiry_date ?? '').trim() !== '') return
    }

    const order = getRowColumnsOrder(row)
    const currentIdx = order.indexOf(colKey)
    if (currentIdx < order.length - 1) {
      focusCell(index, order[currentIdx + 1], true)
    } else if (index < props.items.length - 1) {
      focusCell(index + 1, 'name', true)
    } else {
      handleAddNewLineWithFocus()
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
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScrollOrResize, true)
  window.removeEventListener('resize', handleScrollOrResize)
})
</script>

<template>
  <div class="p-0 bg-transparent space-y-2.5 font-sans text-right" dir="rtl">
    <p
      v-if="getValidationError('items')"
      class="p-2.5 bg-danger/10 text-danger rounded-lg text-xs font-bold border border-danger/30 shadow-sm"
    >
      {{ getValidationError('items') }}
    </p>

    <div
      class="invoice-stage-3d rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-200"
    >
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
                  <span class="w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-primary/25 inline-block"></span>
                  بيان الصنف أو مسح الباركود
                </span>
              </th>
              <th class="px-3 py-2.5 min-w-[115px] w-32 text-center font-bold text-slate-200 dark:text-slate-800">
                الوحدة
              </th>
              <th
                v-if="isBatchesEnabled"
                class="px-3 py-2.5 min-w-[235px] w-60 text-center font-black text-sky-300 dark:text-sky-700"
              >
                التشغيلة والصلاحية
              </th>
              <th class="px-3 py-2.5 min-w-[120px] w-32 text-center font-bold text-slate-200 dark:text-slate-800">
                الكمية الافتتاحية
              </th>
              <th class="px-3 py-2.5 min-w-[120px] w-32 text-center font-bold text-slate-200 dark:text-slate-800">
                تكلفة الوحدة
              </th>
              <th class="px-3 py-2.5 min-w-[120px] w-32 text-center font-black text-primary-light dark:text-primary-dark">
                الإجمالي
              </th>
              <th class="px-3 py-2.5 text-center font-bold text-slate-400 dark:text-slate-600 w-20">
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
              <!-- 1. التسلسل -->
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
                </div>
              </td>

              <!-- 2. الصنف -->
              <td class="px-3 py-2 align-middle">
                <input
                  :ref="(el) => setCellRef(el, index, 'name')"
                  type="text"
                  v-model="row.item_name"
                  @focus="onNameInputFocus(index, $event)"
                  @input="onItemNameInput(row, index, $event)"
                  @blur="closeSearchDropdownDelayed"
                  @keydown="handleNameKeydown($event, row, index)"
                  placeholder="امسح الباركود أو اكتب اسم الصنف..."
                  :class="[
                    'w-full h-10 px-3 rounded-xl text-text-primary outline-none transition-all placeholder:text-text-muted',
                    row.item_id
                      ? 'invoice-input-seamless border text-sm font-black'
                      : 'invoice-cell-input-3d bg-surface-card border border-primary/45 hover:border-primary focus:border-primary text-[13px] font-bold',
                  ]"
                />
                <p
                  v-if="getValidationError(`items.${index}.item_id`)"
                  class="text-danger text-[10px] font-bold mt-1"
                >
                  {{ getValidationError(`items.${index}.item_id`) }}
                </p>
              </td>

              <!-- 3. الوحدة -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <div class="relative inline-flex items-center justify-center h-9 max-w-full">
                    <select
                      :ref="(el) => setCellRef(el, index, 'unit')"
                      v-model="row.item_unit_id"
                      @change="syncUnitCostAndFields(row)"
                      @keydown="handleGenericKeydown($event, row, index, 'unit')"
                      class="invoice-pill-editable h-9 min-w-[92px] max-w-[136px] pr-3 pl-6 border rounded-xl text-text-secondary text-xs font-bold outline-none appearance-none cursor-pointer transition-all"
                    >
                      <option value="">اختر الوحدة...</option>
                      <option
                        v-for="u in row.available_units"
                        :key="u.id"
                        :value="u.id"
                        class="bg-surface-section text-text-primary font-bold"
                      >
                        {{ u.unit_name || u.unit?.name || 'وحدة' }}
                      </option>
                    </select>
                    <span class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none text-[8px]">
                      ▼
                    </span>
                  </div>
                  <p v-if="isRowUnitDuplicate(index)" class="text-danger text-[10px] font-bold mt-1">
                    وحدة مكررة
                  </p>
                  <p
                    v-else-if="getValidationError(`items.${index}.item_unit_id`)"
                    class="text-danger text-[10px] font-bold mt-1"
                  >
                    {{ getValidationError(`items.${index}.item_unit_id`) }}
                  </p>
                </template>
                <span v-else class="text-text-muted/40 font-mono text-xs">—</span>
              </td>

              <!-- 4. التشغيلة والصلاحية (عند التفعيل) -->
              <td v-if="isBatchesEnabled" class="px-3 py-2 align-middle">
                <template v-if="row.item_id && getRowUsesBatchTracking(row)">
                  <div class="flex items-center gap-1.5">
                    <input
                      :ref="(el) => setCellRef(el, index, 'batch_number')"
                      type="text"
                      v-model="row.batch_number"
                      @blur="onBatchNumberBlur(row)"
                      @keydown="handleGenericKeydown($event, row, index, 'batch_number')"
                      placeholder="رقم التشغيلة *"
                      class="w-28 h-9 px-2 rounded-lg bg-surface-card border border-surface-border focus:border-primary text-xs font-mono font-bold text-text-primary outline-none"
                    />
                    <input
                      :ref="(el) => setCellRef(el, index, 'expiry')"
                      type="text"
                      v-model="row.expiry_date"
                      @blur="commitBatchExpiry(row)"
                      @keydown="handleGenericKeydown($event, row, index, 'expiry')"
                      placeholder="MM/YY أو YYYY-MM-DD"
                      class="w-28 h-9 px-2 rounded-lg bg-surface-card border border-surface-border focus:border-primary text-xs font-mono font-bold text-text-primary outline-none"
                    />
                  </div>
                  <p v-if="isRowBatchDuplicate(index)" class="text-danger text-[10px] font-bold mt-1">
                    تشغيلة مكررة بنفس الصلاحية
                  </p>
                  <p
                    v-else-if="getValidationError(`items.${index}.batch_number`)"
                    class="text-danger text-[10px] font-bold mt-1"
                  >
                    {{ getValidationError(`items.${index}.batch_number`) }}
                  </p>
                  <p
                    v-else-if="getExpiryHint(row, index)"
                    class="text-[10px] font-bold mt-1"
                    :class="getExpiryHint(row, index).tone === 'danger' ? 'text-danger' : 'text-warning'"
                  >
                    {{ getExpiryHint(row, index).text }}
                  </p>
                </template>
                <span v-else class="text-text-muted/50 text-[11px] block text-center">بدون تشغيلة</span>
              </td>

              <!-- 5. الكمية الافتتاحية -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <input
                    :ref="(el) => setCellRef(el, index, 'qty')"
                    type="number"
                    step="0.01"
                    min="0.01"
                    v-model.number="row.quantity"
                    @focus="handleFieldFocus($event)"
                    @input="recalculateRowSubtotal(row)"
                    @keydown="handleGenericKeydown($event, row, index, 'qty')"
                    class="invoice-cell-input-3d w-24 h-9 px-2 bg-surface-card border border-surface-border focus:border-primary rounded-xl text-center font-mono font-black text-sm text-primary outline-none"
                  />
                  <p
                    v-if="getValidationError(`items.${index}.quantity`)"
                    class="text-danger text-[10px] font-bold mt-1"
                  >
                    {{ getValidationError(`items.${index}.quantity`) }}
                  </p>
                </template>
                <span v-else class="text-text-muted/40 font-mono text-xs">—</span>
              </td>

              <!-- 6. تكلفة الوحدة -->
              <td class="px-3 py-2 text-center align-middle">
                <template v-if="row.item_id">
                  <input
                    :ref="(el) => setCellRef(el, index, 'cost')"
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="row.unit_cost"
                    @focus="handleFieldFocus($event)"
                    @input="recalculateRowSubtotal(row)"
                    @keydown="handleGenericKeydown($event, row, index, 'cost')"
                    class="invoice-cell-input-3d w-24 h-9 px-2 bg-surface-card border border-surface-border focus:border-primary rounded-xl text-center font-mono font-bold text-xs text-text-primary outline-none"
                  />
                  <p
                    v-if="getValidationError(`items.${index}.unit_cost`)"
                    class="text-danger text-[10px] font-bold mt-1"
                  >
                    {{ getValidationError(`items.${index}.unit_cost`) }}
                  </p>
                </template>
                <span v-else class="text-text-muted/40 font-mono text-xs">—</span>
              </td>

              <!-- 7. الإجمالي -->
              <td class="px-3 py-2 text-center align-middle font-mono font-black text-xs text-success">
                <template v-if="row.item_id">
                  {{ formatCurrency(computeRowSubtotal(row)) }}
                </template>
                <span v-else class="text-text-muted/40">—</span>
              </td>

              <!-- 8. الإجراءات -->
              <td class="px-3 py-2 text-center align-middle">
                <div class="flex items-center justify-center gap-1">
                  <button
                    v-if="isBatchesEnabled && row.item_id && getRowUsesBatchTracking(row)"
                    type="button"
                    @click="handleDuplicateBatchRow(index)"
                    class="p-1.5 text-info hover:bg-info/10 rounded-lg transition-colors cursor-pointer"
                    title="إضافة تشغيلة أخرى لنفس الصنف (Alt+B)"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    @click="handleRemoveRowWithFocus(index)"
                    class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
                    title="حذف السطر"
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
          </tbody>
        </table>
      </div>

      <!-- تذييل الجدول لإضافة سطر جديد -->
      <div
        class="px-4 py-2.5 bg-surface-ground/60 border-t border-surface-border flex justify-between items-center"
      >
        <button
          type="button"
          @click="handleAddNewLineWithFocus"
          class="text-xs font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
        >
          <span>+ إضافة سطر جديد (Ctrl + Enter)</span>
        </button>
        <span class="text-[11px] text-text-muted">
          يمكنك استخدام <code>العدد*الباركود</code> لإدخال كمية سريعة مباشرة.
        </span>
      </div>
    </div>

    <!-- قائمة المقترحات الطافية للبحث -->
    <Teleport to="body">
      <div
        v-if="activeDropdownIndex !== null && searchResults.length > 0"
        :style="dropdownStyle"
        class="fixed z-[9999] bg-surface-section border border-surface-border rounded-xl shadow-2xl overflow-hidden"
        dir="rtl"
      >
        <ul class="max-h-64 overflow-y-auto divide-y divide-surface-border/60 text-xs">
          <li
            v-for="(product, pIdx) in searchResults"
            :key="product.id"
            :ref="(el) => setDropdownItemRef(el, pIdx)"
            @mousedown.prevent="
              onSelectProduct(
                items[activeDropdownIndex],
                product,
                activeDropdownIndex,
                activeMultiplier,
                Boolean(product.matched_barcode),
              )
            "
            @mouseenter="highlightedProductIndex = pIdx"
            :class="[
              'px-3.5 py-2.5 cursor-pointer flex items-center justify-between transition-colors',
              highlightedProductIndex === pIdx
                ? 'bg-primary/10 text-primary'
                : 'text-text-primary hover:bg-surface-ground',
            ]"
          >
            <div class="flex flex-col text-right">
              <span class="font-bold">{{ product.name }}</span>
              <span class="text-[10px] text-text-muted font-mono">
                {{ product.id_display }}
                <template v-if="product.matched_barcode">
                  • باركود: {{ product.matched_barcode }}
                </template>
              </span>
            </div>
            <div class="text-left font-mono text-[11px]">
              <span class="font-bold text-text-secondary">التكلفة: {{ product.cost_display }}</span>
            </div>
          </li>
        </ul>
      </div>
    </Teleport>
  </div>
</template>
