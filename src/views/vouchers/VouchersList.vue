<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-text-primary">{{ pageTitle }}</h1>
      <AppButton v-if="canCreateCurrentType" @click="openVoucherModal()">
        إنشاء سند مالي جديد
      </AppButton>
    </div>

    <VoucherFilters
      v-model:searchQuery="searchQuery"
      v-model:voucherTypeFilter="voucherTypeFilter"
      v-model:statusFilter="statusFilter"
      v-model:paymentMethodFilter="paymentMethodFilter"
      v-model:costCenterFilter="costCenterFilter"
      :hide-type-filter="!!forcedType"
      @update:searchQuery="onSearch"
      @update:voucherTypeFilter="handlePageChange(1)"
      @update:statusFilter="handlePageChange(1)"
      @update:paymentMethodFilter="handlePageChange(1)"
      @update:costCenterFilter="handlePageChange(1)"
    />

    <VoucherTable
      :vouchers="vouchers"
      :pagination="pagination"
      :loading="loading"
      :hide-type-column="!!forcedType"
      @page-change="handlePageChange"
      @edit-voucher="openVoucherModal"
      @delete-voucher="openDeleteDialog"
      @confirm-voucher="openConfirmDialog"
      @row-clicked="openVoucherModal"
      @print-voucher="openVoucherPrintPage"
    />

    <VoucherModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :voucher="selectedVoucher"
      :is-saving="loading"
      :accounts="accounts"
      :validation-errors="validationErrors"
      :is-type-disabled="!!forcedType"
      @save="handleSaveVoucher"
    />

    <AppConfirmDialog
      v-model="isConfirmDialogOpen"
      :title="isRepCollection ? 'اعتماد تحصيل مندوب' : 'تأكيد اعتماد وترحيل مسودة السند المالي'"
      :message="`هل أنت متأكد من اعتماد وترحيل السند رقم '${voucherToConfirm?.voucher_number}'؟ سيؤدي ذلك إلى توليد القيد اليومي وتحديث الأرصدة وتسوية الأقساط (إن كانت محددة).`"
      @confirmed="confirmSelectedVoucher"
    >
      <!-- تحصيلات المناديب: عرض تفاصيل المبلغ ليطابقه المحاسب مع ما استلمه فعلياً -->
      <div v-if="isRepCollection" class="space-y-3">
        <dl class="rounded-lg border border-surface-border bg-surface-ground p-3 space-y-2 text-xs">
          <div class="flex justify-between gap-3">
            <dt class="text-text-secondary">المندوب</dt>
            <dd class="font-bold text-text-primary">
              {{ voucherToConfirm.sales_representative_name || '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-text-secondary">العميل</dt>
            <dd class="font-bold text-text-primary">
              {{ voucherToConfirm.sub_ledger_name || '—' }}
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-text-secondary">عن</dt>
            <dd class="font-bold text-text-primary">
              {{
                voucherToConfirm.target_sale_number
                  ? `فاتورة ${voucherToConfirm.target_sale_number}`
                  : 'دفعة على الحساب'
              }}
            </dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-text-secondary">طريقة الدفع</dt>
            <dd class="font-bold text-text-primary">
              {{ voucherToConfirm.payment_method_lbl }}
              <span
                v-if="voucherToConfirm.treasury_name || voucherToConfirm.bank_name"
                class="font-normal text-text-secondary"
              >
                ({{ voucherToConfirm.treasury_name || voucherToConfirm.bank_name }})
              </span>
            </dd>
          </div>
          <div class="flex justify-between gap-3 border-t border-surface-border pt-2">
            <dt class="text-text-secondary">المبلغ</dt>
            <dd class="text-base font-black text-success">
              {{ formatCurrency(voucherToConfirm.amount) }}
            </dd>
          </div>
        </dl>
        <p class="text-xs font-bold leading-relaxed text-warning">
          اعتمد فقط بعد استلام المبلغ فعلياً. إذا اختلف المبلغ المستلم فعدّل السند أولاً.
        </p>
      </div>
    </AppConfirmDialog>

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف وإلغاء السند المالي"
      :message="`هل أنت متأكد من رغبتك في حذف السند رقم '${voucherToDelete?.voucher_number}'؟ سيترتب على هذا الإجراء إلغاء التأثير المالي وحذف القيود اليومية المرتبطة به تماماً.`"
      @confirmed="deleteSelectedVoucher"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch } from 'vue'
import { useVoucherStore } from '@/stores/voucherStore'
import { useAuthStore } from '@/stores/authStore'
import { useRepDraftsStore } from '@/stores/repDraftsStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { formatCurrency } from '@/utils/formatters'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'

import VoucherFilters from './VoucherFilters.vue'
import VoucherTable from './VoucherTable.vue'
import VoucherModal from './VoucherModal.vue'

// استقبال خاصية الإجبار على نوع محدد من الراوتر مباشرة
const props = defineProps({
  forcedType: {
    type: String,
    default: '', // يمكن أن تكون 'payment' أو 'receipt' أو فارغة للموحد
  },
  // حصر الشاشة على مصدر معين (مثل 'rep_app' لتحصيلات المناديب)
  forcedSource: {
    type: String,
    default: '',
  },
  // الحالة الافتراضية لفلتر الحالة عند فتح الشاشة
  initialStatus: {
    type: String,
    default: '',
  },
})

const voucherStore = useVoucherStore()
const authStore = useAuthStore()
const repDraftsStore = useRepDraftsStore()
const { vouchers, loading, pagination, validationErrors } = storeToRefs(voucherStore)
const toast = useToast()

const searchQuery = ref('')
const voucherTypeFilter = ref('')
const statusFilter = ref(props.initialStatus)
const paymentMethodFilter = ref('')
const costCenterFilter = ref(authStore.isBranchLocked ? authStore.userCostCenterId : null)
let searchTimeout = null

const accounts = ref([])

// تحديد بادئة الصلاحية حسب نوع السند (صرف / قبض)
const getPermissionPrefix = (type) =>
  type === 'receipt' ? 'receipt_voucher' : 'payment_voucher'

const canCreateType = (prefix) =>
  authStore.can(`${prefix}.create`) ||
  authStore.can(`${prefix}.draft`) ||
  authStore.can(`${prefix}.confirm`)

const canEditVoucher = (voucher) => {
  const prefix = getPermissionPrefix(voucher.voucher_type)
  if (voucher.status === 'draft') {
    return (
      authStore.can(`${prefix}.draft`) ||
      authStore.can(`${prefix}.confirm`) ||
      authStore.can(`${prefix}.update`)
    )
  }
  return authStore.can(`${prefix}.update`)
}

const canCreateCurrentType = computed(() => {
  if (props.forcedType) {
    return canCreateType(getPermissionPrefix(props.forcedType))
  }
  return canCreateType('payment_voucher') || canCreateType('receipt_voucher')
})

// احتساب عنوان الشاشة بدقة متناهية بناءً على سياق الراوتر
const pageTitle = computed(() => {
  if (props.forcedSource === 'rep_app') return 'تحصيلات المناديب'
  if (props.forcedType === 'payment') return 'إدارة سندات الصرف'
  if (props.forcedType === 'receipt') return 'إدارة سندات القبض'
  return 'إدارة سندات الصرف والقبض الموحدة'
})

const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 500)
}

const handlePageChange = (page = 1) => {
  // حقن الـ forcedType في الفلاتر آلياً لحجب بيانات الصنف الآخر تماماً خلف الكواليس
  const filters = {
    search: searchQuery.value,
    voucher_type: props.forcedType || voucherTypeFilter.value,
    status: statusFilter.value,
    payment_method: paymentMethodFilter.value,
    cost_center_id: costCenterFilter.value || '',
    source: props.forcedSource,
  }

  voucherStore.fetchVouchers(page, filters).catch(() => {
    toast.error('حدث خطأ أثناء جلب السندات المالية من الخادم.')
  })
}

// حارس ومراقب حركي متأهب لإعادة تصفية وجلب البيانات فوراً عند تبديل المستخدم بين الشاشتين
watch(
  () => [props.forcedType, props.forcedSource],
  () => {
    searchQuery.value = ''
    voucherTypeFilter.value = ''
    statusFilter.value = props.initialStatus
    paymentMethodFilter.value = ''
    costCenterFilter.value = authStore.isBranchLocked ? authStore.userCostCenterId : null
    handlePageChange(1)
  },
)

onMounted(() => {
  handlePageChange()

  accounts.value = [
    { id: 1, name: 'حساب مصاريف عمومية وإدارية', code: '5101' },
    { id: 2, name: 'حساب إيرادات مبيعات وتوزيع', code: '4101' },
    { id: 3, name: 'حساب نفقات صيانة وتشغيل', code: '5102' },
    { id: 4, name: 'حساب إيرادات أخرى متنوعة', code: '4102' },
  ]
})

const isModalOpen = ref(false)
const selectedVoucher = ref(null)

const openVoucherModal = (voucher = null) => {
  if (voucher && !canEditVoucher(voucher)) {
    toast.error('ليس لديك الصلاحية الأمنية الكافية لتعديل هذا السند المالي.')
    return
  }

  if (!voucher && !canCreateCurrentType.value) {
    toast.error('ليس لديك الصلاحية الأمنية الكافية لإنشاء هذا السند المالي.')
    return
  }

  if (validationErrors.value) validationErrors.value = null

  if (voucher) {
    selectedVoucher.value = { ...voucher }
  } else {
    const defaultType =
      props.forcedType || (canCreateType('payment_voucher') ? 'payment' : 'receipt')
    // [حقن ذكي]: تهيئة السند الجديد وتثبيت نوعه تلقائياً بناءً على نوع الشاشة المفتوحة حالياً
    selectedVoucher.value = {
      id: null,
      voucher_type: defaultType,
      status: 'confirmed',
    }
  }
  isModalOpen.value = true
}

const handleSaveVoucher = async (formData) => {
  try {
    const isDraftTarget = formData.status === 'draft'
    if (formData.id) {
      await voucherStore.updateVoucher(formData.id, formData)
      toast.success(
        isDraftTarget
          ? `تم تحديث مسودة السند رقم '${formData.voucher_number || formData.id}' بنجاح.`
          : `تم تحديث واعتماد السند المالي رقم '${formData.voucher_number || formData.id}' بنجاح.`,
      )
    } else {
      await voucherStore.createVoucher(formData)
      toast.success(
        isDraftTarget
          ? 'تم حفظ مسودة السند المالي بنجاح بانتظار المراجعة والاعتماد.'
          : 'تم إنشاء السند المالي الموحد واعتماده في النظام بنجاح.',
      )
    }

    await handlePageChange(pagination.value?.current_page || 1)
    repDraftsStore.refreshPendingCounts()
    isModalOpen.value = false
  } catch (error) {
    const entryDateError = error.response?.data?.errors?.entry_date?.[0]
    if (error.response?.status !== 422 || entryDateError) {
      const errorMessage =
        entryDateError || voucherStore.error || 'حدث خطأ أثناء معالجة القيود اليومية للسند.'
      toast.error(errorMessage)
    }
  }
}

const isConfirmDialogOpen = ref(false)
const voucherToConfirm = ref(null)
const isRepCollection = computed(() => voucherToConfirm.value?.source === 'rep_app')

const openConfirmDialog = (voucher) => {
  voucherToConfirm.value = voucher
  isConfirmDialogOpen.value = true
}

const confirmSelectedVoucher = async () => {
  if (!voucherToConfirm.value) return
  try {
    await voucherStore.confirmVoucher(voucherToConfirm.value.id)
    toast.success(`تم اعتماد وترحيل السند المالي '${voucherToConfirm.value.voucher_number}' بنجاح.`)
    await handlePageChange(pagination.value?.current_page || 1)
    repDraftsStore.refreshPendingCounts()
  } catch {
    toast.error(voucherStore.error || 'فشلت عملية اعتماد وترحيل السند المالي.')
  } finally {
    isConfirmDialogOpen.value = false
    voucherToConfirm.value = null
  }
}

const openVoucherPrintPage = (voucher) => {
  window.open(`/print/vouchers/${voucher.id}`, '_blank')
}

const isDeleteDialogOpen = ref(false)
const voucherToDelete = ref(null)

const openDeleteDialog = (voucher) => {
  voucherToDelete.value = voucher
  isDeleteDialogOpen.value = true
}

const deleteSelectedVoucher = async () => {
  if (voucherToDelete.value) {
    try {
      await voucherStore.deleteVoucher(voucherToDelete.value.id)
      toast.success(`تم إلغاء وحذف السند المالي '${voucherToDelete.value.voucher_number}' بنجاح.`)
      repDraftsStore.refreshPendingCounts()

      if (vouchers.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch {
      const errorMessage = voucherStore.error || 'فشلت عملية حذف وإلغاء السند من النظام.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      voucherToDelete.value = null
    }
  }
}
</script>
