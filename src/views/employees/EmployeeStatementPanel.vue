<!--src/views/employees/EmployeeStatementPanel.vue-->
<!-- محتوى كشف حساب الموظف التفصيلي داخل نافذة الموظف (للإدارة) -->
<template>
  <div class="space-y-5">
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
        <p v-if="!hasPendingPurchases" class="text-xs text-text-muted">
          لا توجد مشتريات بانتظار الخصم من راتبه.
        </p>
        <h4 v-else class="text-sm font-black text-text-primary">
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

      <div v-if="hasPendingPurchases" class="overflow-x-auto rounded-xl border border-surface-border">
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
                  title="عرض أصناف الفاتورة"
                  @click="openInvoice(line.sale_id)"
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

    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="text-sm font-black text-text-primary">حركة الراتب والسلف</h4>
      <button
        v-if="!isPeriodFilterOpen"
        type="button"
        class="text-xs font-bold text-primary hover:underline cursor-pointer"
        @click="isPeriodFilterOpen = true"
      >
        تحديد فترة
      </button>
    </div>

    <!-- فلتر الفترة: يبقى ظاهراً ما دامت الفترة مطبقة حتى لا يُظن أن الكشف كامل -->
    <div
      v-if="isPeriodFilterOpen"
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
      <AppButton size="sm" :disabled="loading" @click="applyDateFilters">
        عرض الفترة
      </AppButton>
      <AppButton size="sm" variant="secondary" @click="closePeriodFilter">
        {{ isPeriodApplied ? 'عرض الكل' : 'إلغاء' }}
      </AppButton>
    </div>

    <!-- كشف الحساب -->
    <div
      v-if="lines.length === 0"
      class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
    >
      {{
        isPeriodApplied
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
        <tfoot class="bg-surface-ground border-t border-surface-border">
          <tr>
            <td class="px-3 py-2.5 font-black text-text-primary" colspan="3">
              {{ isPeriodApplied ? 'إجمالي الفترة' : 'الإجمالي' }}
            </td>
            <td class="px-3 py-2.5 font-mono font-black text-success">
              {{ formatCurrency(summary.total_credit || 0) }}
            </td>
            <td class="px-3 py-2.5 font-mono font-black text-warning">
              {{ formatCurrency(summary.total_debit || 0) }}
            </td>
            <td class="px-3 py-2.5 font-mono font-black whitespace-nowrap" :class="toneFor(summary.closing_balance)">
              {{ balanceText(summary.closing_balance) }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <PurchaseInvoiceDialog
      v-model="isInvoiceOpen"
      :sale-id="invoiceSaleId"
      :fetch-invoice="fetchInvoice"
      printable
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import employeeService from '@/services/employeeService'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import PurchaseInvoiceDialog from './PurchaseInvoiceDialog.vue'

const props = defineProps({
  statement: { type: Object, required: true },
  loading: { type: Boolean, default: false },
})

// يُطلب من الصفحة الأم إعادة تحميل الكشف بالفترة المختارة
const emit = defineEmits(['load'])

const router = useRouter()
const authStore = useAuthStore()

const dateFilters = ref({ from_date: '', to_date: '' })
const isPeriodFilterOpen = ref(false)
const isInvoiceOpen = ref(false)
const invoiceSaleId = ref(null)

const employee = computed(() => props.statement.employee || null)
const summary = computed(() => props.statement.summary || {})
const lines = computed(() => props.statement.lines || [])
const currentBalance = computed(() => Number(summary.value?.current_balance || 0))
const isPeriodApplied = computed(() => Boolean(summary.value.from_date || summary.value.to_date))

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
const pendingPurchases = computed(() => props.statement.pending_purchases || {})
const hasPurchasesCustomer = computed(() => Boolean(pendingPurchases.value.customer_id))
const pendingLines = computed(() => pendingPurchases.value.lines || [])
const hasPendingPurchases = computed(
  () => pendingLines.value.length > 0 || Number(pendingPurchases.value.carried_balance || 0) !== 0,
)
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

const applyDateFilters = () => emit('load', { ...dateFilters.value })

// إغلاق الفلتر يعيد الكشف كاملاً إن كانت هناك فترة مطبقة
const closePeriodFilter = () => {
  dateFilters.value = { from_date: '', to_date: '' }
  isPeriodFilterOpen.value = false
  if (isPeriodApplied.value) applyDateFilters()
}

const printVoucher = (voucherId) => {
  window.open(`/print/vouchers/${voucherId}`, '_blank')
}

const openInvoice = (saleId) => {
  invoiceSaleId.value = saleId
  isInvoiceOpen.value = true
}
const fetchInvoice = (saleId) => employeeService.getPurchaseInvoice(employee.value.id, saleId)

// كل المشتريات السابقة وخصوماتها موجودة أصلاً في كشف حساب العميل المرتبط
const openAllPurchases = () => {
  router.push({
    name: 'SubLedgerReport',
    query: { sub_ledger_type: 'App\\Models\\Customer', sub_ledger_id: pendingPurchases.value.customer_id },
  })
}
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}
</style>
