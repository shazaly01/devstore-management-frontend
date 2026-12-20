<!--src/views/stock-transfers/components/StockTransferFooter.vue-->
<template>
  <div
    class="grid grid-cols-1 lg:grid-cols-12 gap-3.5 text-right font-sans transition-colors duration-200 items-stretch"
    dir="rtl"
  >
    <!-- 1. ملاحظات سند التحويل (قابلة للطي) -->
    <div
      class="lg:col-span-5 p-3.5 bg-surface-section rounded-xl border border-surface-border shadow-xs flex flex-col justify-between"
    >
      <div>
        <div
          class="flex items-center justify-between border-b border-surface-border/80 pb-1.5 cursor-pointer select-none"
          @click="isNotesOpen = !isNotesOpen"
        >
          <div class="flex items-center gap-1.5">
            <label class="text-[11px] font-black text-text-primary cursor-pointer">
              ملاحظات وسبب التحويل
            </label>
            <span
              v-if="hasNotes"
              class="text-[9px] px-1.5 py-0.5 rounded font-bold bg-info/10 text-info border border-info/25"
            >
              مسجلة
            </span>
          </div>
          <span class="text-[10px] font-bold text-text-muted hover:text-primary">
            {{ isNotesOpen ? 'طي' : 'توسيع' }}
          </span>
        </div>

        <div
          v-if="!isNotesOpen"
          class="pt-2 text-[10px] text-text-muted cursor-pointer truncate"
          @click="isNotesOpen = true"
        >
          <span v-if="hasNotes" class="text-text-secondary font-semibold">{{ notesModel }}</span>
          <span v-else>لا توجد ملاحظات (انقر للكتابة)...</span>
        </div>

        <div v-show="isNotesOpen" class="pt-2">
          <textarea
            v-model="notesModel"
            :readonly="isReadOnly"
            rows="2"
            placeholder="مثال: تزويد فرع، نقل بضاعة قريبة الانتهاء، إعادة توزيع..."
            class="block w-full min-h-[72px] p-2.5 border border-surface-border rounded-lg bg-surface-ground text-text-primary placeholder:text-text-muted text-xs font-semibold focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none disabled:opacity-60"
          ></textarea>
        </div>
      </div>
    </div>

    <!-- 2. ملخص الكميات والتقييم بالتكلفة -->
    <div
      class="lg:col-span-7 p-4 bg-surface-section rounded-xl border border-surface-border border-t-4 border-t-primary shadow-xs flex flex-col justify-between space-y-3"
    >
      <div class="flex items-center justify-between border-b border-surface-border/80 pb-2">
        <h3 class="text-xs font-black text-text-primary flex items-center gap-1.5">
          <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
          <span>ملخص سند التحويل</span>
        </h3>
        <span class="text-[10px] font-bold text-text-muted">تقييم بالتكلفة (بدون أرباح)</span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <div class="p-2.5 rounded-xl border border-surface-border bg-surface-ground/50">
          <span class="block text-[10px] font-bold text-text-muted">عدد البنود</span>
          <span class="text-base font-mono font-black text-text-primary">{{ totalItems }}</span>
        </div>

        <div class="p-2.5 rounded-xl border border-surface-border bg-surface-ground/50">
          <span class="block text-[10px] font-bold text-text-muted">إجمالي الكمية الأساسية</span>
          <span class="text-base font-mono font-black text-text-primary">
            {{ formatSmart(totalBaseQuantity) }}
          </span>
        </div>

        <div
          class="col-span-2 sm:col-span-1 p-2.5 rounded-xl border border-primary/35 bg-primary/10"
        >
          <span class="block text-[10px] font-bold text-primary">إجمالي القيمة بالتكلفة</span>
          <span v-if="hasAnyCost" class="text-base font-mono font-black text-primary">
            {{ formatCurrency(totalCost) }}
          </span>
          <span v-else class="text-[11px] font-bold text-primary"> تُحتسب عند الاعتماد </span>
        </div>
      </div>

      <p v-if="getFieldError('items')" class="text-danger text-[10px] font-bold">
        {{ getFieldError('items') }}
      </p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { formatCurrency } from '@/utils/formatters'

const notesModel = defineModel('notes', { type: String, default: '' })

const props = defineProps({
  totalItems: { type: Number, default: 0 },
  totalBaseQuantity: { type: Number, default: 0 },
  totalCost: { type: Number, default: 0 },
  hasAnyCost: { type: Boolean, default: true },
  isReadOnly: { type: Boolean, default: false },
  validationErrors: { type: Object, default: () => null },
})

const isNotesOpen = ref(false)
const hasNotes = computed(
  () => typeof notesModel.value === 'string' && notesModel.value.trim().length > 0,
)

watch(
  () => props.validationErrors?.notes,
  (err) => {
    if (err) isNotesOpen.value = true
  },
)

const formatSmart = (val) => {
  const num = Number(val)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(num)
}

const getFieldError = (path) => {
  if (!props.validationErrors) return null
  return props.validationErrors[path]?.[0] || null
}
</script>
