<!--src/views/fiscal-years/FiscalYearsList.vue-->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">إدارة السنوات المالية</h1>
        <p class="text-xs text-text-muted mt-1">
          تحديد الفترات المحاسبية والتحكم في فتح وإغلاق السنوات المالية لحماية القيود والفواتير.
        </p>
      </div>
      <AppButton v-if="authStore.can('fiscal_year.create')" @click="openFiscalYearModal()">
        إضافة سنة مالية
      </AppButton>
    </div>

    <FiscalYearsFilter v-model:searchQuery="searchQuery" v-model:statusFilter="statusFilter" />

    <FiscalYearsTable
      :fiscal-years="filteredFiscalYears"
      :loading="loading"
      :action-loading-id="actionLoadingId"
      @edit-fiscal-year="openFiscalYearModal"
      @delete-fiscal-year="openDeleteDialog"
      @close-fiscal-year="openCloseDialog"
      @reopen-fiscal-year="openReopenDialog"
      @row-clicked="openFiscalYearModal"
    />

    <FiscalYearModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :fiscal-year="selectedFiscalYear"
      :is-saving="saving"
      :validation-errors="validationErrors"
      @save="handleSaveFiscalYear"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف السنة المالية"
      :message="`هل أنت متأكد من رغبتك في حذف '${targetFiscalYear?.name}'؟ لا يمكن حذف السنوات المغلقة أو المرتبطة بقيود محاسبية.`"
      @confirmed="confirmDeleteFiscalYear"
    />

    <AppConfirmDialog
      v-model="isCloseDialogOpen"
      title="تأكيد إغلاق السنة المالية"
      :message="`هل أنت متأكد من إغلاق '${targetFiscalYear?.name}'؟ سيُمنع إنشاء أو تعديل أو حذف أي قيد أو فاتورة أو سند يقع ضمن فترتها (${targetFiscalYear?.start_date} إلى ${targetFiscalYear?.end_date}).`"
      @confirmed="confirmCloseFiscalYear"
    />

    <AppConfirmDialog
      v-model="isReopenDialogOpen"
      title="تأكيد إعادة فتح السنة المالية"
      :message="`هل أنت متأكد من إعادة فتح '${targetFiscalYear?.name}'؟ سيُسمح مجدداً بإجراء القيود والتعديلات ضمن فترتها.`"
      @confirmed="confirmReopenFiscalYear"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useFiscalYearStore } from '@/stores/fiscalYearStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import FiscalYearsFilter from './FiscalYearsFilter.vue'
import FiscalYearsTable from './FiscalYearsTable.vue'
import FiscalYearModal from './FiscalYearModal.vue'

const fiscalYearStore = useFiscalYearStore()
const authStore = useAuthStore()
const { fiscalYears, loading, saving, actionLoadingId, validationErrors } =
  storeToRefs(fiscalYearStore)
const toast = useToast()

const searchQuery = ref('')
const statusFilter = ref('')

const filteredFiscalYears = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const status = statusFilter.value

  return fiscalYears.value.filter((fy) => {
    const matchesStatus = !status || fy.status === status
    const matchesSearch =
      !q ||
      (fy.name && fy.name.toLowerCase().includes(q)) ||
      (fy.notes && fy.notes.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })
})

const loadFiscalYears = async () => {
  try {
    await fiscalYearStore.fetchFiscalYears()
  } catch {
    toast.error(fiscalYearStore.error || 'حدث خطأ أثناء جلب السنوات المالية.')
  }
}

onMounted(() => {
  loadFiscalYears()
})

// --- مودال الإضافة والتعديل ---
const isModalOpen = ref(false)
const selectedFiscalYear = ref(null)

const openFiscalYearModal = (fiscalYear = null) => {
  if (fiscalYear && !authStore.can('fiscal_year.update')) {
    toast.error('عذراً، لا تمتلك الصلاحية الكافية لتعديل السنة المالية.')
    return
  }

  fiscalYearStore.clearErrors()
  selectedFiscalYear.value = fiscalYear ? { ...fiscalYear } : null
  isModalOpen.value = true
}

const handleSaveFiscalYear = async (formData) => {
  try {
    if (formData.id) {
      await fiscalYearStore.updateFiscalYear(formData.id, formData)
      toast.success(`تم تحديث السنة المالية '${formData.name}' بنجاح.`)
    } else {
      await fiscalYearStore.createFiscalYear(formData)
      toast.success(`تم إنشاء السنة المالية '${formData.name}' وربط قيودها بنجاح.`)
    }
    await loadFiscalYears()
    isModalOpen.value = false
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر حفظ السنة المالية، يرجى مراجعة البيانات المدخلة.',
    )
  }
}

// --- تأكيدات الحذف والإغلاق وإعادة الفتح ---
const isDeleteDialogOpen = ref(false)
const isCloseDialogOpen = ref(false)
const isReopenDialogOpen = ref(false)
const targetFiscalYear = ref(null)

const openDeleteDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isDeleteDialogOpen.value = true
}

const openCloseDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isCloseDialogOpen.value = true
}

const openReopenDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isReopenDialogOpen.value = true
}

const confirmDeleteFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  try {
    await fiscalYearStore.deleteFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم حذف السنة المالية '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر حذف السنة المالية.',
    )
  } finally {
    isDeleteDialogOpen.value = false
    targetFiscalYear.value = null
  }
}

const confirmCloseFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  try {
    await fiscalYearStore.closeFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم إغلاق '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر إغلاق السنة المالية.',
    )
  } finally {
    isCloseDialogOpen.value = false
    targetFiscalYear.value = null
  }
}

const confirmReopenFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  try {
    await fiscalYearStore.reopenFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم إعادة فتح '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر إعادة فتح السنة المالية.',
    )
  } finally {
    isReopenDialogOpen.value = false
    targetFiscalYear.value = null
  }
}
</script>
