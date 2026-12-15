<!-- src/views/reports/sales/SalesRepresentativesReport.vue -->
<template>
  <div class="space-y-6 text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">
          تقرير أداء مناديب المبيعات والعمولات
        </h1>
        <p class="text-xs text-text-muted mt-1">
          متابعة المبيعات والمرتجعات وصافي التحصيل الفعلي والعمولات المستحقة وأرصدة المناديب
        </p>
      </div>

      <div class="flex items-center gap-2">
        <AppButton
          type="button"
          variant="secondary"
          :disabled="loading"
          @click="handleResetFilters"
          class="px-4"
        >
          <XMarkIcon class="w-4 h-4 ml-1.5" />
          إعادة تعيين الفلاتر
        </AppButton>

        <AppButton
          type="button"
          :disabled="loading"
          @click="handleFetch"
          class="px-4 font-bold shadow-sm"
        >
          <ArrowPathIcon class="w-4 h-4 ml-1.5" :class="{ 'animate-spin': loading }" />
          تحديث التقرير
        </AppButton>
      </div>
    </div>

    <!-- بطاقة الفلاتر -->
    <AppCard>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
        <div class="lg:col-span-2">
          <label class="block text-sm font-medium mb-1 text-text-secondary">
            مندوب المبيعات (اختياري)
          </label>
          <SalesRepresentativesDropdown
            id="rep-report-rep-id"
            v-model="filters.sales_representative_id"
            :active-only="false"
            placeholder="كل المناديب..."
          />
        </div>

        <div>
          <AppInput
            id="rep-report-territory"
            v-model="filters.territory"
            type="text"
            label="المنطقة / الخط"
            placeholder="بحث بالمنطقة..."
            @keyup.enter="handleFetch"
          />
        </div>

        <div>
          <label for="rep-report-store" class="block text-sm font-medium mb-1 text-text-secondary">
            المستودع / الفرع
          </label>
          <StoresDropdown id="rep-report-store" v-model="filters.store_id" />
        </div>

        <div>
          <AppCalendar id="rep-report-from" label="من تاريخ" v-model="filters.from_date" />
        </div>

        <div>
          <AppCalendar id="rep-report-to" label="إلى تاريخ" v-model="filters.to_date" />
        </div>
      </div>
    </AppCard>

    <!-- بطاقات مؤشرات الملخص -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <AppCard class="p-4 border-r-4 border-r-info bg-surface-section shadow-sm">
        <div class="text-[10px] text-info uppercase tracking-widest mb-1 font-bold">
          عدد المناديب
        </div>
        <div class="text-xl font-black text-info font-mono">
          {{ summary.total_representatives }}
          <span class="text-xs font-normal text-text-muted">مندوب</span>
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          {{ summary.total_sales_invoices }} فاتورة • {{ summary.total_receipt_vouchers }} سند قبض
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary uppercase tracking-widest mb-1 font-bold">
          صافي المبيعات
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ formatCurrency(summary.total_net_sales) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          مبيعات {{ formatCurrency(summary.total_sales_amount) }} − مرتجع
          {{ formatCurrency(summary.total_returns_amount) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success uppercase tracking-widest mb-1 font-bold">
          صافي التحصيل الفعلي
        </div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatCurrency(summary.total_net_collections) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-warning bg-surface-section shadow-sm">
        <div class="text-[10px] text-warning uppercase tracking-widest mb-1 font-bold">
          العمولات المستحقة (الفترة)
        </div>
        <div class="text-xl font-black text-warning font-mono">
          {{ formatCurrency(summary.total_earned_commission) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          مصروف للمناديب: {{ formatCurrency(summary.total_paid_out_amount) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-emerald-500 bg-surface-section shadow-sm">
        <div class="text-[10px] text-emerald-500 uppercase tracking-widest mb-1 font-bold">
          صافي أرصدة المناديب الحالية
        </div>
        <div
          class="text-xl font-black font-mono"
          :class="Number(summary.total_current_balance) >= 0 ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(summary.total_current_balance) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          الافتتاحي: {{ formatCurrency(summary.total_opening_balance || 0) }}
        </div>
      </AppCard>
    </div>

    <!-- جدول الأداء التفصيلي -->
    <AppCard>
      <AppTable :headers="tableHeaders" :items="reportData" :is-loading="loading">
        <template #cell-rep_info="{ item }">
          <div class="flex flex-col text-right" dir="rtl">
            <div class="flex items-center gap-1.5">
              <span class="font-mono text-[11px] font-bold text-primary">{{ item.code }}</span>
              <span class="font-bold text-text-primary">{{ item.name }}</span>
            </div>
            <span class="text-[11px] text-text-muted">
              {{ item.territory || 'بدون منطقة' }} • عمولة
              <span class="font-mono font-bold">{{ Number(item.commission_rate || 0).toFixed(2) }}%</span>
            </span>
          </div>
        </template>

        <template #cell-net_sales="{ item }">
          <div class="flex flex-col text-right font-mono text-xs">
            <span class="font-black text-text-primary">{{ formatCurrency(item.net_sales) }}</span>
            <span class="text-[10px] text-text-muted">
              مبيعات: {{ formatCurrency(item.sales_total) }} | مرتجع:
              {{ formatCurrency(item.returns_total) }}
            </span>
          </div>
        </template>

        <template #cell-net_collections="{ item }">
          <div class="flex flex-col text-right font-mono text-xs">
            <span class="font-black text-success">
              {{ formatCurrency(item.net_collections) }}
            </span>
            <span class="text-[10px] text-text-muted">
              فواتير: {{ formatCurrency(item.invoice_collections) }} | سندات:
              {{ formatCurrency(item.vouchers_collections) }}
            </span>
          </div>
        </template>

        <template #cell-earned_commission="{ item }">
          <span class="font-mono font-black text-warning text-xs">
            {{ formatCurrency(item.earned_commission) }}
          </span>
        </template>

        <template #cell-paid_out_amount="{ item }">
          <span class="font-mono font-bold text-text-secondary text-xs">
            {{ formatCurrency(item.paid_out_amount) }}
          </span>
        </template>

        <template #cell-opening_balance="{ item }">
          <span
            class="font-mono font-bold text-xs"
            :class="Number(item.opening_balance || 0) >= 0 ? 'text-text-primary' : 'text-danger'"
          >
            {{ formatCurrency(item.opening_balance || 0) }}
          </span>
        </template>

        <template #cell-current_balance="{ item }">
          <div class="flex flex-col text-right">
            <span
              class="font-mono font-black text-xs"
              :class="Number(item.current_balance) >= 0 ? 'text-success' : 'text-danger'"
            >
              {{ formatCurrency(item.current_balance) }}
            </span>
            <span class="text-[10px] text-text-muted">
              {{
                Number(item.current_balance) > 0
                  ? 'مستحق له'
                  : Number(item.current_balance) < 0
                    ? 'مديونية عليه'
                    : 'متزن'
              }}
            </span>
          </div>
        </template>
      </AppTable>
    </AppCard>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { ArrowPathIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useReportStore } from '@/stores/reportStore'
import { formatCurrency } from '@/utils/formatters'

import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppCalendar from '@/components/ui/AppCalendar.vue'
import AppTable from '@/components/ui/AppTable.vue'
import StoresDropdown from '@/components/forms/StoresDropdown.vue'
import SalesRepresentativesDropdown from '@/components/forms/SalesRepresentativesDropdown.vue'

function getFirstDayOfMonthLocal() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}-01`
}

function getTodayLocalDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const reportStore = useReportStore()
const {
  loading,
  representativesPerformanceList: reportData,
  representativesPerformanceSummary: summary,
} = storeToRefs(reportStore)

const filters = ref({
  sales_representative_id: null,
  territory: '',
  store_id: '',
  from_date: getFirstDayOfMonthLocal(),
  to_date: getTodayLocalDate(),
})

const tableHeaders = [
  { key: 'rep_info', label: 'المندوب والمنطقة' },
  { key: 'sales_invoices_count', label: 'فواتير البيع' },
  { key: 'receipt_vouchers_count', label: 'سندات القبض' },
  { key: 'net_sales', label: 'صافي المبيعات' },
  { key: 'net_collections', label: 'صافي التحصيل الفعلي' },
  { key: 'earned_commission', label: 'العمولة المستحقة' },
  { key: 'paid_out_amount', label: 'المصروف للمندوب' },
  { key: 'opening_balance', label: 'الرصيد الافتتاحي' },
  { key: 'current_balance', label: 'الرصيد الحالي' },
]

const handleFetch = () => {
  reportStore.fetchSalesRepresentativesPerformance({ ...filters.value })
}

const handleResetFilters = () => {
  filters.value = {
    sales_representative_id: null,
    territory: '',
    store_id: '',
    from_date: getFirstDayOfMonthLocal(),
    to_date: getTodayLocalDate(),
  }
  handleFetch()
}

watch(
  () => [
    filters.value.sales_representative_id,
    filters.value.store_id,
    filters.value.from_date,
    filters.value.to_date,
  ],
  () => {
    handleFetch()
  },
)

let territoryDebounceTimer = null
watch(
  () => filters.value.territory,
  () => {
    clearTimeout(territoryDebounceTimer)
    territoryDebounceTimer = setTimeout(() => {
      handleFetch()
    }, 400)
  },
)

onMounted(() => {
  handleFetch()
})

onBeforeUnmount(() => {
  clearTimeout(territoryDebounceTimer)
})
</script>
