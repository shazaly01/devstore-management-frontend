<!--src/views/items/components/QuickPriceModal.vue-->
<!-- تسعير الصنف من القائمة مباشرة (التكلفة ونسبة الربح وسعر البيع ومعامل التحويل) دون فتح شاشة التعديل الكاملة -->
<template>
  <div
    v-if="modelValue && item"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    dir="rtl"
    @click.self="requestLeave('close')"
    @keydown.esc="handleEscape"
  >
    <div
      class="w-full max-h-[92vh] overflow-y-auto bg-surface-section border border-surface-border rounded-2xl shadow-2xl"
      :class="showLists && draft.rows.length > 1 ? 'max-w-5xl' : 'max-w-2xl'"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-price-title"
    >
      <div
        class="px-5 py-4 border-b border-surface-border flex items-start justify-between gap-3 sticky top-0 z-10 bg-surface-section"
      >
        <div>
          <span class="text-[11px] font-bold text-primary">تسعير الصنف</span>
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
        <UnitPricingTable
          ref="pricingTable"
          :draft="draft"
          id-prefix="quick-price"
          :disabled="saving"
          :show-lists="showLists"
          :factor-lock="factorLock"
          @change="localError = ''"
          @submit="(goNext) => submit(goNext && hasNextItem)"
        />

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
          v-if="affectsStockCost"
          class="text-[11px] font-bold text-text-secondary bg-warning/10 border border-warning/30 p-2.5 rounded-lg"
        >
          الصنف له رصيد: التكلفة الجديدة تؤثر على ربح المبيعات القادمة، ولا تعدّل قيمة المخزون في
          الحسابات.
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
          <div class="flex flex-wrap items-center gap-4">
            <button
              type="button"
              class="text-xs font-bold text-primary hover:underline cursor-pointer disabled:opacity-50"
              :disabled="saving"
              @click="requestLeave('full-edit')"
            >
              فتح التعديل الكامل
            </button>
            <button
              v-if="isDirty"
              type="button"
              class="text-xs font-bold text-text-secondary hover:underline cursor-pointer disabled:opacity-50"
              :disabled="saving"
              @click="restoreSaved"
            >
              رجّع القيم القديمة
            </button>
          </div>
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
import UnitPricingTable from './UnitPricingTable.vue'
import {
  buildPayload,
  createDraft,
  createItemDraft,
  findInvalidRow,
  hasChanges,
  isCostChanged,
  isPriceChanged,
} from '@/utils/quickPrices'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  item: { type: Object, default: null },
  priceLists: { type: Array, default: () => [] },
  // معرفات الوحدات المستخدمة في مستندات (معاملها ثابت)، وnull حتى يصل الرد من الخادم
  usedUnitIds: { type: Array, default: null },
  hasNextItem: { type: Boolean, default: false },
  saving: { type: Boolean, default: false },
  serverError: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'save', 'full-edit'])

const draft = ref(createDraft())
const pricingTable = ref(null)
const showLists = ref(false)
const localError = ref('')
const pendingLeave = ref(null) // 'close' | 'full-edit'

const errorMessage = computed(() => localError.value || props.serverError)
const isDirty = computed(() => hasChanges(draft.value))
const hiddenListChanges = computed(() =>
  showLists.value
    ? 0
    : draft.value.rows.reduce(
        (count, row) =>
          count + draft.value.lists.filter((list) => isPriceChanged(row, list.id)).length,
        0,
      ),
)
const affectsStockCost = computed(
  () => Number(props.item?.current_stock) > 0 && draft.value.rows.some(isCostChanged),
)

const factorLock = (row) => {
  if (!props.usedUnitIds) return true
  return props.usedUnitIds.includes(row.id)
    ? 'الوحدة مستخدمة في فواتير أو حركات سابقة، فمعاملها ثابت'
    : false
}

const focusFirstInput = () => {
  nextTick(() => pricingTable.value?.focusFirst())
}

// الوحدة المستخدمة في مستندات لا يتغير معاملها، ولو تغيرت الوحدة التي بداخلها
const markUsedUnits = () => {
  for (const row of draft.value.rows) row.isUsed = Boolean(props.usedUnitIds?.includes(row.id))
}

const restoreSaved = () => {
  draft.value = createItemDraft(props.item, props.priceLists)
  markUsedUnits()
  localError.value = ''
  focusFirstInput()
}

watch(
  () => [props.modelValue, props.item, props.priceLists],
  ([isOpen, item]) => {
    if (!isOpen || !item) return
    restoreSaved()
    showLists.value = (item.units || []).some((unit) =>
      (unit.prices || []).some((price) => Number(price.price) > 0),
    )
    pendingLeave.value = null
  },
  { immediate: true },
)

watch(() => props.usedUnitIds, markUsedUnits)

// الخانات معطلة أثناء الحفظ، فيعود المؤشر إليها بعده (صنف تالٍ أو فشل الحفظ) ليكمل المستخدم من لوحة المفاتيح
watch(
  () => props.saving,
  (saving) => {
    if (!saving && props.modelValue) focusFirstInput()
  },
)

const leave = (target) => {
  pendingLeave.value = null
  if (target === 'full-edit') emit('full-edit', props.item)
  else emit('update:modelValue', false)
}

const requestLeave = (target) => {
  if (props.saving) return
  if (isDirty.value) pendingLeave.value = target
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
  const invalid = findInvalidRow(draft.value)
  if (invalid) {
    localError.value = `اكتب سعر أكبر من صفر لوحدة ${invalid.name}.`
    return
  }
  emit('save', { item: props.item, payload: buildPayload(draft.value), goNext })
}
</script>
