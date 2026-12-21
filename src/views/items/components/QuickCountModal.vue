<!--src/views/items/components/QuickCountModal.vue-->
<template>
  <div
    v-if="modelValue && item"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    dir="rtl"
    @click.self="closeModal"
    @keydown.esc="closeModal"
  >
    <div
      class="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-surface-section border-2 rounded-2xl shadow-2xl transition-all"
      :class="mode === 'opening_stock' ? 'border-success/50' : 'border-warning/50'"
    >
      <!-- الترويسة الملونة -->
      <div
        :class="[
          'px-5 py-4 border-b flex items-start justify-between gap-3 sticky top-0 z-10 backdrop-blur-sm',
          mode === 'opening_stock'
            ? 'bg-success/10 border-success/30'
            : 'bg-warning/10 border-warning/30',
        ]"
      >
        <div>
          <div class="flex items-center gap-2 flex-wrap">
            <span
              :class="[
                'px-2 py-0.5 text-[10px] font-black rounded-md border',
                mode === 'opening_stock'
                  ? 'bg-success/20 text-success border-success/40'
                  : 'bg-warning/20 text-warning border-warning/40',
              ]"
            >
              {{ mode === 'opening_stock' ? 'أرصدة أول المدة' : 'جرد فعلي / تسوية' }}
            </span>
            <h3 class="text-base font-black text-text-primary">{{ item.name }}</h3>
            <span
              v-if="usesBatchTracking"
              class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
            >
              تتبع تشغيلات
            </span>
          </div>
          <p class="text-[11px] text-text-secondary mt-1">
            {{ isWholesaleItem ? 'وحدة الجملة:' : 'الوحدة الصغرى:' }}
            <span class="font-bold">{{ displayUnitName || '-' }}</span>
            <template v-if="!(mode === 'stock_adjustment' && isBlindCount)">
              <span class="mx-2 text-text-muted">|</span>
              الرصيد الدفتري الحالي:
              <span class="font-mono font-bold text-text-primary">
                {{ displayStockLabel }}
              </span>
            </template>
            <template v-else>
              <span class="mx-2 text-text-muted">|</span>
              <span class="text-info font-bold">وضع الجرد الأعمى (الرصيد الدفتري مخفي)</span>
            </template>
          </p>
        </div>

        <button
          type="button"
          @click="closeModal"
          class="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-ground transition-colors cursor-pointer"
          title="إغلاق (Esc)"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <!-- المحتوى -->
      <div class="p-5 space-y-4">
        <!-- تنبيه أول المدة إذا كان للصنف رصيد حالي -->
        <div
          v-if="mode === 'opening_stock' && Number(item.current_stock || 0) > 0"
          class="p-3 rounded-xl bg-warning/10 border border-warning/40 text-xs text-warning flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span class="font-bold">
            هذا الصنف لديه رصيد حالي ({{ displayStockLabel }})؛
            بضاعة أول المدة ستُضاف فوقه.
          </span>
          <button
            v-if="canSwitchToAdjustment"
            type="button"
            @click="$emit('switch-mode', 'stock_adjustment')"
            class="px-2.5 py-1 rounded-lg bg-warning text-white font-bold text-[11px] shrink-0 cursor-pointer hover:opacity-90"
          >
            التبديل إلى تسوية جردية
          </button>
        </div>

        <!-- شريط التعامل مع الصنف المجرود سابقاً -->
        <div
          v-if="existingLines.length > 0"
          class="p-3 rounded-xl bg-info/10 border border-info/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <div class="text-xs">
            <span class="font-black text-info">مجرود سابقاً في هذه الجلسة:</span>
            <span class="font-mono font-bold text-text-primary mr-1">
              {{ existingSummaryLabel }}
            </span>
          </div>
          <div
            class="inline-flex bg-surface-section border border-surface-border rounded-lg p-0.5 shrink-0"
          >
            <button
              type="button"
              @click="setEntryMode('replace')"
              :class="[
                'px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer',
                entryMode === 'replace'
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              ]"
            >
              = استبدال الكمية
            </button>
            <button
              type="button"
              @click="setEntryMode('add')"
              :class="[
                'px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer',
                entryMode === 'add'
                  ? 'bg-success text-white shadow-sm'
                  : 'text-text-secondary hover:text-text-primary',
              ]"
            >
              + إضافة فوق المجرود
            </button>
          </div>
        </div>

        <!-- ==================== أ. الإدخال القياسي (بدون تشغيلات) ==================== -->
        <div v-if="!usesBatchTracking" class="space-y-2.5">
          <div class="flex items-center justify-between">
            <label class="text-xs font-black text-text-secondary">
              {{
                mode === 'opening_stock'
                  ? 'أدخل الكميات الافتتاحية لكل وحدة (يمكنك تعبئة أكثر من وحدة معاً):'
                  : 'أدخل الكمية الفعلية (يدعم كراتين + حبات فرط تلقائياً):'
              }}
            </label>
            <div v-if="mode === 'stock_adjustment'" class="flex items-center gap-1.5">
              <button
                v-if="!isBlindCount"
                type="button"
                @click="matchBookQtyStandard"
                class="px-2 py-1 text-[10px] font-bold rounded-md bg-success/10 text-success border border-success/30 hover:bg-success/20 cursor-pointer"
              >
                مطابقة الدفتري
              </button>
              <button
                type="button"
                @click="zeroAllStandard"
                class="px-2 py-1 text-[10px] font-bold rounded-md bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20 cursor-pointer"
              >
                تصفير (0)
              </button>
            </div>
          </div>

          <div
            v-for="(row, idx) in standardRows"
            :key="row.item_unit_id"
            class="grid grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-surface-ground border border-surface-border"
            :class="{
              'ring-2 ring-primary/40 border-primary/50':
                preferredUnitId && Number(row.item_unit_id) === Number(preferredUnitId),
            }"
          >
            <div class="col-span-4 sm:col-span-4">
              <div class="text-xs font-black text-text-primary">{{ row.unit_name }}</div>
              <div class="text-[10px] text-text-muted font-mono">
                المعامل: {{ row.conversion_factor }}
              </div>
            </div>

            <div :class="mode === 'opening_stock' ? 'col-span-4' : 'col-span-8'">
              <label class="block text-[10px] font-bold text-text-muted mb-1">
                {{ mode === 'opening_stock' ? 'الكمية' : 'الكمية الفعلية' }}
              </label>
              <input
                :ref="(el) => setStandardInputRef(el, row.item_unit_id, idx)"
                v-model="row.quantity"
                type="number"
                step="any"
                min="0"
                placeholder="0"
                @keydown="handleKeydown"
                class="w-full h-10 px-3 rounded-lg bg-surface-card border border-surface-border text-text-primary font-mono font-bold text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
              />
            </div>

            <div v-if="mode === 'opening_stock'" class="col-span-4">
              <label class="block text-[10px] font-bold text-text-muted mb-1">
                تكلفة الوحدة
                <span
                  v-if="Number(row.quantity) > 0 && Number(row.unit_cost) <= 0"
                  class="text-warning"
                >
                  (تنبيه: صفر!)
                </span>
              </label>
              <input
                v-model="row.unit_cost"
                type="number"
                step="any"
                min="0"
                placeholder="0.00"
                @keydown="handleKeydown"
                class="w-full h-10 px-3 rounded-lg bg-surface-card border text-text-primary font-mono font-bold text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
                :class="
                  Number(row.quantity) > 0 && Number(row.unit_cost) <= 0
                    ? 'border-warning'
                    : 'border-surface-border'
                "
              />
            </div>
          </div>
        </div>

        <!-- ==================== ب. الإدخال بالتشغيلات (Batches) ==================== -->
        <div v-else class="space-y-3">
          <div class="flex items-center justify-between">
            <label class="text-xs font-black text-text-secondary">
              {{
                mode === 'opening_stock'
                  ? 'تشغيلات أول المدة وتواريخ الصلاحية:'
                  : 'جرد التشغيلات الحالية (مرتبة حسب الأقرب انتهاءً FEFO):'
              }}
            </label>
            <button
              type="button"
              @click="addBatchRow"
              class="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-info/10 text-info border border-info/30 hover:bg-info/20 cursor-pointer"
            >
              + تشغيلة جديدة
            </button>
          </div>

          <div
            v-for="(row, idx) in batchRows"
            :key="row._key"
            class="p-3 rounded-xl border space-y-2.5"
            :class="
              row.isExpired && !isBlindCount
                ? 'bg-danger/5 border-danger/40'
                : 'bg-surface-ground border-surface-border'
            "
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-xs">
                <span
                  v-if="row.item_batch_id"
                  class="px-2 py-0.5 rounded bg-surface-section border border-surface-border font-mono font-bold text-text-primary"
                >
                  {{ row.batch_number }}
                </span>
                <span
                  v-else
                  class="px-2 py-0.5 rounded bg-info/10 text-info border border-info/30 text-[10px] font-bold"
                >
                  تشغيلة جديدة
                </span>
                <span v-if="row.item_batch_id && row.expiry_date" class="font-mono text-text-muted">
                  انتهاء: {{ row.expiry_date }}
                </span>
                <span
                  v-if="row.isExpired"
                  class="px-1.5 py-0.5 rounded bg-danger/15 text-danger text-[10px] font-bold"
                >
                  منتهية الصلاحية
                </span>
                <span
                  v-if="
                    row.item_batch_id && mode === 'stock_adjustment' && !isBlindCount
                  "
                  class="font-mono text-[11px] text-text-secondary"
                >
                  (دفتري: {{ formatQty(row.book_base_qty) }})
                </span>
              </div>

              <div class="flex items-center gap-1">
                <button
                  v-if="row.item_batch_id && mode === 'stock_adjustment' && !isBlindCount"
                  type="button"
                  @click="matchBatchRow(row)"
                  class="px-2 py-0.5 text-[10px] font-bold rounded bg-success/10 text-success border border-success/30 cursor-pointer"
                >
                  مطابقة
                </button>
                <button
                  v-if="row.item_batch_id && mode === 'stock_adjustment'"
                  type="button"
                  @click="row.quantity = 0"
                  class="px-2 py-0.5 text-[10px] font-bold rounded bg-danger/10 text-danger border border-danger/30 cursor-pointer"
                >
                  تصفير
                </button>
                <button
                  v-if="!row.item_batch_id && batchRows.length > 1"
                  type="button"
                  @click="removeBatchRow(idx)"
                  class="p-1 text-danger hover:bg-danger/10 rounded cursor-pointer"
                  title="حذف السطر"
                >
                  ×
                </button>
              </div>
            </div>

            <div class="grid grid-cols-12 gap-2">
              <div v-if="!row.item_batch_id" class="col-span-6 sm:col-span-3">
                <label class="block text-[10px] font-bold text-text-muted mb-1">رقم التشغيلة</label>
                <input
                  v-model="row.batch_number"
                  type="text"
                  placeholder="B-101"
                  class="w-full h-9 px-2.5 rounded-lg bg-surface-card border border-surface-border text-text-primary font-mono text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div v-if="!row.item_batch_id" class="col-span-6 sm:col-span-3">
                <label class="block text-[10px] font-bold text-text-muted mb-1">
                  الصلاحية (MM/YY أو تاريخ)
                </label>
                <input
                  v-model="row.expiry_date"
                  type="text"
                  placeholder="2027-06-30"
                  @blur="normalizeExpiryField(row)"
                  class="w-full h-9 px-2.5 rounded-lg bg-surface-card border border-surface-border text-text-primary font-mono text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div :class="!row.item_batch_id ? 'col-span-4 sm:col-span-2' : 'col-span-4'">
                <label class="block text-[10px] font-bold text-text-muted mb-1">الوحدة</label>
                <select
                  v-model="row.item_unit_id"
                  @change="onBatchUnitChange(row)"
                  class="w-full h-9 px-2 rounded-lg bg-surface-card border border-surface-border text-text-primary text-xs font-bold focus:outline-none focus:border-primary"
                >
                  <option v-for="u in item.units" :key="u.id" :value="u.id">
                    {{ u.unit_name }}
                  </option>
                </select>
              </div>

              <div :class="!row.item_batch_id ? 'col-span-4 sm:col-span-2' : 'col-span-4'">
                <label class="block text-[10px] font-bold text-text-muted mb-1">الكمية</label>
                <input
                  :ref="(el) => setBatchInputRef(el, idx)"
                  v-model="row.quantity"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  @keydown="handleKeydown"
                  class="w-full h-9 px-2.5 rounded-lg bg-surface-card border border-surface-border text-text-primary font-mono font-bold text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div
                v-if="mode === 'opening_stock'"
                :class="!row.item_batch_id ? 'col-span-4 sm:col-span-2' : 'col-span-4'"
              >
                <label class="block text-[10px] font-bold text-text-muted mb-1">التكلفة</label>
                <input
                  v-model="row.unit_cost"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0.00"
                  @keydown="handleKeydown"
                  class="w-full h-9 px-2.5 rounded-lg bg-surface-card border border-surface-border text-text-primary font-mono font-bold text-xs focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- ملخص فوري للنتيجة -->
        <div
          class="p-3 rounded-xl bg-surface-ground border border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div>
            <span class="text-text-muted">الإجمالي بالوحدة الصغرى:</span>
            <span class="font-mono font-black text-text-primary mr-1">
              {{ formatQty(totalEnteredBaseQty) }} {{ item.base_unit_name }}
            </span>
            <span
              v-if="entryMode === 'add' && existingLines.length > 0"
              class="text-success font-bold mr-2"
            >
              (سيُجمع فوق {{ existingSummaryLabel }})
            </span>
          </div>

          <div v-if="mode === 'opening_stock'" class="font-mono font-black text-success">
            القيمة: {{ formatCurrency(totalOpeningValue) }}
          </div>
          <div v-else-if="!isBlindCount && entryMode === 'replace'" class="font-mono font-black">
            <span
              v-if="Math.abs(previewDiff) < 0.0001"
              class="px-2 py-0.5 rounded bg-success/10 text-success"
            >
              مطابق للرصيد الدفتري
            </span>
            <span
              v-else-if="previewDiff > 0"
              class="px-2 py-0.5 rounded bg-info/10 text-info"
            >
              فائض: +{{ formatQty(previewDiff) }}
            </span>
            <span v-else class="px-2 py-0.5 rounded bg-danger/10 text-danger">
              عجز: {{ formatQty(previewDiff) }}
            </span>
          </div>
        </div>

        <p v-if="localError" class="text-xs font-bold text-danger bg-danger/10 p-2.5 rounded-lg">
          {{ localError }}
        </p>
      </div>

      <!-- تذييل الإجراءات -->
      <div
        class="px-5 py-3.5 border-t border-surface-border bg-surface-ground/60 flex flex-wrap items-center justify-between gap-2 sticky bottom-0"
      >
        <div class="text-[11px] text-text-muted hidden sm:block">
          <kbd class="px-1.5 py-0.5 rounded bg-surface-section border border-surface-border font-mono">
            Enter
          </kbd>
          حفظ وإغلاق
          <span class="mx-1.5">•</span>
          <kbd class="px-1.5 py-0.5 rounded bg-surface-section border border-surface-border font-mono">
            Ctrl+Enter
          </kbd>
          حفظ والتالي
        </div>

        <div class="flex items-center gap-2 mr-auto">
          <AppButton type="button" variant="secondary" size="sm" :disabled="saving" @click="closeModal">
            إلغاء (Esc)
          </AppButton>
          <AppButton
            v-if="hasNextItem"
            type="button"
            variant="outline"
            size="sm"
            :loading="saving"
            @click="submit(true)"
          >
            حفظ والتالي
          </AppButton>
          <AppButton
            type="button"
            variant="primary"
            size="sm"
            :loading="saving"
            @click="submit(false)"
          >
            {{ entryMode === 'add' ? 'إضافة وحفظ' : 'حفظ' }}
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import { formatCurrency } from '@/utils/formatters'
import { getAllowedUnitsForStore } from '@/utils/storeUnits'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  item: { type: Object, default: null },
  mode: { type: String, required: true }, // 'opening_stock' | 'stock_adjustment'
  existingLines: { type: Array, default: () => [] },
  preferredUnitId: { type: [Number, String], default: null },
  isBatchesEnabled: { type: Boolean, default: false },
  isBlindCount: { type: Boolean, default: false },
  hasNextItem: { type: Boolean, default: false },
  canSwitchToAdjustment: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'save', 'switch-mode'])

const entryMode = ref('replace')
const standardRows = ref([])
const batchRows = ref([])
const localError = ref('')
const standardInputRefs = new Map()
const batchInputRefs = new Map()
let batchKeyCounter = 0

const usesBatchTracking = computed(() => {
  if (!props.isBatchesEnabled || !props.item) return false
  if (typeof props.item.uses_batch_tracking === 'boolean') return props.item.uses_batch_tracking
  if (props.item.item_type === 'service' || props.item.is_composite) return false
  return props.item.track_batches !== false && props.item.track_batches !== 0
})

const isWholesaleItem = computed(() => Boolean(props.item?.store_wholesale_only))

const effectiveUnits = computed(() =>
  getAllowedUnitsForStore(props.item, isWholesaleItem.value),
)

const displayUnitName = computed(() =>
  isWholesaleItem.value
    ? props.item?.display_unit_name || effectiveUnits.value?.[0]?.unit_name || props.item?.base_unit_name
    : props.item?.base_unit_name,
)

const displayStockLabel = computed(() => {
  if (isWholesaleItem.value && props.item?.display_label) {
    return props.item.display_label
  }
  return `${formatQty(props.item?.current_stock ?? 0)} ${props.item?.base_unit_name || ''}`.trim()
})

const baseUnit = computed(() => {
  const units = effectiveUnits.value || []
  if (isWholesaleItem.value) return units[0]
  return (
    units.find((u) => Number(u.unit_id) === Number(props.item?.base_unit_id)) ||
    [...units].sort((a, b) => Number(a.conversion_factor) - Number(b.conversion_factor))[0] ||
    units[0]
  )
})

const existingSummaryLabel = computed(() => {
  if (!props.existingLines.length) return ''
  return props.existingLines
    .map((line) => {
      const qty =
        props.mode === 'opening_stock' ? Number(line.quantity || 0) : Number(line.physical_quantity || 0)
      const batchPrefix = line.batch_number ? `[${line.batch_number}] ` : ''
      return `${batchPrefix}${formatQty(qty)} ${line.unit_name || ''}`
    })
    .join(' + ')
})

const setStandardInputRef = (el, unitId, idx) => {
  if (el) {
    standardInputRefs.set(Number(unitId), el)
    if (idx === 0) standardInputRefs.set('first', el)
  }
}

const setBatchInputRef = (el, idx) => {
  if (el) batchInputRefs.set(idx, el)
}

const formatQty = (val) => {
  const num = Number(val || 0)
  return Number.isInteger(num) ? num : Number(num.toFixed(4))
}

const isDateExpired = (dateStr) => {
  if (!dateStr) return false
  const today = new Date().toISOString().slice(0, 10)
  return String(dateStr).slice(0, 10) < today
}

const normalizeExpiryField = (row) => {
  const raw = String(row.expiry_date || '').trim()
  if (!raw) return
  // دعم MM/YY أو MM/YYYY تلقائياً
  const shortMatch = raw.match(/^(\d{1,2})\s*[/\-]\s*(\d{2}|\d{4})$/)
  if (shortMatch) {
    const month = Number(shortMatch[1])
    let year = Number(shortMatch[2])
    if (year < 100) year += 2000
    if (month >= 1 && month <= 12) {
      const lastDay = new Date(year, month, 0).getDate()
      row.expiry_date = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
    }
  }
}

const buildRows = () => {
  localError.value = ''
  standardInputRefs.clear()
  batchInputRefs.clear()
  const units = effectiveUnits.value || []

  if (!usesBatchTracking.value) {
    standardRows.value = units.map((u) => {
      let prefillQty = ''
      let prefillCost = Number(u.cost || 0)

      if (entryMode.value === 'replace' && props.existingLines.length > 0) {
        const match = props.existingLines.find((l) => Number(l.item_unit_id) === Number(u.id))
        if (match) {
          prefillQty =
            props.mode === 'opening_stock' ? Number(match.quantity) : Number(match.physical_quantity)
          prefillCost = Number(match.unit_cost ?? u.cost ?? 0)
        }
      }

      return {
        item_unit_id: u.id,
        unit_name: u.unit_name,
        conversion_factor: Number(u.conversion_factor || 1),
        quantity: prefillQty,
        unit_cost: prefillCost,
      }
    })
  } else {
    const rows = []
    const defaultUnitId = Number(props.preferredUnitId || baseUnit.value?.id || units[0]?.id || 0)
    const defaultUnitObj = units.find((u) => Number(u.id) === defaultUnitId) || baseUnit.value

    if (props.mode === 'stock_adjustment') {
      const storeBatches = Array.isArray(props.item?.batches) ? props.item.batches : []
      for (const b of storeBatches) {
        const existingMatch =
          entryMode.value === 'replace'
            ? props.existingLines.find((l) => Number(l.item_batch_id) === Number(b.id))
            : null

        rows.push({
          _key: ++batchKeyCounter,
          item_batch_id: b.id,
          batch_number: b.batch_number,
          expiry_date: b.expiry_date ? String(b.expiry_date).slice(0, 10) : '',
          book_base_qty: Number(b.current_quantity || 0),
          isExpired: isDateExpired(b.expiry_date),
          item_unit_id: existingMatch ? existingMatch.item_unit_id : defaultUnitObj?.id,
          quantity: existingMatch ? Number(existingMatch.physical_quantity) : '',
          unit_cost: existingMatch
            ? Number(existingMatch.unit_cost ?? defaultUnitObj?.cost ?? 0)
            : Number(defaultUnitObj?.cost || 0),
        })
      }

      // إضافة تشغيلات جديدة سُجلت مسبقاً في المسودة ولم تُنشأ بعد
      if (entryMode.value === 'replace') {
        for (const l of props.existingLines) {
          if (!l.item_batch_id) {
            rows.push({
              _key: ++batchKeyCounter,
              item_batch_id: null,
              batch_number: l.batch_number || '',
              expiry_date: l.expiry_date ? String(l.expiry_date).slice(0, 10) : '',
              book_base_qty: 0,
              isExpired: false,
              item_unit_id: l.item_unit_id,
              quantity: Number(l.physical_quantity || 0),
              unit_cost: Number(l.unit_cost ?? defaultUnitObj?.cost ?? 0),
            })
          }
        }
      }
    } else if (entryMode.value === 'replace' && props.existingLines.length > 0) {
      for (const l of props.existingLines) {
        rows.push({
          _key: ++batchKeyCounter,
          item_batch_id: null,
          batch_number: l.batch_number || '',
          expiry_date: l.expiry_date ? String(l.expiry_date).slice(0, 10) : '',
          book_base_qty: 0,
          isExpired: false,
          item_unit_id: l.item_unit_id,
          quantity: Number(l.quantity || 0),
          unit_cost: Number(l.unit_cost ?? defaultUnitObj?.cost ?? 0),
        })
      }
    }

    if (rows.length === 0) {
      rows.push({
        _key: ++batchKeyCounter,
        item_batch_id: null,
        batch_number: '',
        expiry_date: '',
        book_base_qty: 0,
        isExpired: false,
        item_unit_id: defaultUnitObj?.id,
        quantity: '',
        unit_cost: Number(defaultUnitObj?.cost || 0),
      })
    }

    batchRows.value = rows
  }
}

const focusPrimaryInput = () => {
  nextTick(() => {
    if (!usesBatchTracking.value) {
      const target =
        (props.preferredUnitId && standardInputRefs.get(Number(props.preferredUnitId))) ||
        standardInputRefs.get('first')
      if (target) {
        target.focus()
        target.select()
      }
    } else {
      const firstBatch = batchInputRefs.get(0)
      if (firstBatch) {
        firstBatch.focus()
        firstBatch.select()
      }
    }
  })
}

watch(
  () => [props.modelValue, props.item?.id, props.mode],
  ([open]) => {
    if (open && props.item) {
      entryMode.value = 'replace'
      buildRows()
      focusPrimaryInput()
    }
  },
  { immediate: true },
)

const setEntryMode = (newMode) => {
  entryMode.value = newMode
  buildRows()
  focusPrimaryInput()
}

const addBatchRow = () => {
  const defaultUnitObj = baseUnit.value || props.item?.units?.[0]
  batchRows.value.push({
    _key: ++batchKeyCounter,
    item_batch_id: null,
    batch_number: '',
    expiry_date: '',
    book_base_qty: 0,
    isExpired: false,
    item_unit_id: defaultUnitObj?.id,
    quantity: '',
    unit_cost: Number(defaultUnitObj?.cost || 0),
  })
}

const removeBatchRow = (idx) => {
  batchRows.value.splice(idx, 1)
}

const onBatchUnitChange = (row) => {
  const unit = (props.item?.units || []).find((u) => Number(u.id) === Number(row.item_unit_id))
  if (unit) row.unit_cost = Number(unit.cost || 0)
}

const matchBatchRow = (row) => {
  const unit = (props.item?.units || []).find((u) => Number(u.id) === Number(row.item_unit_id))
  const factor = Number(unit?.conversion_factor || 1)
  row.quantity = formatQty(Number(row.book_base_qty || 0) / factor)
}

const matchBookQtyStandard = () => {
  const stockBase = Number(props.item?.current_stock || 0)
  const bId = baseUnit.value?.id
  standardRows.value.forEach((r) => {
    r.quantity = Number(r.item_unit_id) === Number(bId) ? formatQty(stockBase) : 0
  })
}

const zeroAllStandard = () => {
  standardRows.value.forEach((r, idx) => {
    r.quantity = idx === 0 ? 0 : ''
  })
}

const getUnitFactor = (unitId) => {
  const unit = (props.item?.units || []).find((u) => Number(u.id) === Number(unitId))
  return Number(unit?.conversion_factor || 1)
}

const totalEnteredBaseQty = computed(() => {
  if (!usesBatchTracking.value) {
    return standardRows.value.reduce((sum, r) => {
      const q = Number(r.quantity)
      return sum + (Number.isFinite(q) && q > 0 ? q * r.conversion_factor : 0)
    }, 0)
  }
  return batchRows.value.reduce((sum, r) => {
    const q = Number(r.quantity)
    return sum + (Number.isFinite(q) && q > 0 ? q * getUnitFactor(r.item_unit_id) : 0)
  }, 0)
})

const totalOpeningValue = computed(() => {
  if (!usesBatchTracking.value) {
    return standardRows.value.reduce((sum, r) => {
      const q = Number(r.quantity)
      const c = Number(r.unit_cost)
      return sum + (Number.isFinite(q) && q > 0 && Number.isFinite(c) ? q * c : 0)
    }, 0)
  }
  return batchRows.value.reduce((sum, r) => {
    const q = Number(r.quantity)
    const c = Number(r.unit_cost)
    return sum + (Number.isFinite(q) && q > 0 && Number.isFinite(c) ? q * c : 0)
  }, 0)
})

const previewDiff = computed(() => {
  return totalEnteredBaseQty.value - Number(props.item?.current_stock || 0)
})

const handleKeydown = (e) => {
  if (e.key === 'Enter') {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) {
      submit(true)
    } else {
      submit(false)
    }
  }
}

const closeModal = () => {
  emit('update:modelValue', false)
}

const submit = (goNext = false) => {
  localError.value = ''
  const lines = []

  if (!usesBatchTracking.value) {
    for (const r of standardRows.value) {
      if (r.quantity === '' || r.quantity === null || r.quantity === undefined) continue
      const qty = Number(r.quantity)
      if (!Number.isFinite(qty) || qty < 0) {
        localError.value = 'يرجى إدخال أرقام صحيحة وغير سالبة.'
        return
      }
      if (props.mode === 'opening_stock' && qty <= 0) continue

      const line = {
        item_unit_id: Number(r.item_unit_id),
      }
      if (props.mode === 'opening_stock') {
        line.quantity = qty
        line.unit_cost = Math.max(0, Number(r.unit_cost || 0))
      } else {
        line.physical_quantity = qty
        line.unit_cost = Math.max(0, Number(r.unit_cost || 0))
      }
      lines.push(line)
    }

    if (lines.length === 0) {
      if (props.mode === 'stock_adjustment') {
        // السماح بتأكيد الصفر الصريح في التسوية الجردية
        const fallback = baseUnit.value || props.item?.units?.[0]
        if (fallback) {
          lines.push({
            item_unit_id: Number(fallback.id),
            physical_quantity: 0,
            unit_cost: Number(fallback.cost || 0),
          })
        }
      } else {
        localError.value = 'يرجى إدخال كمية أكبر من الصفر لوحدة واحدة على الأقل.'
        return
      }
    }
  } else {
    for (const r of batchRows.value) {
      if (r.quantity === '' || r.quantity === null || r.quantity === undefined) continue
      const qty = Number(r.quantity)
      if (!Number.isFinite(qty) || qty < 0) {
        localError.value = 'يرجى إدخال كميات صحيحة للتشغيلات.'
        return
      }
      if (props.mode === 'opening_stock' && qty <= 0) continue

      normalizeExpiryField(r)
      if (!r.item_batch_id && (!String(r.batch_number || '').trim() || !r.expiry_date)) {
        localError.value = 'يجب إدخال رقم التشغيلة وتاريخ الصلاحية لكل تشغيلة جديدة.'
        return
      }

      const line = {
        item_unit_id: Number(r.item_unit_id),
        item_batch_id: r.item_batch_id ? Number(r.item_batch_id) : null,
        batch_number: r.batch_number ? String(r.batch_number).trim() : null,
        expiry_date: r.expiry_date || null,
      }
      if (props.mode === 'opening_stock') {
        line.quantity = qty
        line.unit_cost = Math.max(0, Number(r.unit_cost || 0))
      } else {
        line.physical_quantity = qty
        line.unit_cost = Math.max(0, Number(r.unit_cost || 0))
      }
      lines.push(line)
    }

    if (lines.length === 0) {
      localError.value = 'يرجى إدخال كمية لتشغيلة واحدة على الأقل.'
      return
    }
  }

  emit('save', {
    payload: {
      item_id: Number(props.item.id),
      mode: entryMode.value,
      lines,
    },
    goNext,
  })
}
</script>
