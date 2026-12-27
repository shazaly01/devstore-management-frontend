<!--src/views/items/components/QuickPriceModal.vue-->
<!-- تعديل أسعار الصنف من القائمة مباشرة دون فتح شاشة التعديل الكاملة -->
<template>
  <div
    v-if="modelValue && item"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    dir="rtl"
    @click.self="requestLeave('close')"
    @keydown.esc="handleEscape"
  >
    <div
      class="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-surface-section border border-surface-border rounded-2xl shadow-2xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-price-title"
    >
      <div
        class="px-5 py-4 border-b border-surface-border flex items-start justify-between gap-3 sticky top-0 z-10 bg-surface-section"
      >
        <div>
          <span class="text-[11px] font-bold text-primary">تعديل الأسعار</span>
          <h3 id="quick-price-title" class="text-base font-black text-text-primary">
            {{ item.name }}
          </h3>
        </div>
        <button
          type="button"
          class="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-ground transition-colors cursor-pointer"
          title="إغلاق (Esc)"
          aria-label="إغلاق"
          @click="requestLeave('close')"
        >
          <XMarkIcon class="w-5 h-5" />
        </button>
      </div>

      <div class="p-5 space-y-4">
        <div class="overflow-x-auto">
          <table class="w-full text-right border-collapse">
            <thead>
              <tr class="border-b border-surface-border text-[11px] font-black text-text-muted">
                <th class="py-2 px-2">الوحدة</th>
                <th class="py-2 px-2">السعر الحالي</th>
                <th class="py-2 px-2 min-w-[140px]">السعر الجديد</th>
                <template v-if="showLists">
                  <th v-for="list in draft.lists" :key="list.id" class="py-2 px-2 min-w-[130px]">
                    {{ list.name }}
                  </th>
                </template>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-border/50 text-xs">
              <tr v-for="(row, index) in draft.rows" :key="row.id" class="align-top">
                <td class="py-3 px-2 font-bold text-text-primary whitespace-nowrap">
                  {{ row.name }}
                  <span
                    v-if="row.cost > 0"
                    class="block text-[10px] font-medium text-text-muted mt-0.5"
                  >
                    التكلفة: {{ formatPrice(row.cost) }}
                  </span>
                </td>
                <td class="py-3 px-2 font-mono text-text-secondary whitespace-nowrap">
                  {{ formatPrice(row.cells[BASE_PRICE].old) }}
                </td>
                <td v-for="key in visibleKeys" :key="key" class="py-2 px-2">
                  <AppCurrencyInput
                    :id="`quick-price-${row.id}-${key}`"
                    :ref="index === 0 && key === BASE_PRICE ? setFirstInput : undefined"
                    :model-value="row.cells[key].value || null"
                    :precision="2"
                    :disabled="saving"
                    :placeholder="key === BASE_PRICE ? '0' : 'بدون سعر'"
                    :input-class="inputClass(row.cells[key])"
                    :aria-label="`${columnName(key)} - ${row.name}`"
                    @update:model-value="(value) => handlePriceInput(row, key, value)"
                    @keydown="handleKeydown"
                  />
                  <p
                    v-if="isBelowCost(row, row.cells[key])"
                    class="text-[10px] font-bold text-danger mt-1"
                  >
                    أقل من التكلفة
                  </p>
                  <p
                    v-else-if="isAutoChanged(row.cells[key])"
                    class="text-[10px] text-text-muted mt-1"
                  >
                    تلقائي
                    <template v-if="key !== BASE_PRICE && row.cells[key].old > 0">
                      (كان {{ formatPrice(row.cells[key].old) }})
                    </template>
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <label
          v-if="draft.rows.length > 1"
          class="flex items-center gap-2 text-xs font-bold text-text-secondary cursor-pointer select-none w-fit"
        >
          <input
            type="checkbox"
            :checked="draft.linked"
            :disabled="saving"
            class="h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
            @change="setLinked(draft, $event.target.checked)"
          />
          باقي الوحدات تتغير مع {{ draft.rows[0].name }}
        </label>

        <button
          v-if="draft.lists.length > 0"
          type="button"
          class="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline cursor-pointer"
          :aria-expanded="showLists"
          @click="showLists = !showLists"
        >
          <ChevronDownIcon
            class="w-4 h-4 transition-transform"
            :class="showLists ? '' : 'rotate-90'"
          />
          أسعار الفئات
        </button>

        <p
          v-if="hiddenListChanges > 0"
          class="text-[11px] font-bold text-text-secondary bg-surface-ground p-2.5 rounded-lg"
        >
          أسعار الفئات ستتغير بنفس النسبة ({{ hiddenListChanges }} سعر).
        </p>

        <p
          v-if="errorMessage"
          role="alert"
          class="text-xs font-bold text-danger bg-danger/10 p-2.5 rounded-lg"
        >
          {{ errorMessage }}
        </p>
      </div>

      <div
        class="px-5 py-3.5 border-t border-surface-border bg-surface-section sticky bottom-0 flex flex-wrap items-center justify-between gap-2"
      >
        <template v-if="pendingLeave">
          <span class="text-xs font-bold text-warning">في تعديل ما اتحفظ، تتركه؟</span>
          <div class="flex items-center gap-2 mr-auto">
            <AppButton type="button" variant="secondary" size="sm" @click="cancelLeave">
              رجوع للتعديل
            </AppButton>
            <AppButton type="button" variant="danger" size="sm" @click="leave(pendingLeave)">
              ترك بدون حفظ
            </AppButton>
          </div>
        </template>
        <template v-else>
          <button
            type="button"
            class="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-50"
            :disabled="saving"
            @click="requestLeave('full-edit')"
          >
            فتح التعديل الكامل
          </button>
          <div class="flex items-center gap-2 mr-auto">
            <AppButton
              v-if="hasNextItem"
              type="button"
              variant="secondary"
              size="sm"
              title="Ctrl+Enter"
              :disabled="saving"
              @click="submit(true)"
            >
              حفظ والتالي
            </AppButton>
            <AppButton
              type="button"
              size="sm"
              title="Enter"
              :disabled="saving"
              @click="submit(false)"
            >
              {{ saving ? 'جاري الحفظ...' : 'حفظ' }}
            </AppButton>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { ChevronDownIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import AppButton from '@/components/ui/AppButton.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import {
  BASE_PRICE,
  buildPricesPayload,
  createPriceDraft,
  findInvalidCell,
  hasChanges,
  isCellChanged,
  setLinked,
  setPrice,
} from '@/utils/quickPrices'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  item: { type: Object, default: null },
  priceLists: { type: Array, default: () => [] },
  hasNextItem: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  serverError: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'save', 'full-edit'])

const draft = ref({ rows: [], lists: [], linked: false })
const showLists = ref(false)
const localError = ref('')
const pendingLeave = ref(null) // 'close' | 'full-edit'
let firstInput = null

const setFirstInput = (el) => {
  firstInput = el
}

const errorMessage = computed(() => localError.value || props.serverError)
const visibleKeys = computed(() =>
  showLists.value ? [BASE_PRICE, ...draft.value.lists.map((list) => list.id)] : [BASE_PRICE],
)
const hiddenListChanges = computed(() =>
  showLists.value
    ? 0
    : draft.value.rows.reduce(
        (count, row) =>
          count + draft.value.lists.filter((list) => isCellChanged(row.cells[list.id])).length,
        0,
      ),
)

const focusFirstInput = () => {
  nextTick(() => {
    firstInput?.focus()
    firstInput?.select()
  })
}

watch(
  () => [props.modelValue, props.item, props.priceLists],
  ([isOpen, item]) => {
    if (!isOpen || !item) return
    draft.value = createPriceDraft(item, props.priceLists)
    showLists.value = (item.units || []).some((unit) =>
      (unit.prices || []).some((price) => Number(price.price) > 0),
    )
    localError.value = ''
    pendingLeave.value = null
    focusFirstInput()
  },
  { immediate: true },
)

// بعد فشل الحفظ يعود المؤشر للسعر حتى يكمل المستخدم من لوحة المفاتيح
watch(
  () => props.serverError,
  (message) => {
    if (message) focusFirstInput()
  },
)

const formatPrice = (value) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(value) || 0)

const columnName = (key) =>
  key === BASE_PRICE ? 'السعر الجديد' : draft.value.lists.find((list) => list.id === key)?.name

const isAutoChanged = (cell) => !cell.manual && isCellChanged(cell)
const isBelowCost = (row, cell) =>
  row.cost > 0 && cell.value > 0 && isCellChanged(cell) && cell.value + 0.009 < row.cost

const inputClass = (cell) =>
  `!h-9 !px-2.5 !rounded-lg !text-xs !bg-surface-card focus:!border-primary ${
    isCellChanged(cell) ? '!border-primary' : '!border-surface-border'
  }`

const handlePriceInput = (row, key, value) => {
  localError.value = ''
  setPrice(draft.value, row, key, value)
}

const handleKeydown = (event) => {
  if (event.key !== 'Enter') return
  event.preventDefault()
  submit((event.ctrlKey || event.metaKey) && props.hasNextItem)
}

const leave = (target) => {
  pendingLeave.value = null
  if (target === 'full-edit') emit('full-edit', props.item)
  else emit('update:modelValue', false)
}

const requestLeave = (target) => {
  if (props.saving) return
  if (hasChanges(draft.value)) pendingLeave.value = target
  else leave(target)
}

const cancelLeave = () => {
  pendingLeave.value = null
  focusFirstInput()
}

const handleEscape = () => {
  if (pendingLeave.value) cancelLeave()
  else requestLeave('close')
}

const submit = (goNext) => {
  if (props.saving || pendingLeave.value) return
  const invalid = findInvalidCell(draft.value)
  if (invalid) {
    localError.value = `اكتب سعر أكبر من صفر لوحدة ${invalid.row.name}.`
    return
  }
  emit('save', { item: props.item, prices: buildPricesPayload(draft.value), goNext })
}
</script>
