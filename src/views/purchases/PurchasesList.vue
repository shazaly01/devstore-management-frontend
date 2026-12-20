<!--src/views/purchases/PurchasesList.vue-->
<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-black text-text-primary">إدارة فواتير المشتريات</h1>
        <p class="text-xs text-text-secondary mt-1">
          استعراض، تتبع، وفلترة حركة المشتريات ومرتجع المشتريات ومراقبة تأثيرها المالي والمخزني.
        </p>
      </div>
      <AppButton v-if="canCreatePurchase" type="button" @click="goToCreatePage">
        إضافة فاتورة جديدة
      </AppButton>
    </div>

    <PurchaseFilters
      v-model:searchQuery="searchQuery"
      v-model:statusFilter="statusFilter"
      v-model:invoiceTypeFilter="invoiceTypeFilter"
      v-model:storeFilter="storeFilter"
      v-model:supplierFilter="supplierFilter"
      v-model:costCenterFilter="costCenterFilter"
      :stores="storeStore.stores"
      :suppliers="supplierStore.suppliers"
      @update:searchQuery="onSearch"
      @update:statusFilter="handlePageChange(1)"
      @update:invoiceTypeFilter="handlePageChange(1)"
      @update:storeFilter="handlePageChange(1)"
      @update:supplierFilter="handlePageChange(1)"
      @update:costCenterFilter="handlePageChange(1)"
    />

    <PurchaseTable
      :purchases="purchases"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @edit-purchase="goToEditPage"
      @delete-purchase="openDeleteDialog"
      @confirm-purchase="openConfirmDialog"
      @print-purchase="goToPrintPage"
      @row-clicked="goToEditPage"
    />

    <!-- نافذة تأكيد اعتماد وترحيل المسودة -->
    <AppConfirmDialog
      v-model="isConfirmDialogOpen"
      title="تأكيد اعتماد وترحيل فاتورة المشتريات"
      :message="confirmDialogMessage"
      @confirmed="confirmSelectedPurchase"
    />

    <!-- نافذة تأكيد الحذف -->
    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد إلغاء وحذف مستند المشتريات"
      :message="deleteDialogMessage"
      @confirmed="deleteSelectedPurchase"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePurchaseStore } from '@/stores/purchaseStore'
import { useStoreStore } from '@/stores/storeStore'
import { useSupplierStore } from '@/stores/supplierStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

// استيراد المكونات الفرعية التخصصية وأدوات الـ UI
import AppButton from '@/components/ui/AppButton.vue'
import PurchaseFilters from './PurchaseFilters.vue'
import PurchaseTable from './PurchaseTable.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'

// تهيئة محركات إدارة البيانات والتوجيه للواجهة الكاملة
const router = useRouter()
const toast = useToast()

const purchaseStore = usePurchaseStore()
const storeStore = useStoreStore()
const supplierStore = useSupplierStore()
const authStore = useAuthStore()

const { purchases, loading, pagination } = storeToRefs(purchaseStore)

const canCreatePurchase = computed(() => {
  if (authStore.isReadOnly) return false
  return authStore.can('purchase.draft') || authStore.can('purchase.confirm')
})

// متغيرات الفلترة والبحث المحلية داخل الموديول
const searchQuery = ref('')
const statusFilter = ref('')
const invoiceTypeFilter = ref('')
const storeFilter = ref(authStore.isStoreLocked ? authStore.userStoreId : '')
const supplierFilter = ref('')
const costCenterFilter = ref(authStore.isBranchLocked ? authStore.userCostCenterId : null)
let searchTimeout = null

// محرك الفلترة النصية الذكي مع Debounce لنصف ثانية منعاً لإرهاق الخادم
const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 500)
}

// دالة تجميع الفلاتر وطلب جلب الفواتير المحدثة من السيرفر بالتوافق مع الستور
const handlePageChange = (page = 1) => {
  const filters = {
    search: searchQuery.value,
    status: statusFilter.value,
    invoice_type: invoiceTypeFilter.value,
    store_id: storeFilter.value,
    supplier_id: supplierFilter.value,
    cost_center_id: costCenterFilter.value || '',
  }

  purchaseStore.fetchPurchases(page, filters).catch(() => {
    toast.error('فشل النظام في جلب مستندات المشتريات المحدثة من الخادم.')
  })
}

// شحن وتغذية القوائم الاستراتيجية للفلترة والبحث فور تحميل المكون
onMounted(async () => {
  handlePageChange(1)

  // طلب المستودعات والموردين لتغذية فلاتر البحث
  await Promise.all([
    storeStore.fetchStores(1, { is_active: 1 }),
    supplierStore.fetchSuppliers(1, { is_active: 1 }),
  ])
})

// --- محرك التوجيه البرمجي للشاشات الكاملة والطباعة ---

const goToCreatePage = () => {
  router.push('/app/purchases/create')
}

const goToEditPage = (purchase) => {
  router.push(`/app/purchases/${purchase.id}/edit`)
}

const goToPrintPage = (purchase) => {
  const routeData = router.resolve({
    name: 'PrintPurchase',
    params: { id: purchase.id },
  })
  window.open(routeData.href, '_blank')
}

// --- معالجة اعتماد وترحيل المسودة مباشرة من القائمة ---
const isConfirmDialogOpen = ref(false)
const purchaseToConfirm = ref(null)

const confirmDialogMessage = computed(() => {
  const docNumber =
    purchaseToConfirm.value?.invoice_number || `#${purchaseToConfirm.value?.id || ''}`
  return `هل أنت متأكد من اعتماد وترحيل مسودة المشتريات رقم "${docNumber}"؟ سيترتب على الاعتماد ضخ الكميات في المستودع وإنشاء القيد المحاسبي وتحديث الأسعار وفق إعداد الفاتورة.`
})

const openConfirmDialog = (purchase) => {
  purchaseToConfirm.value = purchase
  isConfirmDialogOpen.value = true
}

const confirmSelectedPurchase = async () => {
  if (!purchaseToConfirm.value) return

  const target = purchaseToConfirm.value
  const docNumber = target.invoice_number || `#${target.id}`

  try {
    await purchaseStore.confirmPurchase(target.id)
    toast.success(`تم اعتماد وترحيل مستند المشتريات رقم "${docNumber}" بنجاح.`)
    await handlePageChange(pagination.value?.current_page || 1)
  } catch {
    const errorMessage = purchaseStore.error || 'فشلت عملية اعتماد وترحيل الفاتورة.'
    toast.error(errorMessage)
  } finally {
    isConfirmDialogOpen.value = false
    purchaseToConfirm.value = null
  }
}

// --- معالجة عمليات الحذف والاستبعاد الصارم من قاعدة البيانات النشطة ---
const isDeleteDialogOpen = ref(false)
const purchaseToDelete = ref(null)

const deleteDialogMessage = computed(() => {
  const target = purchaseToDelete.value
  const docNumber = target?.invoice_number || `#${target?.id || ''}`

  if (target?.status === 'draft') {
    return `هل أنت متأكد تماماً من رغبتك في حذف مسودة المشتريات رقم "${docNumber}"؟`
  }

  return `هل أنت متأكد تماماً من رغبتك في حذف وإلغاء الفاتورة رقم "${docNumber}"؟ سيترتب على هذا الإجراء تراجع فوري في كميات المستودع الحاضن وعكس الأثر المالي في حساب المورد وبنود الضريبة.`
})

const openDeleteDialog = (purchase) => {
  purchaseToDelete.value = purchase
  isDeleteDialogOpen.value = true
}

const deleteSelectedPurchase = async () => {
  if (purchaseToDelete.value) {
    const docNumber = purchaseToDelete.value.invoice_number || `#${purchaseToDelete.value.id}`
    const wasDraft = purchaseToDelete.value.status === 'draft'

    try {
      await purchaseStore.deletePurchase(purchaseToDelete.value.id)
      toast.success(
        wasDraft
          ? `تم حذف مسودة المشتريات رقم "${docNumber}" بنجاح.`
          : `تم حذف وإلغاء مستند المشتريات رقم "${docNumber}" وعكس أثره بنجاح.`,
      )

      // التحقق من سلامة مؤشر الترقيم التلقائي بعد الحذف مباشرة لضمان تجربة مستخدم نظيفة
      if (purchases.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch {
      const errorMessage = purchaseStore.error || 'فشلت عملية إلغاء وحذف المستند من النظام.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      purchaseToDelete.value = null
    }
  }
}
</script>
