<!--src/views/reports/financial/SubLedgerSummaryReport.vue-->
<template>
  <div class="space-y-6 print:hidden text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">
          ملخص أرصدة الأستاذ المساعد والمطابقة
        </h1>
        <p class="text-xs text-text-muted mt-1">
          استعراض مجاميع أرصدة كافة الكيانات المساعدة ومطابقة إجماليها مع الحساب الحاكم في الأستاذ العام
        </p>
      </div>
    </div>

    <!-- بطاقة الفلاتر -->
    <AppCard>
      <div class="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 items-end">
        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">
            نوع الدفتر المساعد
          </label>
          <select
            v-model="filters.sub_ledger_type"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold outline-none transition-all cursor-pointer shadow-sm"
          >
            <option
              v-for="opt in subLedgerOptions"
              :key="opt.value"
              :value="opt.value"
              class="bg-surface-section text-text-primary"
            >
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">بحث بالاسم</label>
          <input
            type="text"
            v-model="filters.search"
            placeholder="اسم الكيان..."
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary placeholder:text-text-muted focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold outline-none transition-all shadow-sm"
          />
        </div>

        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">من تاريخ</label>
          <input
            type="date"
            v-model="filters.from_date"
            class="block w-full h-10 px-3 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 text-xs font-bold font-mono outline-none transition-all cursor-pointer shadow-sm"
          />
        </div>

        <div>
          <label class="block text-xs font-bold text-text-secondary uppercase mb-2">إلى تاريخ</label>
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
            <option value="" class="bg-surface-section text-text-primary">كل المراكز</option>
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
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 mt-4 pt-3 border-t border-surface-border">
        <label class="inline-flex items-center gap-2 text-xs font-bold text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            v-model="filters.only_non_zero"
            class="w-4 h-4 rounded border-surface-border text-primary focus:ring-primary/20"
          />
          إخفاء الحسابات ذات الرصيد الصفري بدون حركة
        </label>

        <AppButton
          @click="handleFetch"
          :disabled="loading"
          class="h-10 px-6 flex items-center justify-center font-bold shadow-sm"
        >
          <ArrowPathIcon class="w-4 h-4 ml-2" :class="{ 'animate-spin': loading }" />
          عرض ومطابقة الأرصدة
        </AppButton>
      </div>
    </AppCard>

    <!-- بطاقات مؤشرات المطابقة -->
    <div v-if="subLedgerSummaryMeta" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary font-bold uppercase mb-1">
          إجمالي الأستاذ المساعد ({{ subLedgerSummaryMeta.entities_count || 0 }} كيان)
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ formatCurrency(subLedgerSummaryMeta.total_closing_balance || 0) }}
        </div>
        <div class="text-[11px] text-text-muted mt-0.5">
          الطبيعة: {{ subLedgerSummaryMeta.nature_lbl }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-info bg-surface-section shadow-sm">
        <div class="text-[10px] text-info font-bold uppercase mb-1">
          رصيد الحساب الحاكم ({{ subLedgerSummaryMeta.control_account_code }})
        </div>
        <div class="text-xl font-black text-info font-mono">
          {{
            subLedgerSummaryMeta.control_account_balance === null ||
            subLedgerSummaryMeta.control_account_balance === undefined
              ? 'مخفي'
              : formatCurrency(subLedgerSummaryMeta.control_account_balance)
          }}
        </div>
        <div class="text-[11px] text-text-muted truncate mt-0.5">
          {{ subLedgerSummaryMeta.control_account_name || 'الحساب الإجمالي بالأستاذ العام' }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success font-bold uppercase mb-1">
          مجاميع حركة الفترة (مدين / دائن)
        </div>
        <div class="text-sm font-black text-success font-mono">
          مدين: {{ formatCurrency(subLedgerSummaryMeta.total_period_debit || 0) }}
        </div>
        <div class="text-sm font-black text-danger font-mono mt-0.5">
          دائن: {{ formatCurrency(subLedgerSummaryMeta.total_period_credit || 0) }}
        </div>
      </AppCard>

      <AppCard
        class="p-4 border-r-4 bg-surface-section shadow-sm"
        :class="
          subLedgerSummaryMeta.control_account_balance === null ||
          subLedgerSummaryMeta.control_account_balance === undefined
            ? 'border-r-info'
            : subLedgerSummaryMeta.is_reconciled
              ? 'border-r-success'
              : 'border-r-warning'
        "
      >
        <div
          class="text-[10px] font-bold uppercase mb-1"
          :class="
            subLedgerSummaryMeta.control_account_balance === null ||
            subLedgerSummaryMeta.control_account_balance === undefined
              ? 'text-info'
              : subLedgerSummaryMeta.is_reconciled
                ? 'text-success'
                : 'text-warning'
          "
        >
          حالة المطابقة مع الأستاذ العام
        </div>
        <div
          v-if="
            subLedgerSummaryMeta.control_account_balance === null ||
            subLedgerSummaryMeta.control_account_balance === undefined
          "
          class="text-sm font-bold text-info"
        >
          نطاق مقيد (بدون مطابقة إجمالية)
        </div>
        <div
          v-else
          class="text-lg font-black"
          :class="subLedgerSummaryMeta.is_reconciled ? 'text-success' : 'text-warning'"
        >
          {{ subLedgerSummaryMeta.is_reconciled ? 'متطابق تماماً ✓' : 'يوجد فارق مطابقة' }}
        </div>
        <div
          v-if="
            subLedgerSummaryMeta.control_account_balance !== null &&
            subLedgerSummaryMeta.control_account_balance !== undefined &&
            !subLedgerSummaryMeta.is_reconciled &&
            subLedgerSummaryMeta.reconciliation_diff !== null
          "
          class="text-xs font-mono font-bold text-warning mt-0.5"
        >
          الفارق: {{ formatCurrency(subLedgerSummaryMeta.reconciliation_diff) }}
        </div>
      </AppCard>
    </div>

    <!-- جدول الأرصدة المساعدة -->
    <AppCard>
      <AppTable :headers="tableHeaders" :items="subLedgerSummaryList" :is-loading="loading">
        <template #cell-sub_ledger_id="{ item }">
          <span class="font-mono text-xs text-text-muted">#{{ item.sub_ledger_id }}</span>
        </template>

        <template #cell-name="{ item }">
          <span class="font-bold text-text-primary text-xs">{{ item.name }}</span>
        </template>

        <template #cell-nature="{ item }">
          <span
            class="text-xs font-bold"
            :class="item.nature === 'مدين' ? 'text-success' : 'text-danger'"
          >
            {{ item.nature }}
          </span>
        </template>

        <template #cell-opening_balance="{ item }">
          <span class="font-mono text-xs font-bold text-text-secondary">
            {{ formatCurrency(item.opening_balance || 0) }}
          </span>
        </template>

        <template #cell-period_debit="{ item }">
          <span class="font-mono text-xs font-bold text-success">
            {{ (item.period_debit || 0) > 0 ? formatCurrency(item.period_debit) : '-' }}
          </span>
        </template>

        <template #cell-period_credit="{ item }">
          <span class="font-mono text-xs font-bold text-danger">
            {{ (item.period_credit || 0) > 0 ? formatCurrency(item.period_credit) : '-' }}
          </span>
        </template>

        <template #cell-closing_balance="{ item }">
          <span
            class="font-mono text-xs font-black rounded px-2 py-0.5 bg-primary/10 text-primary"
          >
            {{ formatCurrency(item.closing_balance || 0) }}
          </span>
        </template>
      </AppTable>
    </AppCard>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useReportStore } from '@/stores/reportStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useSettingStore } from '@/stores/settingStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import { ArrowPathIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'

const reportStore = useReportStore()
const costCenterStore = useCostCenterStore()
const settingStore = useSettingStore()
const authStore = useAuthStore()

const { subLedgerSummaryList, subLedgerSummaryMeta, fiscalYearsList, loading } =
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

const filters = ref({
  sub_ledger_type: 'customer',
  search: '',
  from_date: '',
  to_date: '',
  fiscal_year_id: '',
  cost_center_id: authStore.isBranchLocked ? authStore.userCostCenterId : '',
  only_non_zero: false,
})

const subLedgerOptions = computed(() => {
  const opts = [
    { value: 'customer', label: 'العملاء (1103)' },
    { value: 'supplier', label: 'الموردون (2101)' },
    { value: 'treasury', label: 'الخزائن المالية (1101)' },
    { value: 'bank', label: 'البنوك والمصارف (1102)' },
    { value: 'employee', label: 'الموظفون (2104)' },
    { value: 'expense', label: 'بنود المصروفات (4101)' },
    { value: 'store', label: 'المخازن (1104)' },
    { value: 'user', label: 'المصممون (2103)' },
  ]
  if (settingStore.isRepresentativesEnabled) {
    opts.splice(5, 0, { value: 'sales_representative', label: 'مناديب المبيعات (2105)' })
  }
  return opts
})

const tableHeaders = [
  { key: 'sub_ledger_id', label: '#' },
  { key: 'name', label: 'اسم الحساب المساعد / الكيان' },
  { key: 'nature', label: 'الطبيعة' },
  { key: 'opening_balance', label: 'الرصيد الافتتاحي' },
  { key: 'period_debit', label: 'حركة مدين' },
  { key: 'period_credit', label: 'حركة دائن' },
  { key: 'closing_balance', label: 'الرصيد الختامي' },
]

const handleFetch = () => {
  const cleanFilters = {
    sub_ledger_type: filters.value.sub_ledger_type,
  }
  if (filters.value.search) cleanFilters.search = filters.value.search
  if (filters.value.from_date) cleanFilters.from_date = filters.value.from_date
  if (filters.value.to_date) cleanFilters.to_date = filters.value.to_date
  if (filters.value.fiscal_year_id) cleanFilters.fiscal_year_id = filters.value.fiscal_year_id
  if (authStore.isBranchLocked) {
    cleanFilters.cost_center_id = authStore.userCostCenterId
  } else if (filters.value.cost_center_id) {
    cleanFilters.cost_center_id = filters.value.cost_center_id
  }
  if (filters.value.only_non_zero) cleanFilters.only_non_zero = 1

  reportStore.fetchSubLedgerSummary(cleanFilters)
}

onMounted(async () => {
  if (!settingStore.runtimeLoaded) {
    await settingStore.fetchRuntimeSettings().catch(() => {})
  }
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
