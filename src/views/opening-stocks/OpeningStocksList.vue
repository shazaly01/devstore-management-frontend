<!--src/views/opening-stocks/OpeningStocksList.vue-->
<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center mb-6">
      <div class="text-right" dir="rtl">
        <h1 class="text-2xl font-black text-text-primary">بضاعة أول المدة (الأرصدة الافتتاحية)</h1>
        <p class="text-xs text-text-secondary mt-1">
          تأسيس وإثبات كميات وتكاليف المخزون الافتتاحية لكل مستودع وتوليد قيد رأس مال الأصول
          المخزنية تلقائياً.
        </p>
      </div>
      <AppButton v-if="authStore.can('opening_stock.create')" type="button" @click="goToCreatePage">
        إضافة بضاعة أول مدة
      </AppButton>
    </div>

    <OpeningStockFilters
      v-model:searchQuery="searchQuery"
      v-model:storeFilter="storeFilter"
      :stores="storeStore.stores"
      @update:searchQuery="onSearch"
      @update:storeFilter="handlePageChange(1)"
    />

    <OpeningStockTable
      :opening-stocks="openingStocks"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @edit-opening-stock="goToEditPage"
      @delete-opening-stock="openDeleteDialog"
      @confirm-opening-stock="openConfirmDialog"
      @row-clicked="goToEditPage"
    />

    <AppConfirmDialog
      v-model="isConfirmDialogOpen"
      title="تأكيد اعتماد وترحيل بضاعة أول المدة"
      :message="`هل أنت متأكد من اعتماد وترحيل المسودة رقم '#${stockToConfirm?.opening_number || stockToConfirm?.id}'؟ سيتم حقن الكميات بالمخزن وتوليد القيد التأسيسي الموحد فوراً.`"
      @confirmed="confirmSelectedOpeningStock"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد إلغاء وحذف مستند بضاعة أول المدة"
      :message="`هل أنت متأكد من رغبتك في حذف مستند بضاعة أول المدة رقم '#${stockToDelete?.opening_number || stockToDelete?.id}'؟ سيتم عكس الكميات المضافة للمستودع وإلغاء القيد الافتتاحي المرتبط بها فوراً.`"
      @confirmed="deleteSelectedOpeningStock"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useOpeningStockStore } from '@/stores/openingStockStore'
import { useStoreStore } from '@/stores/storeStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import OpeningStockFilters from './OpeningStockFilters.vue'
import OpeningStockTable from './OpeningStockTable.vue'

const router = useRouter()
const toast = useToast()

const openingStockStore = useOpeningStockStore()
const storeStore = useStoreStore()
const authStore = useAuthStore()

const { openingStocks, loading, pagination } = storeToRefs(openingStockStore)

const searchQuery = ref('')
const storeFilter = ref(authStore.isStoreLocked ? authStore.userStoreId : '')
let searchTimeout = null

const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 500)
}

const handlePageChange = (page = 1) => {
  const filters = {
    search: searchQuery.value,
    store_id: storeFilter.value,
  }

  openingStockStore.fetchOpeningStocks(page, filters).catch(() => {
    toast.error('فشل النظام في جلب مستندات بضاعة أول المدة.')
  })
}

onMounted(async () => {
  handlePageChange(1)
  await storeStore.fetchStores(1, { is_active: 1 })
})

const goToCreatePage = () => {
  router.push('/app/opening-stocks/create')
}

const goToEditPage = (openingStock) => {
  const canEdit =
    authStore.can('opening_stock.update') ||
    (openingStock.status === 'draft' &&
      (authStore.can('opening_stock.draft') || authStore.can('opening_stock.confirm')))
  if (!canEdit) return
  router.push(`/app/opening-stocks/${openingStock.id}/edit`)
}

const isConfirmDialogOpen = ref(false)
const stockToConfirm = ref(null)

const openConfirmDialog = (openingStock) => {
  stockToConfirm.value = openingStock
  isConfirmDialogOpen.value = true
}

const confirmSelectedOpeningStock = async () => {
  if (!stockToConfirm.value) return
  try {
    await openingStockStore.confirmOpeningStock(stockToConfirm.value.id)
    toast.success(
      `تم اعتماد وترحيل مستند بضاعة أول المدة رقم '#${stockToConfirm.value.opening_number}' بنجاح.`,
    )
    await handlePageChange(pagination.value?.current_page || 1)
  } catch {
    toast.error(openingStockStore.error || 'تعذر اعتماد مسودة بضاعة أول المدة.')
  } finally {
    isConfirmDialogOpen.value = false
    stockToConfirm.value = null
  }
}

const isDeleteDialogOpen = ref(false)
const stockToDelete = ref(null)

const openDeleteDialog = (openingStock) => {
  stockToDelete.value = openingStock
  isDeleteDialogOpen.value = true
}

const deleteSelectedOpeningStock = async () => {
  if (!stockToDelete.value) return

  try {
    await openingStockStore.deleteOpeningStock(stockToDelete.value.id)
    toast.success(
      `تم حذف مستند بضاعة أول المدة رقم '#${stockToDelete.value.opening_number || stockToDelete.value.id}' وعكس أثره بنجاح.`,
    )

    if (openingStocks.value.length === 1 && pagination.value?.current_page > 1) {
      await handlePageChange(pagination.value.current_page - 1)
    } else {
      await handlePageChange(pagination.value?.current_page || 1)
    }
  } catch {
    toast.error(openingStockStore.error || 'تعذر حذف مستند بضاعة أول المدة.')
  } finally {
    isDeleteDialogOpen.value = false
    stockToDelete.value = null
  }
}
</script>
