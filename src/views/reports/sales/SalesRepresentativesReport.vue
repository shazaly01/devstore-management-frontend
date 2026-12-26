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
          <StoresDropdown
            id="rep-report-store"
            v-model="filters.store_id"
            :disabled="authStore.isStoreLocked"
            :show-clear="!authStore.isStoreLocked"
          />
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
          بيع: {{ formatCurrency(summary.total_earned_sales_commission || 0) }} • تحصيل:
          {{ formatCurrency(summary.total_earned_collection_commission || 0) }}
        </div>
        <div class="text-[10px] text-text-muted mt-0.5 font-mono">
          مصروف: {{ formatCurrency(summary.total_paid_out_amount) }}
          <template v-if="Number(summary.total_recovered_amount || 0) > 0">
            • مسترد: {{ formatCurrency(summary.total_recovered_amount) }}
          </template>
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-emerald-500 bg-surface-section shadow-sm">
        <div class="text-[10px] text-emerald-500 uppercase tracking-widest mb-1 font-bold">
          صافي أرصدة المناديب الحالية
        </div>
        <div
          v-if="summary.total_current_balance === null || summary.total_current_balance === undefined"
          class="text-sm font-bold text-text-muted"
          title="الرصيد الإجمالي مخفي خارج نطاق صلاحياتك"
        >
          مخفي (نطاق مقيد)
        </div>
        <div
          v-else
          class="text-xl font-black font-mono"
          :class="Number(summary.total_current_balance) >= 0 ? 'text-success' : 'text-danger'"
        >
          {{ formatCurrency(summary.total_current_balance) }}
        </div>
        <div
          v-if="summary.total_opening_balance !== null && summary.total_opening_balance !== undefined"
          class="text-[11px] text-text-muted mt-1 font-mono"
        >
          الافتتاحي: {{ formatCurrency(summary.total_opening_balance) }}
        </div>
      </AppCard>
    </div>

    <!-- جدول الأداء التفصيلي -->
    <AppCard>
      <AppTable
        :headers="tableHeaders"
        :items="reportData"
        :is-loading="loading"
        :row-clickable="true"
        @row-click="openDetailsModal"
      >
        <template #cell-rep_info="{ item }">
          <div class="flex flex-col text-right" dir="rtl">
            <div class="flex items-center gap-1.5">
              <span class="font-mono text-[11px] font-bold text-primary">{{ item.code }}</span>
              <span class="font-bold text-text-primary">{{ item.name }}</span>
            </div>
            <span class="text-[11px] text-text-muted">
              {{ item.territory || 'بدون منطقة' }} • بيع
              <span class="font-mono font-bold text-info"
                >{{ Number(item.sales_commission_rate || 0).toFixed(2) }}%</span
              >
              • تحصيل
              <span class="font-mono font-bold text-primary"
                >{{ Number(item.commission_rate || 0).toFixed(2) }}%</span
              >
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
          <div class="flex flex-col text-right font-mono text-xs">
            <span class="font-black text-warning">
              {{ formatCurrency(item.earned_commission) }}
            </span>
            <span class="text-[10px] text-text-muted">
              بيع: {{ formatCurrency(item.earned_sales_commission || 0) }} | تحصيل:
              {{ formatCurrency(item.earned_collection_commission || 0) }}
            </span>
          </div>
        </template>

        <template #cell-paid_out_amount="{ item }">
          <div class="flex flex-col text-right font-mono text-xs">
            <span class="font-bold text-text-secondary">
              {{ formatCurrency(item.paid_out_amount) }}
            </span>
            <span v-if="Number(item.recovered_amount || 0) > 0" class="text-[10px] text-success">
              مسترد: {{ formatCurrency(item.recovered_amount) }}
            </span>
          </div>
        </template>

        <template #cell-opening_balance="{ item }">
          <span
            v-if="item.opening_balance === null || item.opening_balance === undefined"
            class="text-xs text-text-muted"
          >
            —
          </span>
          <span
            v-else
            class="font-mono font-bold text-xs"
            :class="Number(item.opening_balance) >= 0 ? 'text-text-primary' : 'text-danger'"
          >
            {{ formatCurrency(item.opening_balance) }}
          </span>
        </template>

        <template #cell-current_balance="{ item }">
          <span
            v-if="item.current_balance === null || item.current_balance === undefined"
            class="text-xs text-text-muted"
          >
            —
          </span>
          <div v-else class="flex flex-col text-right">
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

        <template #cell-actions="{ item }">
          <div class="flex items-center justify-end gap-1" @click.stop>
            <button
              type="button"
              @click="openDetailsModal(item)"
              class="p-1.5 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
              title="ملف وتفاصيل حساب المندوب"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
            </button>

            <button
              v-if="
                authStore.can(
                  Number(item.current_balance || 0) < 0
                    ? 'receipt_voucher.create'
                    : 'payment_voucher.create',
                )
              "
              type="button"
              @click="openSettlementVoucherModal(item)"
              class="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors cursor-pointer"
              :title="
                Number(item.current_balance || 0) < 0
                  ? 'استرداد سلفة من المندوب'
                  : 'صرف مستحقات / سلفة للمندوب'
              "
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </button>

            <button
              v-if="authStore.can('report.sub_ledger')"
              type="button"
              @click="openSubLedgerReport(item)"
              class="p-1.5 text-info hover:bg-info/10 rounded-lg transition-colors cursor-pointer"
              title="كشف الحساب المحاسبي التفصيلي"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </button>
          </div>
        </template>
      </AppTable>
    </AppCard>

    <SalesRepresentativeDetailsModal
      ref="detailsModalRef"
      v-model="isDetailsModalOpen"
      :representative-id="detailsRepId"
      :initial-from-date="filters.from_date"
      :initial-to-date="filters.to_date"
      @settle-representative="openSettlementVoucherModal"
    />

    <VoucherModal
      v-if="isVoucherModalOpen"
      v-model="isVoucherModalOpen"
      :voucher="settlementVoucherDraft"
      :is-saving="voucherLoading"
      :accounts="[]"
      :validation-errors="voucherValidationErrors"
      @save="handleSaveSettlementVoucher"
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { ArrowPathIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { useReportStore } from '@/stores/reportStore'
import { useVoucherStore } from '@/stores/voucherStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'

import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppCalendar from '@/components/ui/AppCalendar.vue'
import AppTable from '@/components/ui/AppTable.vue'
import StoresDropdown from '@/components/forms/StoresDropdown.vue'
import SalesRepresentativesDropdown from '@/components/forms/SalesRepresentativesDropdown.vue'
import SalesRepresentativeDetailsModal from '@/views/sales-representatives/SalesRepresentativeDetailsModal.vue'
import VoucherModal from '@/views/vouchers/VoucherModal.vue'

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

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()
const reportStore = useReportStore()
const voucherStore = useVoucherStore()
const {
  loading,
  representativesPerformanceList: reportData,
  representativesPerformanceSummary: summary,
} = storeToRefs(reportStore)
const { loading: voucherLoading, validationErrors: voucherValidationErrors } =
  storeToRefs(voucherStore)

const isDetailsModalOpen = ref(false)
const detailsRepId = ref(null)
const detailsModalRef = ref(null)

const isVoucherModalOpen = ref(false)
const settlementVoucherDraft = ref(null)

const openDetailsModal = (row) => {
  const repId = row?.sales_representative_id || row?.id
  if (!repId) return
  detailsRepId.value = repId
  isDetailsModalOpen.value = true
}

const openSettlementVoucherModal = (row) => {
  const balance = Number(row?.current_balance || 0)
  const isAdvanceRecovery = balance < 0
  const requiredPerm = isAdvanceRecovery ? 'receipt_voucher.create' : 'payment_voucher.create'
  if (!authStore.can(requiredPerm)) {
    toast.error(
      isAdvanceRecovery
        ? 'ليس لديك الصلاحية الكافية لإنشاء سند قبض لاسترداد السلفة.'
        : 'ليس لديك الصلاحية الكافية لإنشاء سند صرف لمستحقات المندوب.',
    )
    return
  }
  const repId = row?.sales_representative_id || row?.id
  if (!repId) return
  if (voucherValidationErrors.value) voucherValidationErrors.value = null

  settlementVoucherDraft.value = {
    id: null,
    voucher_type: isAdvanceRecovery ? 'receipt' : 'payment',
    sub_ledger_type: 'sales_representative',
    sub_ledger_id: repId,
    account_id: row?.account_id || '',
    amount: Math.abs(balance) > 0 ? Math.abs(balance) : '',
    notes: isAdvanceRecovery
      ? `استرداد سلفة من المندوب: ${row.name}`
      : balance > 0
        ? `صرف مستحقات عمولة للمندوب: ${row.name}`
        : `صرف سلفة للمندوب: ${row.name}`,
  }
  isVoucherModalOpen.value = true
}

const handleSaveSettlementVoucher = async (formData) => {
  try {
    await voucherStore.createVoucher(formData)
    toast.success('تم اعتماد السند وتحديث حساب المندوب بنجاح.')
    isVoucherModalOpen.value = false
    handleFetch()
    if (isDetailsModalOpen.value && detailsModalRef.value) {
      await detailsModalRef.value.refresh()
    }
  } catch (error) {
    const entryDateError = error.response?.data?.errors?.entry_date?.[0]
    if (error.response?.status !== 422 || entryDateError) {
      toast.error(entryDateError || voucherStore.error || 'حدث خطأ أثناء اعتماد السند المالي.')
    }
  }
}

const openSubLedgerReport = (row) => {
  const repId = row?.sales_representative_id || row?.id
  if (!repId) return
  router.push({
    name: 'SubLedgerReport',
    query: {
      sub_ledger_type: 'App\\Models\\SalesRepresentative',
      sub_ledger_id: String(repId),
    },
  })
}

const filters = ref({
  sales_representative_id: null,
  territory: '',
  store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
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
  { key: 'actions', label: 'إجراءات', class: 'text-left min-w-[110px]' },
]

const handleFetch = () => {
  reportStore.fetchSalesRepresentativesPerformance({
    ...filters.value,
    ...(authStore.isStoreLocked ? { store_id: authStore.userStoreId } : {}),
  })
}

const handleResetFilters = () => {
  filters.value = {
    sales_representative_id: null,
    territory: '',
    store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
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
