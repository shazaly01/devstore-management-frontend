<!--src/views/reports/financial/CashFlowReport.vue-->
<template>
  <div class="space-y-6 print:hidden text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">قائمة التدفقات النقدية</h1>
        <p class="text-xs text-text-muted mt-1">
          تتبع حركة السيولة النقدية (الخزائن والبنوك) ومصادر المقبوضات والمدفوعات مع استبعاد
          التحويلات الداخلية
        </p>
      </div>
    </div>

    <!-- بطاقة الفلاتر -->
    <AppCard>
      <div
        :class="[
          'grid grid-cols-1 gap-4 items-end',
          fiscalYearsList.length > 0 ? 'md:grid-cols-4' : 'md:grid-cols-3',
        ]"
      >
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

        <div>
          <AppButton
            @click="handleFetch"
            :disabled="loading"
            class="w-full h-10 flex items-center justify-center font-bold shadow-sm"
          >
            <ArrowPathIcon class="w-4 h-4 ml-2" :class="{ 'animate-spin': loading }" />
            تحليل التدفقات النقدية
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- بطاقات مؤشرات السيولة النقدية -->
    <div v-if="cashFlowSummary" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <AppCard class="p-4 border-r-4 border-r-info bg-surface-section shadow-sm">
        <div class="text-[10px] text-info font-bold uppercase mb-1">
          رصيد النقدية والبنوك أول الفترة
        </div>
        <div class="text-xl font-black text-info font-mono">
          {{ formatCurrency(cashFlowSummary.opening_cash_balance || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success font-bold uppercase mb-1">
          إجمالي التدفقات الداخلة (المقبوضات)
        </div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatCurrency(cashFlowSummary.total_inflows || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-danger bg-surface-section shadow-sm">
        <div class="text-[10px] text-danger font-bold uppercase mb-1">
          إجمالي التدفقات الخارجة (المدفوعات)
        </div>
        <div class="text-xl font-black text-danger font-mono">
          {{ formatCurrency(cashFlowSummary.total_outflows || 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary font-bold uppercase mb-1">
          رصيد النقدية والبنوك آخر الفترة
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ formatCurrency(cashFlowSummary.closing_cash_balance || 0) }}
        </div>
        <div
          class="text-[11px] font-mono font-bold mt-0.5"
          :class="(cashFlowSummary.net_cash_flow || 0) >= 0 ? 'text-success' : 'text-danger'"
        >
          صافي التغير: {{ formatCurrency(cashFlowSummary.net_cash_flow || 0) }}
        </div>
      </AppCard>
    </div>

    <!-- تصنيف الأنشطة القياسية (تشغيلية / استثمارية / تمويلية) -->
    <div v-if="cashFlowSummary" class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <AppCard class="p-3 bg-surface-section flex justify-between items-center text-xs">
        <span class="font-bold text-text-secondary">صافي الأنشطة التشغيلية</span>
        <span
          class="font-mono font-black"
          :class="(cashFlowSummary.operating_cash_flow || 0) >= 0 ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(cashFlowSummary.operating_cash_flow || 0) }}
        </span>
      </AppCard>

      <AppCard class="p-3 bg-surface-section flex justify-between items-center text-xs">
        <span class="font-bold text-text-secondary">صافي الأنشطة الاستثمارية</span>
        <span
          class="font-mono font-black"
          :class="(cashFlowSummary.investing_cash_flow || 0) >= 0 ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(cashFlowSummary.investing_cash_flow || 0) }}
        </span>
      </AppCard>

      <AppCard class="p-3 bg-surface-section flex justify-between items-center text-xs">
        <span class="font-bold text-text-secondary">صافي الأنشطة التمويلية</span>
        <span
          class="font-mono font-black"
          :class="(cashFlowSummary.financing_cash_flow || 0) >= 0 ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(cashFlowSummary.financing_cash_flow || 0) }}
        </span>
      </AppCard>
    </div>

    <!-- جدولا المقبوضات والمدفوعات -->
    <div v-if="cashFlowData" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <AppCard class="p-4">
        <div class="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
          <h3 class="text-sm font-bold text-success flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-success"></span>
            التدفقات النقدية الداخلة (المقبوضات)
          </h3>
          <span class="text-xs font-mono font-bold text-success" v-if="cashFlowSummary">
            {{ formatCurrency(cashFlowSummary.total_inflows || 0) }}
          </span>
        </div>

        <AppTable
          :headers="tableHeaders"
          :items="cashFlowData.inflows || []"
          :is-loading="loading"
        >
          <template #cell-label="{ item }">
            <span class="font-bold text-text-primary text-xs">{{ item.label }}</span>
          </template>
          <template #cell-activity="{ item }">
            <AppBadge variant="neutral" size="xs" pill>
              {{ getActivityLabel(item.activity) }}
            </AppBadge>
          </template>
          <template #cell-amount="{ item }">
            <span class="font-mono text-xs font-bold text-success">
              {{ formatCurrency(item.amount) }}
            </span>
          </template>
        </AppTable>
      </AppCard>

      <AppCard class="p-4">
        <div class="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
          <h3 class="text-sm font-bold text-danger flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-danger"></span>
            التدفقات النقدية الخارجة (المدفوعات)
          </h3>
          <span class="text-xs font-mono font-bold text-danger" v-if="cashFlowSummary">
            {{ formatCurrency(cashFlowSummary.total_outflows || 0) }}
          </span>
        </div>

        <AppTable
          :headers="tableHeaders"
          :items="cashFlowData.outflows || []"
          :is-loading="loading"
        >
          <template #cell-label="{ item }">
            <span class="font-bold text-text-primary text-xs">{{ item.label }}</span>
          </template>
          <template #cell-activity="{ item }">
            <AppBadge variant="neutral" size="xs" pill>
              {{ getActivityLabel(item.activity) }}
            </AppBadge>
          </template>
          <template #cell-amount="{ item }">
            <span class="font-mono text-xs font-bold text-danger">
              {{ formatCurrency(item.amount) }}
            </span>
          </template>
        </AppTable>
      </AppCard>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useReportStore } from '@/stores/reportStore'
import { formatCurrency } from '@/utils/formatters'
import { ArrowPathIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

const reportStore = useReportStore()
const { cashFlowData, cashFlowSummary, fiscalYearsList, loading } = storeToRefs(reportStore)

const filters = ref({
  from_date: '',
  to_date: '',
  fiscal_year_id: '',
})

const tableHeaders = [
  { key: 'label', label: 'بند التدفق النقدي' },
  { key: 'activity', label: 'النشاط' },
  { key: 'amount', label: 'المبلغ' },
]

const getActivityLabel = (activity) => {
  const map = {
    operating: 'تشغيلي',
    investing: 'استثماري',
    financing: 'تمويلي',
  }
  return map[activity] || activity
}

const handleFetch = () => {
  const cleanFilters = {}
  if (filters.value.from_date) cleanFilters.from_date = filters.value.from_date
  if (filters.value.to_date) cleanFilters.to_date = filters.value.to_date
  if (filters.value.fiscal_year_id) cleanFilters.fiscal_year_id = filters.value.fiscal_year_id

  reportStore.fetchCashFlow(cleanFilters)
}

onMounted(() => {
  reportStore.fetchFiscalYearsLookup()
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
