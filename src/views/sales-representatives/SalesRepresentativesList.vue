<!--src/views/sales-representatives/SalesRepresentativesList.vue-->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-text-primary">إدارة مناديب المبيعات</h1>

      <div class="flex items-center gap-3">
        <AppButton
          v-if="authStore.can('sales_representative.create')"
          @click="openRepresentativeModal()"
        >
          إضافة مندوب
        </AppButton>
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
      @edit-representative="openRepresentativeModal"
      @delete-representative="openDeleteDialog"
      @row-clicked="openRepresentativeModal"
    />

    <SalesRepresentativeModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :sales-representative="selectedRepresentative"
      :is-saving="loading"
      @save="handleSaveRepresentative"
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
import { ref, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import { useAuthStore } from '@/stores/authStore'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import SalesRepresentativesFilter from './SalesRepresentativesFilter.vue'
import SalesRepresentativesTable from './SalesRepresentativesTable.vue'
import SalesRepresentativeModal from './SalesRepresentativeModal.vue'

const repStore = useSalesRepresentativeStore()
const authStore = useAuthStore()
const { salesRepresentatives, loading, pagination } = storeToRefs(repStore)
const toast = useToast()

const searchQuery = ref('')
const territoryFilter = ref('')
const statusFilter = ref('')
let searchTimeout = null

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
