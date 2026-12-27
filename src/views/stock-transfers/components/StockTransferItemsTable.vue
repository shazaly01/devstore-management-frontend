<!--src/views/stock-transfers/components/StockTransferItemsTable.vue-->
<template>
  <div class="invoice-stage-3d rounded-xl overflow-visible font-sans text-right" dir="rtl">
    <div
      class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-surface-border/70 bg-surface-section/80 rounded-t-xl"
    >
      <div class="flex items-center gap-2">
        <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
        <h3 class="text-xs font-black text-text-primary">الأصناف المطلوب تحويلها</h3>
        <span
          v-if="itemsLoading"
          class="text-[10px] font-bold text-primary px-2 py-0.5 rounded bg-primary/10"
        >
          جاري تحديث أرصدة المخزن المُرسل...
        </span>
      </div>

      <button
        v-if="!isReadOnly"
        type="button"
        @click="handleAddLineAndFocus"
        class="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 transition-colors cursor-pointer"
      >
        + إضافة سطر جديد
      </button>
    </div>

    <div
      v-if="!form.from_store_id"
      class="p-6 text-center text-xs font-bold text-text-muted bg-surface-section rounded-b-xl"
    >
      يرجى تحديد «المخزن المُرسل» أولاً لعرض الأصناف والأرصدة المتاحة للتحويل.
    </div>

    <div v-else class="overflow-x-auto">
      <table class="w-full text-right border-collapse min-w-[780px]">
        <thead class="invoice-thead-3d text-[11px] font-black">
          <tr>
            <th class="py-2.5 px-2 w-10 text-center">#</th>
            <th class="py-2.5 px-2 min-w-[230px]">الصنف / الباركود</th>
            <th class="py-2.5 px-2 w-32">وحدة القياس</th>
            <th v-if="isBatchesEnabled" class="py-2.5 px-2 min-w-[220px]">التشغيلة (Batch)</th>
            <th class="py-2.5 px-2 w-24 text-center">المتاح</th>
            <th class="py-2.5 px-2 w-28 text-center">الكمية المحوّلة</th>
            <th v-if="!isReadOnly" class="py-2.5 px-2 w-16 text-center">حذف</th>
          </tr>
        </thead>

        <tbody>
          <tr
            v-for="(row, index) in items"
            :key="row._uid || index"
            class="invoice-row-3d border-b border-surface-border/60"
            :class="[
              row.item_id ? 'invoice-row-filled' : 'invoice-row-empty',
              {
                'animate-flash-merge': row._flashing,
                'bg-danger/5':
                  isRowExceedingStock(row) || isRowDuplicate(index) || isRowQuantityInvalid(row),
              },
            ]"
          >
            <!-- رقم السطر -->
            <td class="py-2 px-2 text-center text-[11px] font-mono font-bold text-text-muted">
              {{ index + 1 }}
            </td>

            <!-- بحث فوري عن الصنف أو الباركود -->
            <td class="py-2 px-2 relative">
              <div class="flex flex-col gap-0.5">
                <input
                  :ref="(el) => setCellRef(el, index, 'name')"
                  v-model="row.item_name"
                  :readonly="isReadOnly"
                  type="text"
                  autocomplete="off"
                  placeholder="ابحث باسم الصنف أو امسح الباركود..."
                  @focus="openDropdown(index, $event)"
                  @input="onItemSearchInput(row, index, $event)"
                  @blur="closeDropdownDelayed"
                  @keydown="onSearchKeydown($event, row, index)"
                  class="w-full h-8 px-2.5 rounded-lg border text-xs font-bold text-text-primary placeholder:text-text-muted focus:outline-none transition-all"
                  :class="row.item_id ? 'invoice-input-seamless' : 'invoice-cell-input-3d bg-surface-card border-surface-border'"
                />
                <span
                  v-if="row.item_id"
                  class="text-[10px] font-mono text-text-muted pr-2"
                >
                  {{ row.item_id_display }}
                </span>
                <p
                  v-if="getValidationError(`items.${index}.item_id`)"
                  class="text-[10px] text-danger font-bold pr-1"
                >
                  {{ getValidationError(`items.${index}.item_id`) }}
                </p>
              </div>
            </td>

            <!-- وحدة القياس -->
            <td class="py-2 px-2">
              <select
                v-if="row.item_id"
                :ref="(el) => setCellRef(el, index, 'unit')"
                v-model="row.item_unit_id"
                :disabled="isReadOnly"
                @change="handleUnitChange(row)"
                class="w-full h-8 px-2 rounded-lg border invoice-pill-editable text-xs font-bold text-text-primary focus:outline-none cursor-pointer disabled:opacity-60"
              >
                <option
                  v-for="u in row.available_units"
                  :key="u.id"
                  :value="u.id"
                  class="bg-surface-section text-text-primary"
                >
                  {{ u.unit_name || u.unit?.name || 'وحدة' }}
                </option>
              </select>
              <span v-else class="text-[11px] text-text-muted pr-1">—</span>
            </td>

            <!-- عمود التشغيلة الشرطي عند تفعيل الباتشات فقط -->
            <td v-if="isBatchesEnabled" class="py-2 px-2">
              <div v-if="row.item_id && row.uses_batch_tracking" class="space-y-1">
                <div class="flex items-center gap-1">
                  <select
                    v-model="row.item_batch_id"
                    :disabled="isReadOnly"
                    @change="handleBatchChange(row)"
                    class="flex-1 h-8 px-2 rounded-lg border invoice-pill-editable text-[11px] font-bold text-text-primary focus:outline-none cursor-pointer disabled:opacity-60"
                  >
                    <option value="" class="bg-surface-section text-text-primary">
                      تلقائي (الأقرب انتهاءً - FEFO)
                    </option>
                    <option
                      v-for="batch in row.available_batches"
                      :key="batch.id"
                      :value="String(batch.id)"
                      class="bg-surface-section text-text-primary"
                    >
                      {{ formatBatchOption(batch, row) }}
                    </option>
                  </select>

                  <button
                    v-if="!isReadOnly && row.available_batches.length > 1"
                    type="button"
                    @click="duplicateRowForAnotherBatch(index)"
                    title="إضافة تشغيلة أخرى لنفس الصنف"
                    class="h-8 px-2 rounded-lg border border-info/40 bg-info/10 text-info hover:bg-info/20 text-[10px] font-black cursor-pointer shrink-0"
                  >
                    +باتش
                  </button>
                </div>

                <!-- عرض توزيعات التشغيلات الفعلية عند عرض سند مؤكد -->
                <div
                  v-if="row.batch_allocations && row.batch_allocations.length > 0"
                  class="flex flex-wrap gap-1"
                >
                  <span
                    v-for="alloc in row.batch_allocations"
                    :key="alloc.id"
                    class="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-info/10 text-info border border-info/25"
                  >
                    {{ alloc.batch_number }} ({{ formatSmart(alloc.quantity) }})
                  </span>
                </div>
              </div>
              <span v-else-if="row.item_id" class="text-[10px] font-bold text-text-muted">
                بدون تشغيلات
              </span>
              <span v-else class="text-[11px] text-text-muted pr-1">—</span>
            </td>

            <!-- الرصيد المتاح -->
            <td class="py-2 px-2 text-center">
              <span
                v-if="row.item_id"
                class="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-xs font-mono font-bold"
                :class="
                  getRowAvailableQty(row) <= 0
                    ? 'bg-danger/10 text-danger border border-danger/30'
                    : 'bg-success/10 text-success border border-success/25'
                "
              >
                {{ formatSmart(getRowAvailableQty(row)) }}
              </span>
              <span v-else class="text-[11px] text-text-muted">—</span>
            </td>

            <!-- الكمية المحوّلة -->
            <td class="py-2 px-2">
              <div v-if="row.item_id" class="flex flex-col items-center gap-0.5">
                <input
                  :ref="(el) => setCellRef(el, index, 'qty')"
                  v-model.number="row.quantity"
                  :readonly="isReadOnly"
                  type="number"
                  min="0.0001"
                  step="any"
                  @input="recalculateRow(row)"
                  @keydown="onQtyKeydown($event, index)"
                  class="w-full h-8 px-2 text-center rounded-lg border text-xs font-mono font-black text-text-primary focus:outline-none transition-all"
                  :class="
                    isRowExceedingStock(row) || isRowQuantityInvalid(row)
                      ? 'border-danger bg-danger/10 text-danger'
                      : 'invoice-pill-editable'
                  "
                />
                <span v-if="isRowExceedingStock(row)" class="text-[9px] text-danger font-bold">
                  يتجاوز المتاح
                </span>
                <span v-else-if="isRowDestinationFractional(row)" class="text-[9px] text-warning font-bold">
                  يجب مضاعف كرتونة
                </span>
                <span v-else-if="isRowDuplicate(index)" class="text-[9px] text-danger font-bold">
                  سطر مكرر
                </span>
              </div>
              <span v-else class="block text-center text-[11px] text-text-muted">—</span>
            </td>

            <!-- حذف -->
            <td v-if="!isReadOnly" class="py-2 px-2 text-center">
              <button
                type="button"
                @click="removeRow(index)"
                title="حذف السطر"
                class="p-1.5 rounded-lg text-danger hover:bg-danger/10 transition-colors cursor-pointer"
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
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- قائمة نتائج البحث الطافية (Teleported لمنع القص داخل الجداول) -->
    <Teleport to="body">
      <div
        v-if="activeDropdownIndex !== null && searchResults.length > 0"
        :style="dropdownStyle"
        class="fixed z-[9999] bg-surface-section border border-surface-border rounded-xl shadow-2xl overflow-hidden text-right font-sans"
        dir="rtl"
      >
        <div class="max-h-64 overflow-y-auto divide-y divide-surface-border/50">
          <button
            v-for="(product, pIdx) in searchResults"
            :key="product.id"
            type="button"
            @mousedown.prevent="selectProduct(product, activeDropdownIndex, activeMultiplier)"
            @mouseenter="highlightedIndex = pIdx"
            class="w-full px-3 py-2 flex items-center justify-between gap-2 text-right transition-colors cursor-pointer"
            :class="pIdx === highlightedIndex ? 'bg-primary/15' : 'hover:bg-surface-ground'"
          >
            <div class="flex flex-col min-w-0">
              <span class="text-xs font-bold text-text-primary truncate">{{ product.name }}</span>
              <span class="text-[10px] text-text-muted font-mono">
                PRD-{{ product.id }}
                <template v-if="product.matched_barcode"> | {{ product.matched_barcode }}</template>
              </span>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <span
                v-if="isBatchesEnabled && product.uses_batch_tracking"
                class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-info/10 text-info border border-info/25"
              >
                تشغيلات
              </span>
              <span
                class="px-2 py-0.5 rounded text-[10px] font-mono font-bold"
                :class="
                  Number(product.current_stock) > 0
                    ? 'bg-success/10 text-success'
                    : 'bg-danger/10 text-danger'
                "
              >
                {{ formatStockBadge(product) }}
              </span>
            </div>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useToast } from 'vue-toastification'
import { useStoreStore } from '@/stores/storeStore'
import { useLookupStore } from '@/stores/lookupStore'
import {
  getDefaultUnitForStore,
  getDisplayStockInfo,
  getWholesaleUnit,
  isExactWholesaleMultiple,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

const props = defineProps({
  items: { type: Array, required: true },
  form: { type: Object, required: true },
  catalogItems: { type: Array, default: () => [] },
  itemsLoading: { type: Boolean, default: false },
  isBatchesEnabled: { type: Boolean, default: false },
  isReadOnly: { type: Boolean, default: false },
  hasAnyCost: { type: Boolean, default: true },
  getExpiryStatus: { type: Function, required: true },
  getRowUnitFactor: { type: Function, required: true },
  getBatchEffectiveBaseQty: { type: Function, required: true },
  getRowAvailableQty: { type: Function, required: true },
  recalculateRow: { type: Function, required: true },
  isRowQuantityInvalid: { type: Function, required: true },
  isRowExceedingStock: { type: Function, required: true },
  isRowDuplicate: { type: Function, required: true },
  getValidationError: { type: Function, required: true },
  applyProductToRow: { type: Function, required: true },
  handleUnitChange: { type: Function, required: true },
  handleBatchChange: { type: Function, required: true },
  duplicateRowForAnotherBatch: { type: Function, required: true },
  ensureTrailingEmptyRow: { type: Function, required: true },
  triggerAddNewEmptyLine: { type: Function, required: true },
  removeRow: { type: Function, required: true },
})

const toast = useToast()
const storeStore = useStoreStore()
const lookupStore = useLookupStore()

const fromStore = computed(
  () =>
    resolveStoreById(storeStore.stores, props.form?.from_store_id) ||
    resolveStoreById(lookupStore.stores, props.form?.from_store_id) ||
    resolveStoreById(lookupStore.transferSourceStores, props.form?.from_store_id),
)

const isFromStoreWholesale = computed(() => {
  if (fromStore.value) return Boolean(fromStore.value.wholesale_only)
  return Boolean(props.catalogItems?.[0]?.store_wholesale_only)
})

const prefersLargestUnit = computed(() =>
  storePrefersLargestUnit(fromStore.value, props.catalogItems?.[0]),
)

const isToStoreWholesale = computed(() => {
  const toStore =
    resolveStoreById(storeStore.stores, props.form?.to_store_id) ||
    resolveStoreById(lookupStore.transferDestinationStores, props.form?.to_store_id) ||
    resolveStoreById(lookupStore.stores, props.form?.to_store_id)
  return Boolean(toStore?.wholesale_only)
})

const formatStockBadge = (product) => {
  if (!prefersLargestUnit.value) return formatSmart(product.current_stock)
  return getDisplayStockInfo(product, isFromStoreWholesale.value, 'current_stock').label
}

const isRowDestinationFractional = (row) => {
  if (!isToStoreWholesale.value || !row?.item_id) return false
  const catalogMatch = (props.catalogItems || []).find((i) => Number(i.id) === Number(row.item_id))
  const units = catalogMatch?.units || row.available_units || []
  const largest = getWholesaleUnit(units)
  const largestFactor = Number(largest?.conversion_factor) > 0 ? Number(largest.conversion_factor) : 1
  const baseQty = (parseFloat(row.quantity) || 0) * (props.getRowUnitFactor(row) || 1)
  return !isExactWholesaleMultiple(baseQty, largestFactor)
}

const cellRefs = ref({})
const activeDropdownIndex = ref(null)
const highlightedIndex = ref(0)
const searchResults = ref([])
const activeMultiplier = ref(1)
const dropdownStyle = ref({ top: '0px', right: '0px', width: '480px' })

const setCellRef = (el, rowIdx, col) => {
  if (!cellRefs.value[rowIdx]) cellRefs.value[rowIdx] = {}
  if (el) cellRefs.value[rowIdx][col] = el
}

const focusCell = (rowIdx, col) => {
  nextTick(() => {
    const el = cellRefs.value[rowIdx]?.[col]
    if (el) {
      el.focus()
      if (typeof el.select === 'function') el.select()
    }
  })
}

const searchableCatalog = computed(() =>
  (props.catalogItems || []).map((item) => {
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
    return {
      ...item,
      all_barcodes: [...new Set([...directBarcodes, ...unitBarcodes])].filter(Boolean),
    }
  }),
)

const formatSmart = (val) => {
  const num = Number(val)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(num)
}

const formatBatchOption = (batch, row) => {
  const factor = props.getRowUnitFactor(row) || 1
  const qty = parseFloat((props.getBatchEffectiveBaseQty(batch) / factor).toFixed(4))
  const status = props.getExpiryStatus(batch.expiry_date)
  const tag =
    status === 'expired'
      ? ' [منتهية]'
      : status === 'expiring_soon'
        ? ' [قريبة]'
        : batch.is_active === false
          ? ' [موقوفة]'
          : ''
  return `${batch.batch_number} | ${batch.expiry_date || '-'} | متاح: ${formatSmart(qty)}${tag}`
}

const parseMultiplier = (raw) => {
  const match = String(raw || '')
    .trim()
    .match(/^(\d+(\.\d+)?)\s*[*xX×]\s*(.*)$/)
  if (match) {
    return { multiplier: parseFloat(match[1]) || 1, query: match[3].trim() }
  }
  return { multiplier: 1, query: String(raw || '').trim() }
}

const updatePosition = (el) => {
  if (!el) return
  const rect = el.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom
  const openUp = spaceBelow < 260 && rect.top > spaceBelow
  const width = Math.min(Math.max(rect.width, 460), window.innerWidth - 24)
  const right = Math.max(12, window.innerWidth - rect.right)

  dropdownStyle.value = openUp
    ? { bottom: `${window.innerHeight - rect.top + 4}px`, top: 'auto', right: `${right}px`, width: `${width}px` }
    : { top: `${rect.bottom + 4}px`, bottom: 'auto', right: `${right}px`, width: `${width}px` }
}

const runSearch = (rawText) => {
  const { multiplier, query } = parseMultiplier(rawText)
  activeMultiplier.value = multiplier
  const q = query.toLowerCase()

  if (!q) {
    searchResults.value = searchableCatalog.value.slice(0, 12)
    highlightedIndex.value = 0
    return
  }

  const hits = []
  for (const item of searchableCatalog.value) {
    const matchedBarcode = item.all_barcodes.find((b) => String(b).toLowerCase() === q)
    if (matchedBarcode) {
      hits.unshift({ ...item, matched_barcode: matchedBarcode })
    } else if (
      item.name?.toLowerCase().includes(q) ||
      `prd-${item.id}`.includes(q) ||
      String(item.id) === q
    ) {
      hits.push(item)
    }
    if (hits.length >= 12) break
  }

  searchResults.value = hits
  highlightedIndex.value = 0
}

const openDropdown = (index, event) => {
  if (props.isReadOnly) return
  activeDropdownIndex.value = index
  updatePosition(event.target)
  runSearch(props.items[index]?.item_name || '')
}

const onItemSearchInput = (row, index, event) => {
  if (props.isReadOnly) return
  if (row.item_id) {
    row.item_id = null
    row.item_unit_id = ''
    row.available_units = []
    row.uses_batch_tracking = false
    row.available_batches = []
    row.item_batch_id = ''
    row.batch_allocations = []
    row.base_stock = 0
    row.unit_cost = 0
    row.total_cost = 0
  }
  activeDropdownIndex.value = index
  updatePosition(event.target)
  runSearch(row.item_name)
}

const closeDropdownDelayed = () => {
  setTimeout(() => {
    activeDropdownIndex.value = null
    searchResults.value = []
  }, 180)
}

const selectProduct = (product, index, qty = 1) => {
  const row = props.items[index]
  if (!row) return

  if (!props.form.from_store_id) {
    toast.warning('يرجى تحديد المخزن المُرسل أولاً.')
    return
  }

  const defaultUnitId =
    getDefaultUnitForStore(product, isFromStoreWholesale.value, prefersLargestUnit.value)?.id || ''
  const itemUsesBatches = props.isBatchesEnabled && product.uses_batch_tracking

  // دمج تلقائي عند تكرار نفس الصنف والوحدة للأصناف بدون باتشات
  if (!itemUsesBatches) {
    const existingIdx = props.items.findIndex(
      (it, i) =>
        i !== index &&
        Number(it.item_id) === Number(product.id) &&
        String(it.item_unit_id) === String(defaultUnitId),
    )
    if (existingIdx !== -1) {
      const target = props.items[existingIdx]
      target.quantity = (parseFloat(target.quantity) || 0) + qty
      props.recalculateRow(target)
      target._flashing = true
      setTimeout(() => {
        target._flashing = false
      }, 750)
      row.item_name = ''
      activeDropdownIndex.value = null
      searchResults.value = []
      focusCell(index, 'name')
      return
    }
  }

  props.applyProductToRow(row, product, qty)
  activeDropdownIndex.value = null
  searchResults.value = []
  props.ensureTrailingEmptyRow()
  focusCell(index, 'qty')
}

const onSearchKeydown = (event, row, index) => {
  if (props.isReadOnly) return
  if (event.key === 'ArrowDown' && searchResults.value.length > 0) {
    event.preventDefault()
    highlightedIndex.value = Math.min(highlightedIndex.value + 1, searchResults.value.length - 1)
  } else if (event.key === 'ArrowUp' && searchResults.value.length > 0) {
    event.preventDefault()
    highlightedIndex.value = Math.max(highlightedIndex.value - 1, 0)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const exact = searchResults.value.find((r) => r.matched_barcode)
    const chosen = exact || searchResults.value[highlightedIndex.value]
    if (chosen) {
      selectProduct(chosen, index, activeMultiplier.value)
    }
  } else if (event.key === 'Escape') {
    activeDropdownIndex.value = null
    searchResults.value = []
  }
}

const onQtyKeydown = (event, index) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    props.ensureTrailingEmptyRow()
    focusCell(index + 1, 'name')
  }
}

const handleAddLineAndFocus = async () => {
  props.triggerAddNewEmptyLine()
  await nextTick()
  focusCell(props.items.length - 1, 'name')
}
</script>
