<!--src/views/reports/financial/ProfitAndLossReport.vue-->
<template>
  <div class="space-y-6 print:hidden text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">حساب الأرباح والخسائر</h1>
        <p class="text-xs text-text-muted mt-1">
          عرض الجانب المدين (التكاليف والمصروفات) مقابل الجانب الدائن (الإيرادات والأرباح) وصافي
          النتيجة المرحّل للأرباح المبقاة
        </p>
      </div>
    </div>

    <!-- بطاقة الفلاتر -->
    <AppCard>
      <div :class="['grid grid-cols-1 gap-4 items-end', filterGridClass]">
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
            عرض حساب الأرباح والخسائر
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- بطاقات الملخص -->
    <div v-if="profitAndLossSummary" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success font-bold uppercase mb-1">
          الجانب الدائن (له) — الإيرادات
        </div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatCurrency(profitAndLossSummary.total_credit || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-danger bg-surface-section shadow-sm">
        <div class="text-[10px] text-danger font-bold uppercase mb-1">
          الجانب المدين (منه) — التكاليف والمصروفات
        </div>
        <div class="text-xl font-black text-danger font-mono">
          {{ formatCurrency(profitAndLossSummary.total_debit || 0) }}
        </div>
      </AppCard>

      <AppCard
        class="p-4 border-r-4 bg-surface-section shadow-sm"
        :class="
          profitAndLossSummary.outcome_type === 'profit' ? 'border-r-success' : 'border-r-danger'
        "
      >
        <div
          class="text-[10px] font-bold uppercase mb-1"
          :class="profitAndLossSummary.outcome_type === 'profit' ? 'text-success' : 'text-danger'"
        >
          {{ profitAndLossSummary.outcome_lbl }}
        </div>
        <div
          class="text-xl font-black font-mono"
          :class="profitAndLossSummary.outcome_type === 'profit' ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(profitAndLossSummary.net_profit || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary font-bold uppercase mb-1">
          حساب الترحيل (#{{ profitAndLossSummary.retained_earnings_account_code }})
        </div>
        <div class="text-xs font-bold text-text-primary truncate">
          {{ profitAndLossSummary.retained_earnings_account_name }}
        </div>
        <div class="mt-1">
          <AppBadge
            :variant="profitAndLossSummary.is_closed_in_fiscal_year ? 'success' : 'warning'"
            size="xs"
            pill
          >
            {{
              profitAndLossSummary.is_closed_in_fiscal_year
                ? 'تم الترحيل بقيد إقفال ✓'
                : 'مفتوح (لم يُقفل بعد)'
            }}
          </AppBadge>
        </div>
      </AppCard>
    </div>

    <!-- عرض حساب الأرباح والخسائر بجانبيه (T-Account) -->
    <div v-if="profitAndLossData" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- الجانب المدين (منه): المصروفات والتكاليف -->
      <AppCard class="p-4">
        <div class="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
          <h3 class="text-sm font-bold text-danger flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-danger"></span>
            الجانب المدين (منه) — التكاليف والمصروفات والخسائر
          </h3>
          <span class="text-xs font-mono font-bold text-danger" v-if="profitAndLossSummary">
            {{ formatCurrency(profitAndLossSummary.total_debit || 0) }}
          </span>
        </div>

        <AppTable
          :headers="tableHeaders"
          :items="profitAndLossData.debit_side || []"
          :is-loading="loading"
        >
          <template #cell-code="{ item }">
            <span class="font-mono text-xs text-text-muted">#{{ item.code }}</span>
          </template>
          <template #cell-name="{ item }">
            <span class="font-bold text-text-primary text-xs">{{ item.name }}</span>
          </template>
          <template #cell-balance="{ item }">
            <span class="font-mono text-xs font-bold text-danger">
              {{ formatCurrency(item.balance) }}
            </span>
          </template>
        </AppTable>

        <div
          v-if="profitAndLossSummary && profitAndLossSummary.net_profit > 0"
          class="mt-3 p-2.5 bg-success/10 border border-success/30 rounded-lg flex justify-between items-center text-xs"
        >
          <span class="text-success font-bold">
            رصيد مرحّل (صافي ربح يُرحّل إلى حساب #{{ profitAndLossSummary.retained_earnings_account_code }})
          </span>
          <span class="font-mono font-black text-success">
            {{ formatCurrency(profitAndLossSummary.net_profit) }}
          </span>
        </div>
      </AppCard>

      <!-- الجانب الدائن (له): الإيرادات والأرباح -->
      <AppCard class="p-4">
        <div class="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
          <h3 class="text-sm font-bold text-success flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-success"></span>
            الجانب الدائن (له) — الإيرادات والأرباح
          </h3>
          <span class="text-xs font-mono font-bold text-success" v-if="profitAndLossSummary">
            {{ formatCurrency(profitAndLossSummary.total_credit || 0) }}
          </span>
        </div>

        <AppTable
          :headers="tableHeaders"
          :items="profitAndLossData.credit_side || []"
          :is-loading="loading"
        >
          <template #cell-code="{ item }">
            <span class="font-mono text-xs text-text-muted">#{{ item.code }}</span>
          </template>
          <template #cell-name="{ item }">
            <span class="font-bold text-text-primary text-xs">{{ item.name }}</span>
          </template>
          <template #cell-balance="{ item }">
            <span class="font-mono text-xs font-bold text-success">
              {{ formatCurrency(item.balance) }}
            </span>
          </template>
        </AppTable>

        <div
          v-if="profitAndLossSummary && profitAndLossSummary.net_profit < 0"
          class="mt-3 p-2.5 bg-danger/10 border border-danger/30 rounded-lg flex justify-between items-center text-xs"
        >
          <span class="text-danger font-bold">
            رصيد مرحّل (صافي خسارة يُرحّل إلى حساب #{{ profitAndLossSummary.retained_earnings_account_code }})
          </span>
          <span class="font-mono font-black text-danger">
            {{ formatCurrency(Math.abs(profitAndLossSummary.net_profit)) }}
          </span>
        </div>
      </AppCard>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useReportStore } from '@/stores/reportStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import { ArrowPathIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

const route = useRoute()
const reportStore = useReportStore()
const costCenterStore = useCostCenterStore()
const authStore = useAuthStore()

const { profitAndLossData, profitAndLossSummary, fiscalYearsList, loading } =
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
  from_date: '',
  to_date: '',
  // السنة الممررة من ملخص السنة المالية تُختار تلقائياً، وبدونها يبقى السلوك المعتاد
  fiscal_year_id: Number(route.query.fiscal_year_id) || '',
  cost_center_id: authStore.isBranchLocked ? authStore.userCostCenterId : '',
})

const filterGridClass = computed(() => {
  const count =
    3 +
    (fiscalYearsList.value.length > 0 ? 1 : 0) +
    (authStore.isBranchLocked || flatCostCenters.value.length > 0 ? 1 : 0)
  if (count >= 5) return 'md:grid-cols-5'
  if (count === 4) return 'md:grid-cols-4'
  return 'md:grid-cols-3'
})

const tableHeaders = [
  { key: 'code', label: 'كود الحساب' },
  { key: 'name', label: 'البيان والحساب' },
  { key: 'balance', label: 'المبلغ' },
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

  reportStore.fetchProfitAndLoss(cleanFilters)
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
