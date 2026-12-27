<!--src/views/items/components/UnitPricingTable.vue-->
<!-- تسعير وحدات الصنف المشترك بين الشاشة الكاملة والنافذة السريعة: سطر واحد للوحدة الواحدة، وجدول مضغوط للوحدات المتعددة -->
<template>
  <div ref="root" class="space-y-3">
    <div class="pricing-scroll">
      <table
        class="pricing-table"
        :class="{ 'is-single': isSingle }"
        :style="{ '--pricing-table-width': tableMinWidth }"
      >
        <thead>
          <tr class="text-[11px] font-black text-text-muted">
            <th class="unit-column">الوحدة</th>
            <th class="factor-column">فيها كم؟</th>
            <th
              v-for="column in columns"
              :key="column.key"
              :class="{ 'margin-column': column.key === 'margin' }"
            >
              {{ column.label }}
            </th>
            <th v-if="$slots.barcodes" class="barcodes-column">الباركود</th>
            <th v-if="$slots.remove" class="remove-column"><span class="sr-only">حذف</span></th>
          </tr>
        </thead>
        <tbody class="text-xs">
          <tr v-for="row in orderedRows" :key="row.id">
            <td v-if="!isSingle" class="unit-cell">
              <slot name="unit" :row="row" :index="draft.rows.indexOf(row)">
                <span class="cell-text text-sm font-black text-text-primary">{{ row.name }}</span>
              </slot>
            </td>
            <td v-if="!isSingle" class="factor-cell">
              <UnitFactorInput
                v-if="!row.isBase"
                :draft="draft"
                :row="row"
                :input-id="cellId(row, 'factor')"
                :disabled="disabled"
                :locked="Boolean(factorLock(row))"
                :lock-reason="factorHint(row)"
                @focus="frozenOrder = orderedRows.map((r) => r.id)"
                @blur="frozenOrder = null"
                @change="emit('change')"
                @keydown="(event) => handleKeydown(event, row, 'factor')"
              />
              <span v-else class="cell-text text-[11px] font-bold text-text-muted">أصغر وحدة</span>
            </td>

            <td v-for="column in columns" :key="column.key" :class="`cell-${column.kind}`">
              <label
                v-if="isEditable(row, column)"
                :for="cellId(row, column.key)"
                class="cell-label"
              >
                {{ column.label }}<span class="sr-only"> - {{ row.name }}</span>
              </label>
              <span v-else class="cell-label">{{ column.label }}</span>

              <template v-if="isEditable(row, column)">
                <AppCurrencyInput
                  :id="cellId(row, column.key)"
                  :model-value="cellValue(row, column)"
                  :precision="column.kind === 'foreign' ? 4 : 2"
                  :disabled="disabled"
                  :placeholder="column.kind === 'list' ? 'بدون سعر' : '0'"
                  :input-class="inputClass(row, column)"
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
              </template>

              <!-- التكلفة تُكتب في وحدة الشراء وحدها، والضغط على رقم وحدة أخرى يجعلها وحدة الشراء -->
              <button
                v-else-if="isCostKind(column)"
                type="button"
                class="cell-text cell-cost-text font-mono font-bold text-text-secondary"
                :title="`كتابة التكلفة لوحدة ${row.name}`"
                :aria-label="`${column.label} - ${row.name}: ${readOnlyValue(row, column)}، اضغط للتعديل`"
                :disabled="disabled"
                @click="editCostIn(row, column.key)"
              >
                {{ readOnlyValue(row, column) }}
              </button>
              <span v-else class="cell-text font-mono font-bold text-text-secondary">{{
                readOnlyValue(row, column)
              }}</span>
            </td>

            <td v-if="$slots.barcodes" class="barcodes-cell">
              <span class="cell-label">الباركود</span>
              <slot name="barcodes" :row="row" :index="draft.rows.indexOf(row)" />
            </td>
            <td v-if="$slots.remove" class="remove-cell">
              <slot name="remove" :row="row" :index="draft.rows.indexOf(row)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="!isSingle" class="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
      <p class="text-[11px] text-text-muted">
        <span v-if="packSummary" class="font-bold text-text-secondary">{{ packSummary }}.</span>
        لو الشراء بوحدة أخرى، اضغط على رقم تكلفتها واكتب.
      </p>
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, useSlots } from 'vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import UnitFactorInput from './UnitFactorInput.vue'
import {
  BASE_PRICE,
  isCostChanged,
  isPriceChanged,
  isPriceTyped,
  oldPriceOf,
  priceOf,
  setCost,
  setMargin,
  setPrice,
  sortedRows,
} from '@/utils/quickPrices'

const props = defineProps({
  // مسودة تفاعلية من quickPrices.js، تُعدَّل بدوال المحرك فقط
  draft: { type: Object, required: true },
  idPrefix: { type: String, default: 'unit-pricing' },
  disabled: { type: Boolean, default: false },
  showLists: { type: Boolean, default: false },
  // نص سبب قفل المعامل، أو true إن لم يُعرف بعد هل يمكن تعديله، أو false إن كان متاحاً
  factorLock: { type: Function, default: () => false },
  // عمود التكلفة الأجنبية: { name, costOf(row), setCost(row, value) }
  currency: { type: Object, default: null },
})

const emit = defineEmits(['change', 'submit'])

const root = ref(null)
const costRowId = ref(null) // وحدة الشراء التي اختارها المستخدم لكتابة التكلفة
const cleared = ref(null) // خانة أفرغها المستخدم وما زال فيها: تبقى فارغة حتى لا تزاحمه القيمة التلقائية
const frozenOrder = ref(null) // ترتيب السطور لا يتبدل تحت يد المستخدم أثناء كتابة المعامل

const orderedRows = computed(() => {
  const rows = sortedRows(props.draft)
  if (!frozenOrder.value) return rows
  return rows.sort((a, b) => frozenOrder.value.indexOf(a.id) - frozenOrder.value.indexOf(b.id))
})

const isSingle = computed(() => props.draft.rows.length === 1)
/** وحدة الشراء: ما اختاره المستخدم، وإلا آخر وحدة كُتبت تكلفتها، وإلا أكبر وحدة */
const costRow = computed(
  () =>
    props.draft.rows.find((row) => row.id === costRowId.value) ||
    props.draft.rows.find((row) => row.costInput) ||
    orderedRows.value[0],
)

const columns = computed(() => [
  ...(props.currency
    ? [
        {
          key: 'foreign',
          kind: 'foreign',
          label: `${isSingle.value ? 'تكلفة الشراء' : 'التكلفة'} (${props.currency.name})`,
        },
      ]
    : []),
  { key: 'cost', kind: 'cost', label: isSingle.value ? 'تكلفة الشراء' : 'التكلفة' },
  { key: 'margin', kind: 'margin', label: isSingle.value ? 'هامش الربح %' : 'الربح %' },
  { key: BASE_PRICE, kind: 'price', label: isSingle.value ? 'سعر بيع الجمهور' : 'سعر البيع' },
  ...(props.showLists
    ? props.draft.lists.map((list) => ({ key: list.id, kind: 'list', label: list.name }))
    : []),
])
const slots = useSlots()
const tableMinWidth = computed(
  () => `${330 + (columns.value.length - 1) * 112 + (slots.barcodes ? 200 : 0)}px`,
)

/** الكرتونة = 72 قطعة */
const packSummary = computed(() => {
  const largest = orderedRows.value[0]
  const base = props.draft.rows.find((row) => row.isBase)
  if (!largest || !base || largest === base) return ''
  return `${largest.name} = ${formatNumber(largest.factor)} ${base.name}`
})

const cellId = (row, key) => `${props.idPrefix}-${row.id}-${key}`
const isPriceKind = (column) => column.kind === 'price' || column.kind === 'list'
const isCostKind = (column) => column.kind === 'cost' || column.kind === 'foreign'

/** الأسعار تُكتب لكل وحدة، والتكلفة لوحدة الشراء فقط، ونسبة الربح لأكبر وحدة فقط لأنها تسري على الكل */
const isEditable = (row, column) => {
  if (isCostKind(column)) return row === costRow.value
  return column.kind !== 'margin' || row === orderedRows.value[0]
}

const formatNumber = (value) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(value) || 0)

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

const readOnlyValue = (row, column) => {
  if (column.kind === 'margin') {
    return row.value.margin === null ? '—' : formatNumber(Number(row.value.margin).toFixed(1))
  }
  const value = cellValue(row, column)
  return value ? formatNumber(value) : '—'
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

const factorHint = (row) => {
  const reason = props.factorLock(row)
  return typeof reason === 'string' ? reason : ''
}

const inputClass = (row, column) => {
  const state = isTyped(row, column)
    ? '!border-primary !bg-surface-card'
    : isChanged(row, column)
      ? '!border-primary/40 !bg-primary/10'
      : '!border-surface-border !bg-surface-card'
  const size = column.kind === 'price' ? '!text-sm !font-black' : '!text-xs'
  return `!h-10 !px-2.5 !rounded-lg ${size} focus:!border-primary ${state}`
}

const updateCell = (row, key, value) => {
  cleared.value = value === null ? cellId(row, key) : null
  if (key === 'foreign') props.currency.setCost(row, value)
  else if (key === 'cost') setCost(props.draft, row, value)
  else if (key === 'margin') setMargin(props.draft, row, value)
  else setPrice(props.draft, row, key, value)
  emit('change')
}

const finishEditing = () => {
  cleared.value = null
}

const focusCell = (row, key) => {
  const input = document.getElementById(cellId(row, key))
  input?.focus()
  input?.select()
  return Boolean(input)
}

const editCostIn = (row, key) => {
  costRowId.value = row.id
  nextTick(() => focusCell(row, key))
}

const focusNextInput = (current) => {
  const inputs = [...root.value.querySelectorAll('input:not(:disabled)')]
  inputs[inputs.indexOf(current) + 1]?.focus()
}

const handleKeydown = (event, row, key) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    const goNext = event.ctrlKey || event.metaKey
    if (goNext) emit('submit', true)
    else if (key === BASE_PRICE || props.draft.lists.some((list) => list.id === key)) {
      emit('submit', false)
    } else focusNextInput(event.target)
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
  if (!row) return
  if (row.value.cost > 0) focusCell(row, BASE_PRICE)
  else focusCell(costRow.value, 'cost')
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
  width: 7.5rem;
}
.pricing-table .factor-column {
  width: 8.5rem;
}
.pricing-table .margin-column {
  width: 5.5rem;
}
.pricing-table .barcodes-column {
  width: 11rem;
}
.pricing-table .remove-column {
  width: 2.75rem;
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
.cell-text {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 2.5rem;
}
.cell-cost-text {
  padding-inline: 0.625rem;
  border: 1px dashed transparent;
  border-radius: 0.5rem;
  cursor: pointer;
}
.cell-cost-text:hover:not(:disabled),
.cell-cost-text:focus-visible {
  border-color: rgb(var(--color-primary) / 0.5);
  color: rgb(var(--color-primary));
  outline: none;
}
.cell-note {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.6875rem;
  line-height: 1.2;
  text-align: right;
}

/* الوحدة الواحدة: التكلفة ثم الربح ثم السعر في سطر واحد، وعنوان كل خانة فوقها */
.is-single,
.is-single tbody {
  display: block;
  min-width: 0;
}
.is-single thead {
  display: none;
}
.is-single tr {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}
.is-single td {
  padding: 0;
  border: 0;
  min-width: 0;
}
.is-single .cell-foreign {
  grid-column: 1 / -1;
}
.is-single .cell-label {
  position: static;
  display: block;
  width: auto;
  height: auto;
  clip-path: none;
  margin-bottom: 0.375rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgb(var(--color-text-muted));
}
.is-single .cell-price .cell-label {
  color: rgb(var(--color-primary));
}

/* على الشاشات الضيقة تصبح كل وحدة بطاقة، فلا تتقطع الأرقام الكبيرة */
@media (max-width: 640px) {
  .is-single tr {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr);
    gap: 0.5rem;
  }
  .pricing-table:not(.is-single) {
    display: block;
    min-width: 0;
  }
  .pricing-table:not(.is-single) thead {
    display: none;
  }
  .pricing-table:not(.is-single) tbody {
    display: block;
  }
  .pricing-table:not(.is-single) tr {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) 4.25rem minmax(0, 1.15fr);
    gap: 0.5rem;
    padding: 0.75rem 0;
    border-top: 1px solid rgb(var(--color-surface-border) / 0.6);
  }
  .pricing-table:not(.is-single) td {
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .pricing-table:not(.is-single) .factor-cell {
    grid-column: 2 / -1;
    padding-inline-end: 2.25rem;
  }
  .pricing-table:not(.is-single) .cell-foreign,
  .pricing-table:not(.is-single) .cell-list,
  .pricing-table:not(.is-single) .barcodes-cell {
    grid-column: 1 / -1;
  }
  .pricing-table:not(.is-single) .remove-cell {
    position: absolute;
    inset-block-start: 0.75rem;
    inset-inline-end: 0;
  }
  .pricing-table:not(.is-single) .cell-label {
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
