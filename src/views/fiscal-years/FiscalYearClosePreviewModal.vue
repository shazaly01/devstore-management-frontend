<!--src/views/fiscal-years/FiscalYearClosePreviewModal.vue-->
<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="modelValue"
      class="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      @click.self="handleClose"
    >
      <Transition
        appear
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div
          class="bg-surface-section border border-surface-border rounded-xl shadow-2xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto transform text-right font-sans"
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-preview-modal-title"
          dir="rtl"
        >
          <!-- الترويسة -->
          <div class="flex justify-between items-start border-b border-surface-border pb-3 mb-5 gap-3">
            <div class="flex items-start gap-3">
              <div class="p-2 rounded-lg bg-warning/10 border border-warning/30 text-warning shrink-0">
                <LockClosedIcon class="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="close-preview-modal-title"
                  class="text-lg font-bold text-text-primary leading-tight"
                >
                  معاينة جاهزية إقفال السنة المالية
                </h3>
                <p class="text-xs text-text-muted mt-1">
                  {{ displayYear?.name || 'السنة المالية' }}
                  <span v-if="displayYear?.start_date && displayYear?.end_date" class="font-mono mr-1">
                    ({{ displayYear.start_date }} ← {{ displayYear.end_date }})
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              :disabled="isClosing"
              @click="handleClose"
              class="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-ground transition-colors cursor-pointer disabled:opacity-50"
              aria-label="إغلاق"
            >
              <svg
                class="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          <!-- حالة التحميل -->
          <div v-if="loading" class="py-10 flex flex-col items-center justify-center gap-3">
            <ArrowPathIcon class="w-7 h-7 text-primary animate-spin" />
            <p class="text-sm font-semibold text-text-secondary">
              جاري فحص جاهزية الإقفال والمسودات المعلقة...
            </p>
          </div>

          <!-- حالة الخطأ -->
          <div
            v-else-if="error"
            class="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger flex flex-col gap-3"
          >
            <div class="flex items-start gap-2.5">
              <XCircleIcon class="w-5 h-5 shrink-0 mt-0.5" />
              <p class="text-sm font-semibold leading-relaxed">{{ error }}</p>
            </div>
            <div class="flex justify-end">
              <AppButton type="button" variant="outline" size="sm" @click="emit('retry')">
                <ArrowPathIcon class="w-4 h-4 ml-1.5" />
                إعادة المحاولة
              </AppButton>
            </div>
          </div>

          <!-- محتوى المعاينة -->
          <div v-else-if="preview" class="space-y-4">
            <!-- ملخص الإقفال المالي -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="p-3.5 rounded-xl bg-surface-ground border border-surface-border">
                <p class="text-xs font-semibold text-text-muted">إجمالي الإيرادات (3*)</p>
                <p class="text-base font-bold text-text-primary mt-1 font-mono">
                  {{ formatCurrency(preview.closing_summary?.total_revenues ?? 0) }}
                </p>
              </div>
              <div class="p-3.5 rounded-xl bg-surface-ground border border-surface-border">
                <p class="text-xs font-semibold text-text-muted">إجمالي المصروفات والتكلفة (4*)</p>
                <p class="text-base font-bold text-text-primary mt-1 font-mono">
                  {{ formatCurrency(preview.closing_summary?.total_expenses ?? 0) }}
                </p>
              </div>
              <div
                class="p-3.5 rounded-xl border"
                :class="netResultCardClass"
              >
                <p class="text-xs font-semibold" :class="netResultTextClass">
                  {{ preview.closing_summary?.outcome_label || 'صافي النتيجة' }}
                </p>
                <p class="text-base font-bold mt-1 font-mono" :class="netResultTextClass">
                  {{ formatCurrency(Math.abs(Number(preview.closing_summary?.net_result ?? 0))) }}
                </p>
              </div>
            </div>

            <!-- تفاصيل القيد المتوقع وعدد القيود -->
            <div class="p-3.5 rounded-xl bg-surface-ground/70 border border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div class="text-text-secondary leading-relaxed">
                <span class="font-bold text-text-primary">الترحيل المتوقع: </span>
                <template v-if="preview.closing_summary?.will_generate_closing_entry">
                  سيتم توليد قيد إقفال وتصفير الإيرادات والمصروفات وترحيل الصافي إلى
                  <span class="font-bold text-text-primary">
                    {{ preview.closing_summary?.retained_earnings_account_name }}
                    ({{ preview.closing_summary?.retained_earnings_account_code }})
                  </span>
                </template>
                <template v-else>
                  لا توجد أرصدة إيرادات أو مصروفات لتصفيرها؛ سيتم الإقفال دون توليد قيد إقفال.
                </template>
              </div>
              <AppBadge variant="info" size="xs" pill class="shrink-0 self-start sm:self-center">
                {{ preview.entries_count ?? 0 }} قيد مرتبط
              </AppBadge>
            </div>

            <!-- المسودات المعلقة -->
            <div class="p-3.5 rounded-xl border border-surface-border bg-surface-card">
              <div class="flex items-center justify-between gap-2 mb-2.5">
                <h4 class="text-xs font-bold text-text-primary">المسودات المعلقة داخل نطاق السنة</h4>
                <AppBadge
                  :variant="(preview.pending_drafts?.total ?? 0) > 0 ? 'danger' : 'success'"
                  size="xs"
                  pill
                  dot
                >
                  {{
                    (preview.pending_drafts?.total ?? 0) > 0
                      ? `${preview.pending_drafts.total} مسودة معلقة`
                      : 'لا توجد مسودات معلقة'
                  }}
                </AppBadge>
              </div>

              <div v-if="nonZeroDraftItems.length > 0" class="flex flex-wrap gap-2">
                <div
                  v-for="item in nonZeroDraftItems"
                  :key="item.key"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs font-bold"
                >
                  <span>{{ item.label }}:</span>
                  <span class="font-mono">{{ item.count }}</span>
                </div>
              </div>
              <p v-else class="text-xs text-text-muted">
                جميع فواتير المبيعات والمشتريات والسندات ومستندات المخزون داخل هذه الفترة معتمدة أو غير معلقة.
              </p>
            </div>

            <!-- موانع الإقفال -->
            <div
              v-if="preview.blockers?.length > 0"
              class="p-3.5 rounded-xl bg-danger/10 border border-danger/30 space-y-2"
            >
              <div class="flex items-center gap-2 text-danger">
                <XCircleIcon class="w-4 h-4 shrink-0" />
                <h4 class="text-xs font-bold">موانع تمنع إقفال السنة المالية حالياً:</h4>
              </div>
              <ul class="list-disc list-inside space-y-1 text-xs font-semibold text-danger leading-relaxed">
                <li v-for="(blocker, idx) in preview.blockers" :key="`blocker-${idx}`">
                  {{ blocker }}
                </li>
              </ul>
            </div>

            <!-- التحذيرات التشغيلية -->
            <div
              v-if="preview.warnings?.length > 0"
              class="p-3.5 rounded-xl bg-warning/10 border border-warning/30 space-y-2.5"
            >
              <div class="flex items-center gap-2 text-warning">
                <ExclamationTriangleIcon class="w-4 h-4 shrink-0" />
                <h4 class="text-xs font-bold">تنبيهات قبل الإقفال:</h4>
              </div>
              <ul class="list-disc list-inside space-y-1 text-xs font-semibold text-text-secondary leading-relaxed">
                <li v-for="(warning, idx) in preview.warnings" :key="`warning-${idx}`">
                  {{ warning }}
                </li>
              </ul>

              <div
                v-if="!preview.has_next_year && canCreateFiscalYear"
                class="flex justify-end pt-1"
              >
                <AppButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="isClosing"
                  @click="emit('create-next-year', preview.next_day_date)"
                >
                  <PlusIcon class="w-4 h-4 ml-1.5" />
                  فتح السنة المالية التالية ({{ preview.next_day_date }})
                </AppButton>
              </div>
            </div>

            <!-- شارة الجاهزية الكاملة -->
            <div
              v-if="preview.can_close && (!preview.warnings || preview.warnings.length === 0)"
              class="p-3 rounded-xl bg-success/10 border border-success/30 text-success flex items-center gap-2 text-xs font-bold"
            >
              <CheckCircleIcon class="w-4 h-4 shrink-0" />
              <span>السنة المالية جاهزة للإقفال الآن، والسنة التالية مفتوحة وجاهزة لاستقبال العمليات.</span>
            </div>

            <div
              v-if="preview.can_close"
              class="p-3 rounded-xl bg-info/10 border border-info/30 text-text-secondary text-[11px] leading-relaxed"
            >
              <span class="font-bold text-info">حماية تلقائية: </span>
              سيتم أخذ نسخة احتياطية مميزة ومحمية قبل الإقفال (تُستثنى من الحذف والتدوير التلقائي وتظهر في شاشة النسخ الاحتياطي).
              بعد الإقفال سيُمنع تعديل أو حذف أي حركة ضمن الفترة
              ({{ preview.fiscal_year?.start_date }} إلى {{ preview.fiscal_year?.end_date }}).
              ولتعديل أخطاء هذه السنة لاحقاً دون فقدان مبيعات السنة الجديدة استخدم
              <span class="font-bold text-text-primary">إعادة فتح السنة المالية</span>
              بدلاً من استعادة النسخة الاحتياطية.
            </div>
          </div>

          <!-- أزرار الإجراءات -->
          <div class="mt-6 pt-4 border-t border-surface-border flex justify-end gap-2.5">
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              :disabled="isClosing"
              @click="handleClose"
            >
              إلغاء
            </AppButton>
            <AppButton
              type="button"
              variant="warning"
              size="sm"
              :disabled="isConfirmDisabled"
              @click="emit('confirmed')"
            >
              <LockClosedIcon class="w-4 h-4 ml-1.5" />
              <span v-if="isClosing">جاري الإقفال...</span>
              <span v-else>تأكيد إغلاق السنة المالية</span>
            </AppButton>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  PlusIcon,
  XCircleIcon,
} from '@heroicons/vue/24/outline'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { formatCurrency } from '@/utils/formatters'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  fiscalYear: {
    type: Object,
    default: null,
  },
  preview: {
    type: Object,
    default: null,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: null,
  },
  isClosing: {
    type: Boolean,
    default: false,
  },
  canCreateFiscalYear: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'confirmed', 'retry', 'create-next-year'])

const DRAFT_LABELS = [
  { key: 'purchases', label: 'فواتير مشتريات' },
  { key: 'sales', label: 'فواتير مبيعات' },
  { key: 'vouchers', label: 'سندات مالية' },
  { key: 'opening_stocks', label: 'مستندات بضاعة أول مدة' },
  { key: 'stock_adjustments', label: 'تسويات جردية' },
  { key: 'stock_transfers', label: 'تحويلات مخزنية' },
]

const displayYear = computed(() => props.preview?.fiscal_year || props.fiscalYear)

const nonZeroDraftItems = computed(() => {
  const drafts = props.preview?.pending_drafts || {}
  return DRAFT_LABELS.map((meta) => ({
    ...meta,
    count: Number(drafts[meta.key] ?? 0),
  })).filter((item) => item.count > 0)
})

const netResultCardClass = computed(() => {
  const type = props.preview?.closing_summary?.outcome_type
  if (type === 'profit') return 'bg-success/10 border-success/30'
  if (type === 'loss') return 'bg-danger/10 border-danger/30'
  return 'bg-surface-ground border-surface-border'
})

const netResultTextClass = computed(() => {
  const type = props.preview?.closing_summary?.outcome_type
  if (type === 'profit') return 'text-success'
  if (type === 'loss') return 'text-danger'
  return 'text-text-secondary'
})

const isConfirmDisabled = computed(
  () => props.loading || Boolean(props.error) || !props.preview?.can_close || props.isClosing,
)

const handleClose = () => {
  if (props.isClosing) return
  emit('update:modelValue', false)
}
</script>
