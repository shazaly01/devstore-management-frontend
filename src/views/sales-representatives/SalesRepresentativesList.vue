<!--src/views/sales-representatives/SalesRepresentativesList.vue-->
<template>
  <div class="space-y-5">
    <div class="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">إدارة مناديب المبيعات</h1>
        <p class="text-xs text-text-muted mt-0.5">
          متابعة المناديب، العمولات المستحقة، السدادات والسلف، وكشوف الحسابات الفورية
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <AppButton
          v-if="authStore.can('report.representatives')"
          variant="secondary"
          @click="router.push({ name: 'SalesRepresentativesReport' })"
        >
          تقرير أداء المناديب
        </AppButton>

        <AppButton
          v-if="authStore.can('sales_representative.create')"
          @click="openRepresentativeModal()"
        >
          إضافة مندوب
        </AppButton>
      </div>
    </div>

    <!-- بطاقات ملخص الموقف المالي للمناديب -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-right" dir="rtl">
      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-primary shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">المناديب (النشطون / الإجمالي)</div>
        <div class="text-xl font-black font-mono text-text-primary mt-1">
          {{ kpiSummary.activeCount }}
          <span class="text-xs font-bold text-text-muted">/ {{ kpiSummary.totalCount }}</span>
        </div>
      </div>

      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-success shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">إجمالي المستحقات للمناديب (له)</div>
        <div class="text-xl font-black font-mono text-success mt-1">
          {{ formatCurrency(kpiSummary.totalPayableToReps) }}
        </div>
      </div>

      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-danger shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">إجمالي السلف على المناديب (عليه)</div>
        <div class="text-xl font-black font-mono text-danger mt-1">
          {{ formatCurrency(kpiSummary.totalAdvancesOnReps) }}
        </div>
      </div>

      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-info shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">إجمالي العملاء المسندين</div>
        <div class="text-xl font-black font-mono text-info mt-1">
          {{ kpiSummary.totalCustomers }} عميل
        </div>
      </div>
    </div>

    <SalesRepresentativesFilter
      v-model:searchQuery="searchQuery"
      v-model:territoryFilter="territoryFilter"
      v-model:statusFilter="statusFilter"
      @update:searchQuery="onSearch"
      @update:territoryFilter="onSearch"
      @update:statusFilter="handlePageChange(1)"
    />

    <SalesRepresentativesTable
      :sales-representatives="salesRepresentatives"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @view-details="openDetailsModal"
      @settle-representative="openSettlementVoucherModal"
      @open-sub-ledger="openSubLedgerReport"
      @edit-representative="openRepresentativeModal"
      @delete-representative="openDeleteDialog"
      @row-clicked="openDetailsModal"
    />

    <SalesRepresentativeModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :sales-representative="selectedRepresentative"
      :is-saving="loading"
      @save="handleSaveRepresentative"
    />

    <SalesRepresentativeDetailsModal
      ref="detailsModalRef"
      v-model="isDetailsModalOpen"
      :representative-id="detailsRepId"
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

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف المندوب"
      :message="`هل أنت متأكد من رغبتك في حذف المندوب '${representativeToDelete?.name}'؟`"
      @confirmed="deleteSelectedRepresentative"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import { useVoucherStore } from '@/stores/voucherStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import SalesRepresentativesFilter from './SalesRepresentativesFilter.vue'
import SalesRepresentativesTable from './SalesRepresentativesTable.vue'
import SalesRepresentativeModal from './SalesRepresentativeModal.vue'
import SalesRepresentativeDetailsModal from './SalesRepresentativeDetailsModal.vue'
import VoucherModal from '@/views/vouchers/VoucherModal.vue'

const router = useRouter()
const repStore = useSalesRepresentativeStore()
const voucherStore = useVoucherStore()
const authStore = useAuthStore()
const { salesRepresentatives, loading, pagination } = storeToRefs(repStore)
const { loading: voucherLoading, validationErrors: voucherValidationErrors } =
  storeToRefs(voucherStore)
const toast = useToast()

const searchQuery = ref('')
const territoryFilter = ref('')
const statusFilter = ref('')
let searchTimeout = null

const kpiSummary = computed(() => {
  const rows = salesRepresentatives.value || []
  let activeCount = 0
  let totalPayableToReps = 0
  let totalAdvancesOnReps = 0
  let totalCustomers = 0

  for (const r of rows) {
    if (r.is_active) activeCount += 1
    const bal = Number(r.current_balance || 0)
    if (bal > 0) totalPayableToReps += bal
    if (bal < 0) totalAdvancesOnReps += Math.abs(bal)
    totalCustomers += Number(r.customers_count || 0)
  }

  return {
    totalCount: pagination.value?.total ?? rows.length,
    activeCount,
    totalPayableToReps,
    totalAdvancesOnReps,
    totalCustomers,
  }
})

const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 450)
}

const handlePageChange = (page = 1) => {
  const filters = {
    per_page: 15,
    search: searchQuery.value,
    territory: territoryFilter.value,
    is_active: statusFilter.value,
  }

  return repStore.fetchSalesRepresentatives(page, filters).catch(() => {
    toast.error(repStore.error || 'حدث خطأ أثناء جلب بيانات مناديب المبيعات.')
  })
}

onMounted(() => {
  handlePageChange(1)
})

const isModalOpen = ref(false)
const selectedRepresentative = ref(null)

const openRepresentativeModal = (representative = null) => {
  if (representative && !authStore.can('sales_representative.update')) {
    toast.error('عذراً، لا تمتلك الصلاحيات الكافية لتعديل بيانات هذا المندوب.')
    return
  }
  selectedRepresentative.value = representative ? { ...representative } : null
  isModalOpen.value = true
}

const handleSaveRepresentative = async (formData) => {
  try {
    if (formData.id) {
      await repStore.updateSalesRepresentative(formData.id, formData)
      toast.success(`تم تحديث بيانات المندوب '${formData.name}' بنجاح.`)
    } else {
      await repStore.createSalesRepresentative(formData)
      toast.success(`تم تسجيل المندوب الجديد '${formData.name}' بنجاح.`)
    }
    await handlePageChange(pagination.value?.current_page || 1)
    isModalOpen.value = false
  } catch (error) {
    const errorMessage =
      repStore.error ||
      error.response?.data?.message ||
      'تعذر حفظ بيانات المندوب بسبب خطأ في الخادم.'
    toast.error(errorMessage)
  }
}

// نافذة ملف وتفاصيل حساب المندوب
const isDetailsModalOpen = ref(false)
const detailsRepId = ref(null)
const detailsModalRef = ref(null)

const openDetailsModal = (representative) => {
  if (!representative?.id) return
  detailsRepId.value = representative.id
  isDetailsModalOpen.value = true
}

// نافذة صرف المستحقات / السلفة / استرداد السلفة المباشرة
const isVoucherModalOpen = ref(false)
const settlementVoucherDraft = ref(null)

const openSettlementVoucherModal = (representative) => {
  const balance = Number(representative?.current_balance || 0)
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
  if (voucherValidationErrors.value) voucherValidationErrors.value = null

  settlementVoucherDraft.value = {
    id: null,
    voucher_type: isAdvanceRecovery ? 'receipt' : 'payment',
    sub_ledger_type: 'sales_representative',
    sub_ledger_id: representative.id,
    account_id: representative.account_id || '',
    amount: Math.abs(balance) > 0 ? Math.abs(balance) : '',
    notes: isAdvanceRecovery
      ? `استرداد سلفة من المندوب: ${representative.name}`
      : balance > 0
        ? `صرف مستحقات عمولة للمندوب: ${representative.name}`
        : `صرف سلفة للمندوب: ${representative.name}`,
  }
  isVoucherModalOpen.value = true
}

const handleSaveSettlementVoucher = async (formData) => {
  try {
    await voucherStore.createVoucher(formData)
    toast.success('تم اعتماد السند وتحديث حساب المندوب بنجاح.')
    isVoucherModalOpen.value = false
    await handlePageChange(pagination.value?.current_page || 1)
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

const openSubLedgerReport = (representative) => {
  if (!representative?.id) return
  router.push({
    name: 'SubLedgerReport',
    query: {
      sub_ledger_type: 'App\\Models\\SalesRepresentative',
      sub_ledger_id: String(representative.id),
    },
  })
}

const isDeleteDialogOpen = ref(false)
const representativeToDelete = ref(null)

const openDeleteDialog = (representative) => {
  representativeToDelete.value = representative
  isDeleteDialogOpen.value = true
}

const deleteSelectedRepresentative = async () => {
  if (!representativeToDelete.value) return
  try {
    await repStore.deleteSalesRepresentative(representativeToDelete.value.id)
    toast.success(`تم حذف المندوب '${representativeToDelete.value.name}' بنجاح.`)

    if (salesRepresentatives.value.length === 1 && pagination.value?.current_page > 1) {
      await handlePageChange(pagination.value.current_page - 1)
    } else {
      await handlePageChange(pagination.value?.current_page || 1)
    }
  } catch (error) {
    const errorMessage =
      repStore.error ||
      error.response?.data?.message ||
      'تعذر حذف المندوب لوجود حركات مالية أو فواتير مرتبطة به.'
    toast.error(errorMessage)
  } finally {
    isDeleteDialogOpen.value = false
    representativeToDelete.value = null
  }
}
</script>
