<!--src/views/reports/financial/TrialBalanceReport.vue-->
<template>
  <div class="space-y-6 print:hidden text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">
          ميزان المراجعة بالأرصدة والمجاميع
        </h1>
        <p class="text-xs text-text-muted mt-1">
          تجميع الأرصدة الافتتاحية وحركات الفترة والأرصدة الختامية المدينة والدائنة مع تصعيد مجاميع
          الحسابات الرئيسية
        </p>
      </div>
    </div>

    <!-- بطاقة الفلاتر -->
    <AppCard>
      <div :class="['grid grid-cols-1 gap-4 items-end', filterGridClass]">
        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">
            من تاريخ الحركة
          </label>
          <input
            type="date"
            v-model="filters.from_date"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold font-mono outline-none transition-all cursor-pointer shadow-sm"
          />
        </div>

        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">
            إلى تاريخ الحركة
          </label>
          <input
            type="date"
            v-model="filters.to_date"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold font-mono outline-none transition-all cursor-pointer shadow-sm"
          />
        </div>

        <div v-if="fiscalYearsList.length > 0">
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">
            السنة المالية (اختياري)
          </label>
          <select
            v-model="filters.fiscal_year_id"
            @change="handleFiscalYearChange"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold outline-none transition-all cursor-pointer shadow-sm"
          >
            <option value="" class="bg-surface-section text-text-primary">كل السنوات</option>
            <option
              v-for="fy in fiscalYearsList"
              :key="fy.id"
              :value="fy.id"
              class="bg-surface-section text-text-primary"
            >
              {{ fy.name }} ({{ fy.status === 'open' ? 'مفتوحة' : 'مغلقة' }})
            </option>
          </select>
        </div>

        <div v-if="authStore.isBranchLocked || flatCostCenters.length > 0">
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">
            مركز التكلفة {{ authStore.isBranchLocked ? '' : '(اختياري)' }}
          </label>
          <div
            v-if="authStore.isBranchLocked"
            class="flex items-center justify-between w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground/75 text-text-primary text-xs font-bold select-none cursor-not-allowed"
            title="مركز التكلفة مثبت لهذا المستخدم ولا يمكن تغييره"
          >
            <span class="truncate">{{ lockedCostCenterName }}</span>
            <span class="text-[10px] text-text-muted font-medium shrink-0">مثبت للمستخدم</span>
          </div>
          <select
            v-else
            v-model="filters.cost_center_id"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold outline-none transition-all cursor-pointer shadow-sm"
          >
            <option value="" class="bg-surface-section text-text-primary">كل مراكز التكلفة</option>
            <option
              v-for="cc in flatCostCenters"
              :key="cc.id"
              :value="cc.id"
              class="bg-surface-section text-text-primary"
            >
              {{ cc.code }} - {{ cc.name }}
            </option>
          </select>
        </div>

        <div>
          <AppButton
            @click="handleFetch"
            :disabled="loading"
            class="w-full h-10 flex items-center justify-center font-bold shadow-sm"
          >
            <ArrowPathIcon class="w-4 h-4 ml-2" :class="{ 'animate-spin': loading }" />
            توليد ومطابقة الميزان
          </AppButton>
        </div>
      </div>

      <div
        v-if="selectedFiscalYear?.status === 'closed'"
        class="mt-4 pt-3 border-t border-surface-border flex items-center justify-between flex-wrap gap-2"
      >
        <label class="inline-flex items-center gap-2 text-xs font-bold text-text-secondary cursor-pointer select-none">
          <input
            type="checkbox"
            v-model="filters.exclude_closing"
            @change="handleFetch"
            class="w-4 h-4 rounded border-surface-border text-primary focus:ring-primary/30 cursor-pointer"
          />
          <span>عرض ميزان المراجعة قبل قيد الإقفال (إظهار أرصدة الإيرادات والمصروفات قبل التصفير)</span>
        </label>
      </div>
    </AppCard>

    <!-- بطاقات مؤشرات ميزان المراجعة بالأرصدة والمجاميع -->
    <div v-if="trialBalanceSummary" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success uppercase tracking-widest mb-1 font-bold">
          مجاميع الفترة (مدين / دائن)
        </div>
        <div class="text-base font-black text-success font-mono">
          {{ formatCurrency(trialBalanceSummary.total_period_debit || 0) }}
        </div>
        <div class="text-xs font-bold text-danger font-mono mt-0.5">
          دائن: {{ formatCurrency(trialBalanceSummary.total_period_credit || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary uppercase tracking-widest mb-1 font-bold">
          إجمالي الأرصدة الختامية المدينة
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ formatCurrency(trialBalanceSummary.total_closing_debit || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-warning bg-surface-section shadow-sm">
        <div class="text-[10px] text-warning uppercase tracking-widest mb-1 font-bold">
          إجمالي الأرصدة الختامية الدائنة
        </div>
        <div class="text-xl font-black text-warning font-mono">
          {{ formatCurrency(trialBalanceSummary.total_closing_credit || 0) }}
        </div>
      </AppCard>

      <AppCard
        class="p-4 border-r-4 bg-surface-section transition-all duration-300 shadow-sm"
        :class="isFullyBalanced ? 'border-r-success' : 'border-r-danger'"
      >
        <div
          class="text-[10px] uppercase tracking-widest mb-1 font-bold"
          :class="isFullyBalanced ? 'text-success' : 'text-danger'"
        >
          حالة اتزان الميزان بالأرصدة
        </div>
        <div
          class="text-xl font-black"
          :class="isFullyBalanced ? 'text-success' : 'text-danger'"
        >
          {{ isFullyBalanced ? 'متزن تماماً ✓' : 'غير متزن دفترياً' }}
        </div>
      </AppCard>
    </div>

    <!-- جدول ميزان المراجعة التفصيلي -->
    <AppCard>
      <AppTable :headers="tableHeaders" :items="trialBalanceList" :is-loading="loading">
        <template #cell-code="{ item }">
          <span
            class="font-mono text-xs"
            :class="item.is_parent ? 'text-primary font-black tracking-wider' : 'text-text-muted'"
          >
            #{{ item.code }}
          </span>
        </template>

        <template #cell-name="{ item }">
          <span
            :class="
              item.is_parent
                ? 'text-text-primary font-black pr-0 text-sm'
                : 'text-text-secondary font-medium pr-4 text-xs border-r border-surface-border'
            "
          >
            {{ item.name }}
          </span>
        </template>

        <template #cell-nature="{ item }">
          <span
            class="text-xs font-bold"
            :class="item.nature === 'مدين' ? 'text-success' : 'text-danger'"
          >
            {{ item.nature }}
          </span>
        </template>

        <template #cell-opening_debit="{ item }">
          <span
            class="font-mono text-xs font-bold"
            :class="item.is_parent ? 'text-text-primary font-black' : 'text-text-muted'"
          >
            {{ (item.opening_debit ?? 0) > 0 ? formatCurrency(item.opening_debit) : '-' }}
          </span>
        </template>

        <template #cell-opening_credit="{ item }">
          <span
            class="font-mono text-xs font-bold"
            :class="item.is_parent ? 'text-text-primary font-black' : 'text-text-muted'"
          >
            {{ (item.opening_credit ?? 0) > 0 ? formatCurrency(item.opening_credit) : '-' }}
          </span>
        </template>

        <template #cell-period_debit="{ item }">
          <span
            class="font-mono text-xs font-bold"
            :class="item.is_parent ? 'text-success font-black' : 'text-success/90'"
          >
            {{ item.period_debit > 0 ? formatCurrency(item.period_debit) : '-' }}
          </span>
        </template>

        <template #cell-period_credit="{ item }">
          <span
            class="font-mono text-xs font-bold"
            :class="item.is_parent ? 'text-danger font-black' : 'text-danger/90'"
          >
            {{ item.period_credit > 0 ? formatCurrency(item.period_credit) : '-' }}
          </span>
        </template>

        <template #cell-closing_debit="{ item }">
          <span
            v-if="(item.closing_debit ?? 0) > 0"
            class="font-mono text-xs font-bold rounded px-2 py-0.5"
            :class="
              item.is_parent
                ? 'text-text-primary bg-surface-ground border border-surface-border font-black'
                : 'text-primary bg-primary/10'
            "
          >
            {{ formatCurrency(item.closing_debit) }}
          </span>
          <span v-else class="font-mono text-xs text-text-muted">-</span>
        </template>

        <template #cell-closing_credit="{ item }">
          <span
            v-if="(item.closing_credit ?? 0) > 0"
            class="font-mono text-xs font-bold rounded px-2 py-0.5"
            :class="
              item.is_parent
                ? 'text-text-primary bg-surface-ground border border-surface-border font-black'
                : 'text-warning bg-warning/10'
            "
          >
            {{ formatCurrency(item.closing_credit) }}
          </span>
          <span v-else class="font-mono text-xs text-text-muted">-</span>
        </template>
      </AppTable>
    </AppCard>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useReportStore } from '@/stores/reportStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { formatCurrency } from '@/utils/formatters'
import { PrinterIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'

const router = useRouter()
const reportStore = useReportStore()
const costCenterStore = useCostCenterStore()
const authStore = useAuthStore()

const filters = ref({
  from_date: '',
  to_date: '',
  fiscal_year_id: '',
  cost_center_id: authStore.isBranchLocked ? authStore.userCostCenterId : '',
  exclude_closing: false,
})

const { trialBalanceList, trialBalanceSummary, fiscalYearsList, loading } =
  storeToRefs(reportStore)
const { flatCostCenters } = storeToRefs(costCenterStore)

const lockedCostCenterName = computed(() => {
  const matched = flatCostCenters.value?.find(
    (cc) => Number(cc.id) === Number(authStore.userCostCenterId),
  )
  return matched
    ? `${matched.code ? matched.code + ' - ' : ''}${matched.name}`
    : authStore.userCostCenter?.name || 'مركز التكلفة المثبت للمستخدم'
})

const selectedFiscalYear = computed(
  () => fiscalYearsList.value.find((fy) => String(fy.id) === String(filters.value.fiscal_year_id)) || null,
)

const handleFiscalYearChange = () => {
  if (selectedFiscalYear.value?.status !== 'closed') {
    filters.value.exclude_closing = false
  }
}

const filterGridClass = computed(() => {
  const count =
    3 +
    (fiscalYearsList.value.length > 0 ? 1 : 0) +
    (authStore.isBranchLocked || flatCostCenters.value.length > 0 ? 1 : 0)
  if (count >= 5) return 'md:grid-cols-5'
  if (count === 4) return 'md:grid-cols-4'
  return 'md:grid-cols-3'
})

const isFullyBalanced = computed(() => {
  const summary = trialBalanceSummary.value
  if (!summary) return true
  const periodsBalanced = summary.is_balanced ?? true
  const balancesBalanced = summary.is_balances_balanced ?? true
  return Boolean(periodsBalanced && balancesBalanced)
})

const tableHeaders = [
  { key: 'code', label: 'كود الحساب' },
  { key: 'name', label: 'الحساب المالي والبيان الدفتري' },
  { key: 'nature', label: 'الطبيعة' },
  { key: 'opening_debit', label: 'افتتاحي مدين' },
  { key: 'opening_credit', label: 'افتتاحي دائن' },
  { key: 'period_debit', label: 'حركة مدين' },
  { key: 'period_credit', label: 'حركة دائن' },
  { key: 'closing_debit', label: 'رصيد مدين' },
  { key: 'closing_credit', label: 'رصيد دائن' },
]

const handleFetch = () => {
  const cleanFilters = {}
  if (filters.value.from_date) cleanFilters.from_date = filters.value.from_date
  if (filters.value.to_date) cleanFilters.to_date = filters.value.to_date
  if (filters.value.fiscal_year_id) cleanFilters.fiscal_year_id = filters.value.fiscal_year_id
  if (authStore.isBranchLocked) {
    cleanFilters.cost_center_id = authStore.userCostCenterId
  } else if (filters.value.cost_center_id) {
    cleanFilters.cost_center_id = filters.value.cost_center_id
  }
  if (filters.value.exclude_closing && selectedFiscalYear.value?.status === 'closed') {
    cleanFilters.exclude_closing = 1
  }

  reportStore.fetchTrialBalance(cleanFilters)
}

const handlePrint = () => {
  if (!trialBalanceSummary.value || trialBalanceList.value.length === 0) return

  sessionStorage.setItem(
    'printData',
    JSON.stringify({
      grandSummary: {
        grand_total_contract_value: trialBalanceSummary.value.total_period_debit,
        grand_total_due_value: trialBalanceSummary.value.total_period_credit,
        grand_total_paid: trialBalanceSummary.value.is_balanced ? 1 : 0,
        grand_total_remaining: 0,
        total_companies: trialBalanceList.value.filter((a) => !a.is_parent).length,
        total_projects: trialBalanceList.value.filter((a) => a.is_parent).length,
        title_override: 'تقرير ميزان المراجعة المحاسبي العام للأرصدة والحركات',
      },
      companiesSummary: trialBalanceList.value.map((acc) => ({
        id: acc.id,
        name: acc.is_parent ? `[رئيسي] ${acc.name}` : `    ${acc.name}`,
        license_number: acc.code,
        projects_count: acc.nature,
        total_contract_value: acc.opening_balance,
        total_due_value: acc.period_debit,
        total_paid: acc.period_credit,
        total_remaining: acc.closing_balance,
      })),
    }),
  )

  const routeData = router.resolve({ name: 'PrintSummary' })
  window.open(routeData.href, '_blank')
}

onMounted(() => {
  reportStore.fetchFiscalYearsLookup()
  costCenterStore.fetchFlatCostCenters().catch(() => [])
  handleFetch()
})
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}

input[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.6;
}
</style>
