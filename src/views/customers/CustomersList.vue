<!---src/views/customers/CustomersList.vue--->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-text-primary">إدارة العملاء</h1>

      <div class="flex items-center gap-3">
        <!-- زر فتح نافذة استيراد الإكسيل -->
        <AppButton
          v-if="authStore.can('customer.create')"
          variant="outline"
          @click="isImportModalOpen = true"
        >
          <ArrowUpTrayIcon class="h-4 w-4 ml-1.5" />
          استيراد من إكسيل
        </AppButton>

        <!-- زر إضافة عميل مفرد يدوي -->
        <AppButton v-if="authStore.can('customer.create')" @click="openCustomerModal()">
          إضافة عميل
        </AppButton>
      </div>
    </div>

    <CustomersFilter
      v-model:searchQuery="searchQuery"
      v-model:statusFilter="statusFilter"
      v-model:salesRepFilter="salesRepFilter"
      @update:searchQuery="onSearch"
      @update:statusFilter="handlePageChange(1)"
      @update:salesRepFilter="handlePageChange(1)"
    />

    <CustomersTable
      :customers="customers"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @edit-customer="openCustomerModal"
      @delete-customer="openDeleteDialog"
      @row-clicked="openCustomerModal"
    />

    <CustomerModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :customer="selectedCustomer"
      :is-saving="loading"
      @save="handleSaveCustomer"
    />

    <!-- نافذة استيراد الإكسيل الذكية والمطابقة التفاعلية -->
    <ExcelImportModal
      v-model="isImportModalOpen"
      title="استيراد أرصدة وبيانات العملاء من ملف إكسيل"
      :target-fields="customerImportFields"
      :submit-handler="handleImportSubmit"
      @success="handleImportSuccess"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف العميل"
      :message="`هل أنت متأكد من رغبتك في حذف العميل '${customerToDelete?.name}'؟ سيترتب على هذا الإجراء إزالة القيود والارتباطات المالية الخاصة به في حال عدم وجود حركات معلقة.`"
      @confirmed="deleteSelectedCustomer"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useCustomerStore } from '@/stores/customerStore'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { ArrowUpTrayIcon } from '@heroicons/vue/24/outline'

// استيراد قطع الليغو المكونة للموديول ومكونات الواجهة الموحدة
import AppButton from '@/components/ui/AppButton.vue'
import CustomersFilter from './CustomersFilter.vue'
import CustomersTable from './CustomersTable.vue'
import CustomerModal from './CustomerModal.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import ExcelImportModal from '@/components/ui/ExcelImportModal.vue'

// تهيئة الستور المستنتج وإدارة الحالات المشتركة للعملاء
const customerStore = useCustomerStore()
const authStore = useAuthStore()
const settingStore = useSettingStore()
const { customers, loading, pagination } = storeToRefs(customerStore)
const toast = useToast()

// متغيرات التصفية والبحث المحلي للعملاء
const searchQuery = ref('')
const statusFilter = ref('')
const salesRepFilter = ref(null)
let searchTimeout = null

// آلية البحث الذكي Debouncing لمنع تكرار ضربات الـ API أثناء الكتابة السريعة
const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1) // العودة دائماً لصفحة البداية عند كتابة نص بحث جديد
  }, 500)
}

// دالة جلب البيانات من الستور بناء على الفلاتر المدخلة والترقيم
const handlePageChange = (page = 1) => {
  const filters = {
    search: searchQuery.value,
    is_active: statusFilter.value,
    sales_representative_id: salesRepFilter.value || '',
  }

  customerStore.fetchCustomers(page, filters).catch(() => {
    toast.error(customerStore.error || 'حدث خطأ أثناء محاولة جلب بيانات العملاء.')
  })
}

// إطلاق الجلب الأولي فور تركيب الشاشة
onMounted(() => {
  settingStore.fetchRuntimeSettings()
  handlePageChange()
})

// --- إدارة العمليات والحالات داخل مودال الإضافة والتعديل ---
const isModalOpen = ref(false)
const selectedCustomer = ref(null)

const openCustomerModal = (customer = null) => {
  if (customer && !authStore.can('customer.update')) {
    toast.error('عذراً، لا تمتلك الصلاحيات الكافية لتعديل بيانات هذا العميل.')
    return
  }
  selectedCustomer.value = customer ? { ...customer } : null
  isModalOpen.value = true
}

const handleSaveCustomer = async (formData) => {
  try {
    if (formData.id) {
      await customerStore.updateCustomer(formData.id, formData)
      toast.success(`تم تحديث بيانات العميل '${formData.name}' بنجاح.`)
    } else {
      await customerStore.createCustomer(formData)
      toast.success(`تم تسجيل العميل الجديد '${formData.name}' بنجاح في النظام.`)
    }
    await handlePageChange(pagination.value?.current_page || 1)
    isModalOpen.value = false
  } catch (error) {
    const errorMessage =
      customerStore.error ||
      error.response?.data?.message ||
      'تعذر حفظ بيانات العميل بسبب خطأ في الخادم.'
    toast.error(errorMessage)
  }
}

// --- إعدادات وخريطة حقول استيراد العملاء من الإكسيل ---
const isImportModalOpen = ref(false)

const customerImportFields = [
  {
    key: 'name',
    label: 'اسم العميل',
    required: true,
    aliases: ['اسم', 'العميل', 'name', 'client', 'customer'],
    description: 'الاسم الرسمي المسجل للعميل أو الشركة',
  },
  {
    key: 'phone',
    label: 'رقم الهاتف',
    required: false,
    aliases: ['هاتف', 'تليفون', 'موبايل', 'جوال', 'phone', 'mobile'],
    description: 'رقم الهاتف المحمول أو الأرضي',
  },
  {
    key: 'email',
    label: 'البريد الإلكتروني',
    required: false,
    aliases: ['بريد', 'ايميل', 'email', 'mail'],
    description: 'البريد الإلكتروني للعميل',
  },
  {
    key: 'credit_limit',
    label: 'الحد الائتماني',
    required: false,
    aliases: ['حد ائتماني', 'الحد الائتماني', 'credit', 'credit_limit'],
    description: 'سقف المديونية الأقصى المسموح به',
  },
  {
    key: 'opening_balance',
    label: 'الرصيد الافتتاحي',
    required: false,
    aliases: ['رصيد', 'افتتاحي', 'الرصيد السابق', 'رصيد اول المدة', 'balance', 'opening_balance'],
    description: 'المبلغ المستحق على العميل كرصيد مرحل سابق',
  },
]

const handleImportSubmit = async (payload) => {
  return await customerStore.importCustomers(payload)
}

const handleImportSuccess = (response) => {
  toast.success(response.message || 'تم استيراد بيانات العملاء وتحديث الأرصدة بنجاح.')
  handlePageChange(1)
}

// --- إدارة حوار النوافذ التفاعلية لعمليات حذف العميل الآمن ---
const isDeleteDialogOpen = ref(false)
const customerToDelete = ref(null)

const openDeleteDialog = (customer) => {
  customerToDelete.value = customer
  isDeleteDialogOpen.value = true
}

const deleteSelectedCustomer = async () => {
  if (customerToDelete.value) {
    try {
      await customerStore.deleteCustomer(customerToDelete.value.id)
      toast.success(
        `تم استبعاد وحذف العميل '${customerToDelete.value.name}' بنجاح من قاعدة البيانات.`,
      )

      // معايرة رقم الصفحة التلقائي في حال تم حذف العنصر الأخير في الصفحة الحالية
      if (customers.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch (error) {
      const errorMessage =
        customerStore.error ||
        error.response?.data?.message ||
        'فشلت عملية حذف العميل لوجود حركات مالية محاسبية مرتبطة به.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      customerToDelete.value = null
    }
  }
}
</script>
