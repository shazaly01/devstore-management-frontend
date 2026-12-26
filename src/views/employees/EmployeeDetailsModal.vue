<!--src/views/employees/EmployeeDetailsModal.vue-->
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
      class="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-40 p-3 sm:p-4"
      @click.self="close"
    >
      <div
        class="bg-surface-section border border-surface-border border-t-4 border-t-primary rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-right font-sans"
        role="dialog"
        aria-modal="true"
        dir="rtl"
      >
        <!-- الترويسة -->
        <div
          class="px-5 py-4 bg-surface-header border-b border-surface-border flex flex-wrap justify-between items-center gap-3 shrink-0"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <h3 class="text-lg font-black text-text-primary">
              {{ employee?.name || 'حساب الموظف' }}
            </h3>
            <span v-if="employee?.job_title" class="text-xs font-bold text-text-muted">
              {{ employee.job_title }}
            </span>
            <AppBadge v-if="employee?.cost_center?.name" variant="info" size="xs" pill>
              {{ employee.cost_center.name }}
            </AppBadge>
            <AppBadge
              v-if="employee"
              :variant="employee.is_active ? 'success' : 'neutral'"
              size="xs"
              pill
              dot
            >
              {{ employee.is_active ? 'نشط' : 'غير نشط' }}
            </AppBadge>
          </div>

          <div class="flex items-center gap-2">
            <AppButton
              v-if="employee?.is_active && authStore.can('payment_voucher.create')"
              size="sm"
              @click="$emit('pay', employee)"
            >
              صرف
            </AppButton>
            <AppButton
              v-if="employee?.is_active && authStore.can('receipt_voucher.create')"
              size="sm"
              variant="secondary"
              @click="$emit('recover', employee)"
            >
              استرداد
            </AppButton>
            <AppButton
              v-if="lines.length > 0"
              size="sm"
              variant="secondary"
              @click="printStatement"
            >
              طباعة الكشف
            </AppButton>
            <button
              type="button"
              @click="close"
              class="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-card transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div class="p-5 overflow-y-auto flex-1 space-y-5 custom-scrollbar">
          <div v-if="statementLoading && !statementData" class="py-16 text-center text-text-muted text-sm">
            جاري تحميل كشف حساب الموظف...
          </div>

          <template v-else-if="statementData">
            <!-- الملخص: الراتب ± الرصيد − المشتريات = الباقي له -->
            <div class="rounded-xl bg-surface-card border border-surface-border overflow-hidden">
              <div class="divide-y divide-surface-border">
                <div
                  v-for="row in summaryRows"
                  :key="row.key"
                  class="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <span class="text-sm font-bold text-text-primary">
                    {{ row.label }}
                    <span v-if="row.hint" class="text-[11px] font-medium text-text-muted">({{ row.hint }})</span>
                  </span>
                  <span class="text-sm font-mono font-bold whitespace-nowrap" :class="row.tone">
                    <template v-if="row.value === null">-</template>
                    <template v-else>
                      <span dir="ltr">{{ row.value < 0 ? '−' : '+' }}</span>
                      {{ formatCurrency(Math.abs(row.value)) }}
                    </template>
                  </span>
                </div>
              </div>
              <div
                class="flex items-center justify-between gap-3 px-4 py-3 bg-surface-ground border-t border-surface-border"
              >
                <span class="text-sm font-black text-text-primary">
                  {{ expectedBalance < 0 ? 'الباقي عليه' : 'الباقي له' }}
                </span>
                <span class="text-xl font-black font-mono whitespace-nowrap" :class="toneFor(expectedBalance)">
                  {{ formatCurrency(Math.abs(expectedBalance)) }}
                </span>
              </div>
            </div>

            <!-- مشترياته التي ستُخصم من راتبه: حركات العميل المرتبط منذ آخر خصم (لا تتأثر بفلتر الفترة) -->
            <div v-if="hasPurchasesCustomer" class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h4 class="text-sm font-black text-text-primary">
                  مشترياته التي ستُخصم من راتبه
                  <span v-if="pendingPurchases.since_date" class="text-[11px] font-medium text-text-muted">
                    (بعد آخر خصم بتاريخ <span class="font-mono">{{ pendingPurchases.since_date }}</span>)
                  </span>
                </h4>
                <button
                  v-if="authStore.can('report.sub_ledger')"
                  type="button"
                  class="text-xs font-bold text-primary hover:underline cursor-pointer"
                  @click="openAllPurchases"
                >
                  كل مشترياته السابقة
                </button>
              </div>

              <div
                v-if="pendingLines.length === 0 && Number(pendingPurchases.carried_balance) === 0"
                class="py-6 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
              >
                لا توجد مشتريات بانتظار الخصم.
              </div>
              <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
                <table class="min-w-full text-xs text-right">
                  <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
                    <tr>
                      <th class="px-3 py-2.5">التاريخ</th>
                      <th class="px-3 py-2.5">البيان</th>
                      <th class="px-3 py-2.5">رقم المستند</th>
                      <th class="px-3 py-2.5">مشتريات</th>
                      <th class="px-3 py-2.5">مرتجع / سداد</th>
                      <th class="px-3 py-2.5">المتبقي</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-border bg-surface-card">
                    <tr v-if="Number(pendingPurchases.carried_balance) !== 0" class="bg-surface-ground/50">
                      <td class="px-3 py-2.5 font-mono text-text-muted">{{ pendingPurchases.since_date || '-' }}</td>
                      <td class="px-3 py-2.5 font-bold text-text-secondary" colspan="4">متبقٍ من قبل</td>
                      <td class="px-3 py-2.5 font-mono font-black text-danger">
                        {{ formatCurrency(pendingPurchases.carried_balance) }}
                      </td>
                    </tr>
                    <tr v-for="line in pendingLines" :key="line.id" class="hover:bg-surface-ground/60">
                      <td class="px-3 py-2.5 font-mono text-text-muted whitespace-nowrap">{{ line.date }}</td>
                      <td class="px-3 py-2.5">
                        <div class="flex items-center gap-2">
                          <AppBadge :variant="pendingKindMeta(line.kind).variant" size="xs" pill>
                            {{ pendingKindMeta(line.kind).label }}
                          </AppBadge>
                          <span class="text-text-primary font-bold truncate max-w-[240px]" :title="line.description">
                            {{ line.description }}
                          </span>
                        </div>
                      </td>
                      <td class="px-3 py-2.5 font-mono font-bold">
                        <button
                          v-if="line.sale_id"
                          type="button"
                          class="text-primary hover:underline cursor-pointer"
                          title="طباعة الفاتورة"
                          @click="printSale(line.sale_id)"
                        >
                          {{ line.document_number }}
                        </button>
                        <button
                          v-else-if="line.voucher_id"
                          type="button"
                          class="text-primary hover:underline cursor-pointer"
                          title="طباعة السند"
                          @click="printVoucher(line.voucher_id)"
                        >
                          {{ line.document_number }}
                        </button>
                        <span v-else class="text-text-secondary">{{ line.document_number || '-' }}</span>
                      </td>
                      <td class="px-3 py-2.5 font-mono font-bold text-danger">
                        {{ line.debit > 0 ? formatCurrency(line.debit) : '-' }}
                      </td>
                      <td class="px-3 py-2.5 font-mono font-bold text-success">
                        {{ line.credit > 0 ? formatCurrency(line.credit) : '-' }}
                      </td>
                      <td class="px-3 py-2.5 font-mono font-black whitespace-nowrap text-text-primary">
                        {{ formatCurrency(line.balance) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <p v-else class="text-[11px] text-text-muted">
              الشراء على الحساب غير مفعّل لهذا الموظف. يمكن تفعيله من تعديل بيانات الموظف.
            </p>

            <h4 class="text-sm font-black text-text-primary">حركة الراتب والسلف</h4>

            <!-- إجماليات الفترة -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-success">
                <div class="text-[11px] font-bold text-text-muted">إجمالي ما له (للفترة)</div>
                <div class="text-lg font-black font-mono text-success mt-1">
                  {{ formatCurrency(summary.total_credit || 0) }}
                </div>
                <div class="text-[10px] text-text-muted mt-0.5">رواتب مستحقة واستردادات</div>
              </div>

              <div class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-warning">
                <div class="text-[11px] font-bold text-text-muted">إجمالي ما صُرف له (للفترة)</div>
                <div class="text-lg font-black font-mono text-warning mt-1">
                  {{ formatCurrency(summary.total_debit || 0) }}
                </div>
                <div class="text-[10px] text-text-muted mt-0.5">رواتب مصروفة وسلف ومشتريات خُصمت</div>
              </div>
            </div>

            <!-- فلتر الفترة -->
            <div
              class="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-surface-ground border border-surface-border"
            >
              <div>
                <label class="block text-[11px] font-bold text-text-secondary mb-1">من تاريخ</label>
                <input
                  type="date"
                  v-model="dateFilters.from_date"
                  class="h-9 px-2.5 bg-surface-section border border-surface-border rounded-lg text-text-primary font-mono text-xs font-bold focus:border-primary outline-none"
                />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-text-secondary mb-1">إلى تاريخ</label>
                <input
                  type="date"
                  v-model="dateFilters.to_date"
                  class="h-9 px-2.5 bg-surface-section border border-surface-border rounded-lg text-text-primary font-mono text-xs font-bold focus:border-primary outline-none"
                />
              </div>
              <AppButton size="sm" :disabled="statementLoading" @click="loadStatement">
                عرض الفترة
              </AppButton>
              <AppButton
                v-if="dateFilters.from_date || dateFilters.to_date"
                size="sm"
                variant="secondary"
                @click="resetDateFilters"
              >
                عرض الكل
              </AppButton>
            </div>

            <!-- كشف الحساب -->
            <div
              v-if="lines.length === 0"
              class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
            >
              {{
                summary.from_date || summary.to_date
                  ? 'لا توجد رواتب أو سلف خلال الفترة المحددة.'
                  : 'لم تُسجَّل رواتب أو سلف لهذا الموظف بعد.'
              }}
            </div>
            <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
              <table class="min-w-full text-xs text-right">
                <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
                  <tr>
                    <th class="px-3 py-2.5">التاريخ</th>
                    <th class="px-3 py-2.5">البيان</th>
                    <th class="px-3 py-2.5">رقم المستند</th>
                    <th class="px-3 py-2.5">له</th>
                    <th class="px-3 py-2.5">صُرف له / عليه</th>
                    <th class="px-3 py-2.5">الرصيد</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-surface-border bg-surface-card">
                  <tr v-if="summary.from_date" class="bg-surface-ground/50">
                    <td class="px-3 py-2.5 font-mono text-text-muted">{{ summary.from_date }}</td>
                    <td class="px-3 py-2.5 font-bold text-text-secondary" colspan="4">رصيد سابق</td>
                    <td class="px-3 py-2.5 font-mono font-black" :class="toneFor(summary.previous_balance)">
                      {{ balanceText(summary.previous_balance) }}
                    </td>
                  </tr>
                  <tr v-for="line in lines" :key="line.id" class="hover:bg-surface-ground/60">
                    <td class="px-3 py-2.5 font-mono text-text-muted whitespace-nowrap">{{ line.date }}</td>
                    <td class="px-3 py-2.5">
                      <div class="flex items-center gap-2">
                        <AppBadge :variant="kindMeta(line.kind).variant" size="xs" pill>
                          {{ kindMeta(line.kind).label }}
                        </AppBadge>
                        <span class="text-text-primary font-bold truncate max-w-[240px]" :title="line.description">
                          {{ line.description }}
                        </span>
                      </div>
                    </td>
                    <td class="px-3 py-2.5 font-mono font-bold">
                      <button
                        v-if="line.voucher_id"
                        type="button"
                        class="text-primary hover:underline cursor-pointer"
                        title="طباعة السند"
                        @click="printVoucher(line.voucher_id)"
                      >
                        {{ line.document_number }}
                      </button>
                      <span v-else class="text-text-secondary">{{ line.document_number || '-' }}</span>
                    </td>
                    <td class="px-3 py-2.5 font-mono font-bold text-success">
                      {{ line.credit > 0 ? formatCurrency(line.credit) : '-' }}
                    </td>
                    <td class="px-3 py-2.5 font-mono font-bold text-warning">
                      {{ line.debit > 0 ? formatCurrency(line.debit) : '-' }}
                    </td>
                    <td class="px-3 py-2.5 font-mono font-black whitespace-nowrap" :class="toneFor(line.balance)">
                      {{ balanceText(line.balance) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useEmployeeStore } from '@/stores/employeeStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  employeeId: { type: [Number, String], default: null },
})

const emit = defineEmits(['update:modelValue', 'pay', 'recover'])

const router = useRouter()
const authStore = useAuthStore()
const employeeStore = useEmployeeStore()
const { statementData, statementLoading } = storeToRefs(employeeStore)

const dateFilters = ref({ from_date: '', to_date: '' })

const employee = computed(() => statementData.value?.employee || null)
const summary = computed(() => statementData.value?.summary || {})
const lines = computed(() => statementData.value?.lines || [])
const currentBalance = computed(() => Number(summary.value?.current_balance || 0))

const KIND_META = {
  opening: { label: 'افتتاحي', variant: 'neutral' },
  salary: { label: 'راتب', variant: 'success' },
  purchases: { label: 'خصم مشتريات', variant: 'danger' },
  payment: { label: 'صرف', variant: 'warning' },
  receipt: { label: 'استرداد', variant: 'info' },
  journal: { label: 'قيد', variant: 'neutral' },
}
const kindMeta = (kind) => KIND_META[kind] || KIND_META.journal

// مشتريات الموظف بانتظار الخصم من الراتب (من استجابة الكشف)
const pendingPurchases = computed(() => statementData.value?.pending_purchases || {})
const hasPurchasesCustomer = computed(() => Boolean(pendingPurchases.value.customer_id))
const pendingLines = computed(() => pendingPurchases.value.lines || [])
// الصافي محسوب في السيرفر بنفس معادلة معاينة ترحيل الرواتب
const expectedBalance = computed(() => Number(employee.value?.expected_balance || 0))

// أسطر الملخص التي ينتج عنها «الباقي له»
const summaryRows = computed(() => {
  const rows = []
  const [year, month] = String(employee.value?.salary_period || '').split('-')
  const salaryDue = Number(employee.value?.salary_due || 0)
  const isSalaryPosted =
    Boolean(employee.value?.is_active) && Number(employee.value?.basic_salary) > 0 && salaryDue === 0

  if (salaryDue > 0) {
    rows.push({ key: 'salary', label: `راتب شهر ${month}/${year}`, value: salaryDue, tone: 'text-success' })
  } else if (isSalaryPosted) {
    rows.push({
      key: 'salary',
      label: `راتب شهر ${month}/${year}`,
      hint: 'تم ترحيله وأصبح ضمن حسابه',
      value: null,
      tone: 'text-text-muted',
    })
  }

  if (currentBalance.value > 0) {
    rows.push({ key: 'balance', label: 'مستحق له ولم يُصرف', value: currentBalance.value, tone: 'text-success' })
  } else if (currentBalance.value < 0) {
    rows.push({ key: 'balance', label: 'سلف عليه', value: currentBalance.value, tone: 'text-danger' })
  }

  const purchases = Number(pendingPurchases.value.pending_amount || 0)
  if (purchases > 0) {
    rows.push({ key: 'purchases', label: 'مشترياته من المحل', value: -purchases, tone: 'text-danger' })
  }
  return rows
})

const PENDING_KIND_META = {
  opening: { label: 'افتتاحي', variant: 'neutral' },
  sale: { label: 'فاتورة', variant: 'danger' },
  return: { label: 'مرتجع', variant: 'success' },
  receipt: { label: 'سداد', variant: 'success' },
  payment: { label: 'صرف', variant: 'warning' },
  deduction: { label: 'خصم راتب', variant: 'info' },
  journal: { label: 'قيد', variant: 'neutral' },
}
const pendingKindMeta = (kind) => PENDING_KIND_META[kind] || PENDING_KIND_META.journal

const toneFor = (value) => (Number(value) > 0 ? 'text-success' : Number(value) < 0 ? 'text-danger' : 'text-text-secondary')
const balanceText = (value) => {
  const n = Number(value || 0)
  if (n === 0) return 'مسدد'
  return `${formatCurrency(Math.abs(n))} ${n > 0 ? 'له' : 'عليه'}`
}

const loadStatement = async () => {
  if (!props.employeeId) return
  try {
    await employeeStore.fetchStatement(props.employeeId, {
      from_date: dateFilters.value.from_date || undefined,
      to_date: dateFilters.value.to_date || undefined,
    })
  } catch {
    // الخطأ يُعالج في الـ store
  }
}

const resetDateFilters = () => {
  dateFilters.value = { from_date: '', to_date: '' }
  loadStatement()
}

const close = () => emit('update:modelValue', false)

const printVoucher = (voucherId) => {
  window.open(`/print/vouchers/${voucherId}`, '_blank')
}

const printSale = (saleId) => {
  window.open(`/print/sales/${saleId}`, '_blank')
}

// كل المشتريات السابقة وخصوماتها موجودة أصلاً في كشف حساب العميل المرتبط
const openAllPurchases = () => {
  router.push({
    name: 'SubLedgerReport',
    query: { sub_ledger_type: 'App\\Models\\Customer', sub_ledger_id: pendingPurchases.value.customer_id },
  })
}

// إعادة استخدام صفحة طباعة كشف الحساب المساعد القائمة بنفس هيكل بياناتها
const printStatement = () => {
  if (!employee.value) return
  sessionStorage.setItem(
    'printData',
    JSON.stringify({
      grandSummary: {
        grand_total_contract_value: summary.value.previous_balance || 0,
        grand_total_due_value: summary.value.total_debit || 0,
        grand_total_paid: summary.value.total_credit || 0,
        grand_total_remaining: summary.value.closing_balance || 0,
        total_companies: 1,
        total_projects: lines.value.length,
        title_override: `كشف حساب الموظف: ${employee.value.name} (الرصيد الموجب = له، السالب = عليه)`,
      },
      companiesSummary: lines.value.map((line) => ({
        id: line.id,
        name: line.description,
        license_number: line.date,
        projects_count: line.document_number || '-',
        total_contract_value: line.debit,
        total_due_value: line.credit,
        total_paid: line.credit - line.debit,
        total_remaining: line.balance,
      })),
    }),
  )
  const routeData = router.resolve({ name: 'SubLedgerPrint' })
  window.open(routeData.href, '_blank')
}

watch(
  () => [props.modelValue, props.employeeId],
  ([isOpen, id]) => {
    if (isOpen && id) {
      dateFilters.value = { from_date: '', to_date: '' }
      loadStatement()
    }
  },
  { immediate: true },
)

defineExpose({ refresh: loadStatement })
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgb(var(--color-surface-border));
  border-radius: 10px;
}
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}
</style>
