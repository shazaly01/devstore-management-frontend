<!--src/views/items/components/UnitPricingTable.vue-->
<!-- جدول تسعير وحدات الصنف المشترك: اكتب التكلفة أو نسبة الربح أو السعر في أي وحدة وتُحسب البقية تلقائياً -->
<template>
  <div class="space-y-3">
    <div class="pricing-scroll">
      <table class="pricing-table" :style="{ '--pricing-table-width': tableMinWidth }">
        <thead>
          <tr class="text-[11px] font-black text-text-muted">
            <th class="unit-column">الوحدة</th>
            <th
              v-for="column in columns"
              :key="column.key"
              :class="{ 'margin-column': column.key === 'margin' }"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody class="text-xs">
          <tr v-for="row in orderedRows" :key="row.id">
            <td class="unit-cell">
              <span class="block text-sm font-black text-text-primary">{{ row.name }}</span>
              <div
                v-if="!row.isBase"
                class="flex items-center gap-1.5 text-[11px] text-text-muted font-bold"
              >
                <template v-if="canEditFactor(row)">
                  <label :for="cellId(row, 'factor')">فيها</label>
                  <div class="w-16 shrink-0">
                    <AppCurrencyInput
                      :id="cellId(row, 'factor')"
                      :model-value="cleared === cellId(row, 'factor') ? null : row.factor"
                      :precision="4"
                      :disabled="disabled"
                      :input-class="inputClass(false, row.factor !== row.oldFactor, '!h-8 !px-2')"
                      @focus="frozenOrder = orderedRows.map((r) => r.id)"
                      @blur="finishEditing"
                      @update:model-value="(value) => updateCell(row, 'factor', value)"
                      @keydown="(event) => handleKeydown(event, row, 'factor')"
                    />
                  </div>
                  <span>{{ baseName }}</span>
                </template>
                <span v-else class="inline-flex items-center gap-1" :title="factorHint(row)">
                  {{ formatNumber(row.factor, 4) }} {{ baseName }}
                  <LockClosedIcon v-if="factorHint(row)" class="w-3 h-3" aria-hidden="true" />
                </span>
              </div>
            </td>

            <td v-for="column in columns" :key="column.key" :class="`cell-${column.kind}`">
              <label :for="cellId(row, column.key)" class="cell-label">
                {{ column.label }}<span class="sr-only"> - {{ row.name }}</span>
              </label>
              <AppCurrencyInput
                :id="cellId(row, column.key)"
                :model-value="cellValue(row, column)"
                :precision="column.kind === 'foreign' ? 4 : 2"
                :disabled="disabled"
                :placeholder="column.kind === 'list' ? 'بدون سعر' : '0'"
                :input-class="inputClass(isTyped(row, column), isChanged(row, column))"
                @blur="finishEditing"
                @update:model-value="(value) => updateCell(row, column.key, value)"
                @keydown="(event) => handleKeydown(event, row, column.key)"
              />
              <p v-if="isBelowCost(row, column)" class="cell-note font-bold text-danger">
                أقل من التكلفة
              </p>
              <button
                v-else-if="canRestore(row, column)"
                type="button"
                class="cell-note text-text-muted underline underline-offset-2 hover:text-primary cursor-pointer"
                title="إرجاع السعر القديم"
                :disabled="disabled"
                @click="updateCell(row, column.key, oldValue(row, column))"
              >
                كان {{ formatNumber(oldValue(row, column)) }}
              </button>
              <p v-else-if="showsOldValue(row, column)" class="cell-note text-text-muted">
                كان {{ formatNumber(oldValue(row, column)) }}
              </p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="draft.rows.length > 1 || showRounding"
      class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-text-secondary"
    >
      <label
        v-if="draft.rows.length > 1"
        class="flex items-center gap-2 min-h-9 cursor-pointer select-none"
      >
        <input
          type="checkbox"
          :checked="draft.linked"
          :disabled="disabled"
          class="h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
          @change="toggleLinked($event.target.checked)"
        />
        احسب باقي الوحدات
      </label>
      <label v-if="showRounding" class="flex items-center gap-2 min-h-9">
        تقريب المحسوب
        <select
          :value="draft.rounding"
          :disabled="disabled"
          class="h-9 rounded-lg border border-surface-border bg-surface-card text-text-primary px-2 text-xs font-bold focus:outline-none focus:border-primary cursor-pointer"
          @change="changeRounding($event.target.value)"
        >
          <option v-for="option in roundingOptions" :key="option.id" :value="option.id">
            {{ option.name }}
          </option>
        </select>
      </label>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { LockClosedIcon } from '@heroicons/vue/24/outline'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import {
  BASE_PRICE,
  ITEM_ROUNDING_RULES,
  ROUNDING_OPTIONS,
  isCostChanged,
  isPriceChanged,
  isPriceTyped,
  oldPriceOf,
  priceOf,
  saveRoundingPreference,
  setCost,
  setFactor,
  setLinked,
  setMargin,
  setPrice,
  setRounding,
  sortedRows,
} from '@/utils/quickPrices'

const props = defineProps({
  // مسودة تفاعلية من quickPrices.js، تُعدَّل بدوال المحرك فقط
  draft: { type: Object, required: true },
  idPrefix: { type: String, default: 'unit-pricing' },
  disabled: { type: Boolean, default: false },
  showLists: { type: Boolean, default: false },
  showRounding: { type: Boolean, default: true },
  // نص سبب قفل المعامل، أو true إن لم يُعرف بعد هل يمكن تعديله، أو false إن كان متاحاً
  factorLock: { type: Function, default: () => false },
  // عمود التكلفة الأجنبية: { name, costOf(row), setCost(row, value) }
  currency: { type: Object, default: null },
})

const emit = defineEmits(['change', 'submit'])

const cleared = ref(null) // خانة أفرغها المستخدم وما زال فيها: تبقى فارغة حتى لا تزاحمه القيمة التلقائية
const frozenOrder = ref(null) // ترتيب السطور لا يتبدل تحت يد المستخدم أثناء كتابة المعامل

const orderedRows = computed(() => {
  const rows = sortedRows(props.draft)
  if (!frozenOrder.value) return rows
  return rows.sort((a, b) => frozenOrder.value.indexOf(a.id) - frozenOrder.value.indexOf(b.id))
})
const baseName = computed(() => props.draft.rows.find((row) => row.isBase)?.name || 'وحدة أساسية')

const columns = computed(() => [
  ...(props.currency
    ? [{ key: 'foreign', kind: 'foreign', label: `التكلفة (${props.currency.name})` }]
    : []),
  { key: 'cost', kind: 'cost', label: 'التكلفة' },
  { key: 'margin', kind: 'margin', label: 'الربح %' },
  { key: BASE_PRICE, kind: 'price', label: 'سعر البيع' },
  ...(props.showLists
    ? props.draft.lists.map((list) => ({ key: list.id, kind: 'list', label: list.name }))
    : []),
])
const tableMinWidth = computed(() => `${200 + (columns.value.length - 1) * 118}px`)

const roundingOptions = computed(() => [
  ...ROUNDING_OPTIONS,
  ...ITEM_ROUNDING_RULES.filter((rule) => rule.id === props.draft.rounding),
])

const cellId = (row, key) => `${props.idPrefix}-${row.id}-${key}`
const isPriceKind = (column) => column.kind === 'price' || column.kind === 'list'

const formatNumber = (value, digits = 2) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(Number(value) || 0)

const isTyped = (row, column) => {
  if (column.kind === 'foreign') return Boolean(row.costInput) && row.costInput.foreign !== null
  if (column.kind === 'cost') return Boolean(row.costInput) && row.costInput.foreign === null
  if (column.kind === 'margin') return row.sale?.kind === 'margin'
  return isPriceTyped(row, column.key)
}

const isChanged = (row, column) => {
  if (column.kind === 'margin') return isTyped(row, column)
  return isPriceKind(column) ? isPriceChanged(row, column.key) : isCostChanged(row)
}

const cellValue = (row, column) => {
  if (cleared.value === cellId(row, column.key)) return null
  if (column.kind === 'margin') return row.value.margin
  let value = isPriceKind(column) ? priceOf(row, column.key) : row.value.cost
  if (column.kind === 'foreign') value = props.currency.costOf(row)
  // الصفر المكتوب يبقى ظاهراً حتى يكمل المستخدم كتابة رقم مثل 0.5
  if (isTyped(row, column)) return value
  return value ? Number(Number(value).toFixed(column.kind === 'foreign' ? 4 : 2)) : null
}

const oldValue = (row, column) => (isPriceKind(column) ? oldPriceOf(row, column.key) : row.old.cost)
const showsOldValue = (row, column) =>
  (column.kind === 'cost' || isPriceKind(column)) &&
  isChanged(row, column) &&
  oldValue(row, column) > 0
const canRestore = (row, column) =>
  isPriceKind(column) && !isTyped(row, column) && showsOldValue(row, column)
const isBelowCost = (row, column) => {
  if (!isPriceKind(column)) return false
  const price = priceOf(row, column.key)
  return price > 0 && row.value.cost > 0 && price + 0.009 < row.value.cost
}

const canEditFactor = (row) => !props.factorLock(row)
const factorHint = (row) => {
  const reason = props.factorLock(row)
  return typeof reason === 'string' ? reason : undefined
}

const inputClass = (typed, changed, size = '!h-10 !px-2.5') => {
  const state = typed
    ? '!border-primary !bg-surface-card'
    : changed
      ? '!border-primary/40 !bg-primary/10'
      : '!border-surface-border !bg-surface-card'
  return `${size} !rounded-lg !text-xs focus:!border-primary ${state}`
}

const updateCell = (row, key, value) => {
  cleared.value = value === null ? cellId(row, key) : null
  if (key === 'factor') setFactor(props.draft, row, value)
  else if (key === 'foreign') props.currency.setCost(row, value)
  else if (key === 'cost') setCost(props.draft, row, value)
  else if (key === 'margin') setMargin(props.draft, row, value)
  else setPrice(props.draft, row, key, value)
  emit('change')
}

const finishEditing = () => {
  cleared.value = null
  frozenOrder.value = null
}

const toggleLinked = (linked) => {
  setLinked(props.draft, linked)
  emit('change')
}

const changeRounding = (rule) => {
  setRounding(props.draft, rule)
  saveRoundingPreference(rule)
  emit('change')
}

const focusCell = (row, key) => {
  const input = document.getElementById(cellId(row, key))
  input?.focus()
  input?.select()
  return Boolean(input)
}

const handleKeydown = (event, row, key) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    const goNext = event.ctrlKey || event.metaKey
    if (goNext) emit('submit', true)
    else if (key === 'factor') focusCell(row, 'cost')
    else if (key === 'cost' || key === 'foreign') focusCell(row, 'margin')
    else emit('submit', false)
    return
  }

  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  const step = event.key === 'ArrowDown' ? 1 : -1
  const rows = orderedRows.value
  let index = rows.indexOf(row) + step
  while (rows[index] && !focusCell(rows[index], key)) index += step
}

/** الصنف الذي له تكلفة يبدأ من سعر أكبر وحدة، والصنف الجديد يبدأ من تكلفتها */
const focusFirst = () => {
  const row = orderedRows.value[0]
  if (row) focusCell(row, row.value.cost > 0 ? BASE_PRICE : 'cost')
}

defineExpose({ focusFirst })
</script>

<style scoped>
.pricing-scroll {
  overflow-x: auto;
}
.pricing-table {
  width: 100%;
  min-width: var(--pricing-table-width);
  table-layout: fixed;
  border-collapse: collapse;
  text-align: right;
}
.pricing-table th {
  padding: 0.375rem;
}
.pricing-table .unit-column {
  width: 9.5rem;
}
.pricing-table .margin-column {
  width: 5.5rem;
}
.pricing-table td {
  padding: 0.5rem 0.375rem;
  vertical-align: top;
  border-top: 1px solid rgb(var(--color-surface-border) / 0.6);
}
.cell-label {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.cell-note {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.6875rem;
  line-height: 1.2;
  text-align: right;
}

/* على الشاشات الضيقة تصبح كل وحدة بطاقة، فلا تتقطع الأرقام الكبيرة */
@media (max-width: 640px) {
  .pricing-table {
    display: block;
    min-width: 0;
  }
  .pricing-table thead {
    display: none;
  }
  .pricing-table tbody {
    display: block;
  }
  .pricing-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 4.5rem minmax(0, 1fr);
    gap: 0.5rem;
    padding: 0.75rem 0;
    border-top: 1px solid rgb(var(--color-surface-border) / 0.6);
  }
  .pricing-table td {
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .pricing-table .unit-cell {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.25rem;
  }
  .pricing-table .cell-foreign,
  .pricing-table .cell-list {
    grid-column: 1 / -1;
  }
  .cell-label {
    position: static;
    display: block;
    width: auto;
    height: auto;
    clip-path: none;
    margin-bottom: 0.25rem;
    font-size: 0.6875rem;
    font-weight: 700;
    color: rgb(var(--color-text-muted));
  }
}
</style>
