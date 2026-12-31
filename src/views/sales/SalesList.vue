<!--src/views/sales/SalesList.vue-->
<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center mb-6">
      <div class="text-right" dir="rtl">
        <h1 class="text-2xl font-black text-text-primary">{{ pageTitle }}</h1>
        <p class="text-xs text-text-secondary mt-1">
          استعراض، تتبع، وفلترة حركة المبيعات ومردودات المبيعات ومراقبة تأثيرها اللحظي على الأرصدة.
        </p>
      </div>
      <AppButton v-if="canCreateSale" type="button" @click="goToCreatePage">
        <span class="flex items-center gap-1.5">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 4v16m8-8H4"
            />
          </svg>
          <span>إضافة فاتورة جديدة (POS)</span>
        </span>
      </AppButton>
    </div>

    <SaleFilters
      v-model:searchQuery="searchQuery"
      v-model:statusFilter="statusFilter"
      v-model:sourceFilter="sourceFilter"
      v-model:invoiceTypeFilter="invoiceTypeFilter"
      v-model:storeFilter="storeFilter"
      v-model:customerFilter="customerFilter"
      v-model:costCenterFilter="costCenterFilter"
      v-model:fromDateFilter="fromDateFilter"
      v-model:toDateFilter="toDateFilter"
      :has-active-filters="hasActiveFilters"
      @clear="clearFilters"
      @update:searchQuery="onSearch"
      @update:statusFilter="handlePageChange(1)"
      @update:sourceFilter="handlePageChange(1)"
      @update:invoiceTypeFilter="handlePageChange(1)"
      @update:storeFilter="handlePageChange(1)"
      @update:customerFilter="handlePageChange(1)"
      @update:costCenterFilter="handlePageChange(1)"
      @update:fromDateFilter="handlePageChange(1)"
      @update:toDateFilter="handlePageChange(1)"
    />

    <SaleTable
      :sales="sales"
      :pagination="pagination"
      :loading="loading"
      :highlighted-id="highlightedSaleId"
      @page-change="handlePageChange"
      @edit-sale="goToEditPage"
      @delete-sale="openDeleteDialog"
      @confirm-sale="openConfirmDialog"
      @row-clicked="goToEditPage"
      @print-sale="openPrintPage"
      @return-sale="goToReturnPage"
      @view-pdf="openPdfPage"
      @send-whatsapp="sendInvoiceToWhatsApp"
    />

    <!-- نافذة تأكيد اعتماد وترحيل مسودة المبيعات -->
    <AppConfirmDialog
      v-model="isConfirmDialogOpen"
      title="تأكيد اعتماد وترحيل فاتورة المبيعات"
      :message="confirmDialogMessage"
      @confirmed="confirmSelectedSale"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد إلغاء وحذف مستند المبيعات"
      :message="deleteDialogMessage"
      @confirmed="deleteSelectedSale"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useSaleStore } from '@/stores/saleStore'
import { useLookupStore } from '@/stores/lookupStore'
import { useAuthStore } from '@/stores/authStore'
import { useRepDraftsStore } from '@/stores/repDraftsStore'
import { useListQueryState } from '@/composables/useListQueryState'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppButton from '@/components/ui/AppButton.vue'
import SaleFilters from './SaleFilters.vue'
import SaleTable from './SaleTable.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'

// القيم الافتراضية للفلاتر عند فتح الشاشة من رابط "طلبات المناديب"
const props = defineProps({
  initialSource: {
    type: String,
    default: '',
  },
  initialStatus: {
    type: String,
    default: '',
  },
})

const router = useRouter()
const toast = useToast()

const saleStore = useSaleStore()
const lookupStore = useLookupStore()
const authStore = useAuthStore()
const repDraftsStore = useRepDraftsStore()

const { sales, loading, pagination } = storeToRefs(saleStore)

const pageTitle = computed(() =>
  props.initialSource === 'rep_app' ? 'طلبات المناديب' : 'إدارة فواتير المبيعات',
)

const canCreateSale = computed(() => {
  if (authStore.isReadOnly) return false
  return (
    authStore.can('sale.create') ||
    authStore.can('sale.draft') ||
    authStore.can('sale.confirm')
  )
})

// الفلاتر ورقم الصفحة محفوظة في رابط الشاشة لتبقى كما هي بعد فتح فاتورة والرجوع منها
const {
  filters: {
    search: searchQuery,
    status: statusFilter,
    source: sourceFilter,
    invoice_type: invoiceTypeFilter,
    store_id: storeFilter,
    customer_id: customerFilter,
    cost_center_id: costCenterFilter,
    from_date: fromDateFilter,
    to_date: toDateFilter,
  },
  page: currentPage,
  hasActiveFilters,
  resetFilters,
  syncUrl,
  rememberOpenedRow,
  takeOpenedRow,
} = useListQueryState(
  {
    search: { default: '' },
    status: { default: () => props.initialStatus },
    source: { default: () => props.initialSource },
    invoice_type: { default: '' },
    store_id: {
      type: 'number',
      default: () => (authStore.isStoreLocked ? authStore.userStoreId : ''),
      locked: () => authStore.isStoreLocked,
    },
    customer_id: { type: 'number', default: '' },
    cost_center_id: {
      type: 'number',
      default: () => (authStore.isBranchLocked ? authStore.userCostCenterId : null),
      locked: () => authStore.isBranchLocked,
    },
    from_date: { default: '' },
    to_date: { default: '' },
  },
  () => {
    clearTimeout(searchTimeout)
    loadSales()
  },
)
let searchTimeout = null

// الفاتورة التي عاد منها المستخدم: يُمرَّر الجدول إليها وتُميَّز لحظياً
const highlightedSaleId = ref(null)
let highlightTimeout = null

// قناة البث للمزامنة اللحظية مع شاشة الكاشير
let posChannel = null

const onSearch = () => {
  clearTimeout(searchTimeout)
  currentPage.value = 1
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 500)
}

const loadSales = async ({ silent = false } = {}) => {
  const filters = {
    search: searchQuery.value,
    status: statusFilter.value,
    source: sourceFilter.value,
    invoice_type: invoiceTypeFilter.value,
    store_id: storeFilter.value,
    customer_id: customerFilter.value,
    cost_center_id: costCenterFilter.value || '',
    from_date: fromDateFilter.value,
    to_date: toDateFilter.value,
  }

  const isApplied = await saleStore.fetchSales(currentPage.value, filters, { silent })

  // الصفحة المحفوظة لم تعد موجودة (مثلاً اعتُمدت آخر مسودة فيها): الانتقال لآخر صفحة متاحة
  const lastPage = pagination.value?.last_page || 1
  if (isApplied && currentPage.value > lastPage) {
    await handlePageChange(lastPage)
  }
}

const handlePageChange = (page = 1) => {
  clearTimeout(searchTimeout)
  currentPage.value = page
  syncUrl()
  return loadSales()
}

const clearFilters = () => {
  resetFilters()
  handlePageChange(1)
}

const highlightReturnedSale = (saleId) => {
  highlightedSaleId.value = saleId
  highlightTimeout = setTimeout(() => {
    highlightedSaleId.value = null
  }, 2500)
}

// تحديث الجدول عند إعادة تركيز المستخدم على هذه النافذة بعد إغلاق الـ POS
const onWindowFocus = () => {
  loadSales({ silent: true })
  repDraftsStore.refreshPendingCounts()
}

onMounted(async () => {
  const returnedSaleId = takeOpenedRow()
  loadSales().then(() => {
    if (returnedSaleId !== null) highlightReturnedSale(returnedSaleId)
  })
  repDraftsStore.refreshPendingCounts()

  // تفعيل الاستماع لقناة البث الحية لمزامنة المبيعات لحظة حفظها
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    posChannel = new BroadcastChannel('panda_pos_sales_channel')
    posChannel.onmessage = (event) => {
      if (event.data?.type === 'SALE_SAVED') {
        loadSales({ silent: true })
      }
    }
  }

  // تفعيل الاستماع لحدث تركيز النافذة
  window.addEventListener('focus', onWindowFocus)

  await Promise.all([
    lookupStore.fetchStores({ is_active: 1 }),
    lookupStore.fetchCustomers(),
  ])
})

onBeforeUnmount(() => {
  clearTimeout(searchTimeout)
  clearTimeout(highlightTimeout)
  if (posChannel) {
    posChannel.close()
  }
  window.removeEventListener('focus', onWindowFocus)
})

// فتح شاشة الكاشير في نافذة مستقلة خارج الإطار الحالي
const goToCreatePage = () => {
  window.open('/pos', '_blank')
}

// تثبيت بحث لم يكتمل تأخيره بعد وحفظ الفاتورة المفتوحة قبل مغادرة القائمة
const leaveListFor = async (sale, target) => {
  clearTimeout(searchTimeout)
  await rememberOpenedRow(sale.id)
  router.push(target)
}

const goToEditPage = (sale) => {
  leaveListFor(sale, `/app/sales/${sale.id}/edit`)
}

// التوجيه الذكي للمردود: فتح صفحة الإنشاء مع حقن معرف الفاتورة المرجعية في الـ Query
const goToReturnPage = (sale) => {
  leaveListFor(sale, `/app/sales/create?return_from=${sale.id}`)
}

const openPrintPage = (sale) => {
  window.open(`/print/sales/${sale.id}`, '_blank')
}

// فتح ملف الـ PDF المولد والمخزن بالسيرفر مباشرة
const openPdfPage = (sale) => {
  if (sale.pdf_url) {
    window.open(sale.pdf_url, '_blank')
  } else {
    toast.error('عفواً، رابط الفاتورة غير متوفر.')
  }
}

/**
 * فحص وتنسيق هاتف العميل لحظياً بصيغة الواتساب الدولية المعتمدة
 */
const parseSudanPhoneForWhatsApp = (rawPhone) => {
  if (!rawPhone) return { valid: false, reason: 'empty' }

  let clean = rawPhone.toString().replace(/[^0-9]/g, '')
  if (!clean) return { valid: false, reason: 'empty' }

  // إزالة الأصفار الدولية 00249
  if (clean.startsWith('00249')) {
    clean = clean.substring(2)
  }

  // إذا بدأ بـ 09 أو 01 واكتمل 10 أرقام (الصيغة المحلية المعتادة)
  if ((clean.startsWith('09') || clean.startsWith('01')) && clean.length === 10) {
    return { valid: true, phone: '249' + clean.substring(1) }
  }

  // إذا أدخل 9 أرقام تبدأ بـ 9 أو 1 مباشرة
  if ((clean.startsWith('9') || clean.startsWith('1')) && clean.length === 9) {
    return { valid: true, phone: '249' + clean }
  }

  // إذا كان الرقم مسجلاً بالمفتاح الدولي 249 ومكون من 12 رقماً
  if (
    clean.startsWith('249') &&
    clean.length === 12 &&
    (clean.startsWith('2499') || clean.startsWith('2491'))
  ) {
    return { valid: true, phone: clean }
  }

  // دعم عام لأي رقم دولي مكتمل بدون أصفار في البداية (بين 10 إلى 15 رقماً)
  if (clean.length >= 10 && clean.length <= 15 && !clean.startsWith('0')) {
    return { valid: true, phone: clean }
  }

  return { valid: false, reason: 'invalid_format' }
}

/**
 * إرسال الفاتورة عبر واتساب مباشرة دون شاشات وسيطة مع فحص الهاتف
 */
const sendInvoiceToWhatsApp = (sale) => {
  if (!sale.pdf_url) {
    toast.error('عفواً، رابط الفاتورة غير متوفر.')
    return
  }

  const rawPhone = sale.customer_phone || sale.customer?.phone

  if (!rawPhone || !rawPhone.toString().trim()) {
    toast.warning('عفواً، لا يوجد رقم هاتف مسجل لهذا العميل لإرسال الفاتورة عبر واتساب.')
    return
  }

  const phoneResult = parseSudanPhoneForWhatsApp(rawPhone)

  if (!phoneResult.valid) {
    toast.error(
      `رقم الهاتف المسجل للعميل (${rawPhone}) غير صحيح، يجب أن يتكون من 10 أرقام (مثال: 0912345678 أو 0123456789).`,
    )
    return
  }

  const customerName = sale.customer_name || sale.customer_name_text || 'عميلنا العزيز'
  const invoiceNumber = sale.invoice_number || `#${sale.id}`
  const message = `مرحباً ${customerName}،\nشكراً لتعاملكم معنا. تفضل رابط استعراض وتحميل الفاتورة رقم (${invoiceNumber}):\n${sale.pdf_url}`
  const encodedText = encodeURIComponent(message)

  // كشف نوع الجهاز: هل هو هاتف محمول أم كمبيوتر مكتبي؟
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

  let targetUrl = ''
  if (isMobile) {
    targetUrl = `whatsapp://send?phone=${phoneResult.phone}&text=${encodedText}`
  } else {
    targetUrl = `https://web.whatsapp.com/send?phone=${phoneResult.phone}&text=${encodedText}`
  }

  window.open(targetUrl, '_blank')
}

// --- اعتماد وترحيل المسودة مباشرة من القائمة ---
const isConfirmDialogOpen = ref(false)
const saleToConfirm = ref(null)

const confirmDialogMessage = computed(() => {
  const docNumber = saleToConfirm.value?.invoice_number || `#${saleToConfirm.value?.id || ''}`
  return `هل أنت متأكد من اعتماد وترحيل مسودة المبيعات رقم "${docNumber}"؟ سيترتب على الاعتماد خصم الكميات من المستودع وتخصيص التشغيلات وإنشاء القيد المحاسبي وتحديث حساب العميل.`
})

const openConfirmDialog = (sale) => {
  saleToConfirm.value = sale
  isConfirmDialogOpen.value = true
}

const confirmSelectedSale = async () => {
  if (!saleToConfirm.value) return

  const target = saleToConfirm.value
  const docNumber = target.invoice_number || `#${target.id}`

  try {
    await saleStore.confirmSale(target.id)
    toast.success(`تم اعتماد وترحيل فاتورة المبيعات رقم "${docNumber}" بنجاح.`)
    await handlePageChange(pagination.value?.current_page || 1)
    repDraftsStore.refreshPendingCounts()
  } catch {
    const errorMessage = saleStore.error || 'فشلت عملية اعتماد وترحيل مسودة المبيعات.'
    toast.error(errorMessage)
  } finally {
    isConfirmDialogOpen.value = false
    saleToConfirm.value = null
  }
}

const isDeleteDialogOpen = ref(false)
const saleToDelete = ref(null)

const deleteDialogMessage = computed(() => {
  const target = saleToDelete.value
  const docNumber = target?.invoice_number || `#${target?.id || ''}`

  if (target?.status === 'draft') {
    return `هل أنت متأكد تماماً من رغبتك في حذف مسودة المبيعات رقم "${docNumber}"؟`
  }

  return `هل أنت متأكد تماماً من رغبتك في حذف وإلغاء الفاتورة رقم "${docNumber}"؟ سيترتب على هذا الإجراء تراجع فوري وعكس الأثر المالي في حساب العميل واقتطاع الأرصدة المستردة من المستودع الحاضن.`
})

const openDeleteDialog = (sale) => {
  saleToDelete.value = sale
  isDeleteDialogOpen.value = true
}

const deleteSelectedSale = async () => {
  if (saleToDelete.value) {
    const docNumber = saleToDelete.value.invoice_number || `#${saleToDelete.value.id}`
    const wasDraft = saleToDelete.value.status === 'draft'

    try {
      await saleStore.deleteSale(saleToDelete.value.id)
      toast.success(
        wasDraft
          ? `تم حذف مسودة المبيعات رقم "${docNumber}" بنجاح.`
          : `تم حذف وإلغاء مستند المبيعات رقم "${docNumber}" وعكس أثره بنجاح.`,
      )
      repDraftsStore.refreshPendingCounts()

      if (sales.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch {
      const errorMessage = saleStore.error || 'فشلت عملية إلغاء وحذف مستند المبيعات من النظام.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      saleToDelete.value = null
    }
  }
}
</script>
