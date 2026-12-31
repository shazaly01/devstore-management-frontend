<!--src/views/stock-transfers/StockTransfersList.vue-->
<template>
  <div class="space-y-6">
    <div class="flex flex-wrap justify-between items-center gap-3 mb-6">
      <div class="text-right" dir="rtl">
        <h1 class="text-2xl font-black text-text-primary">التحويلات بين المخازن</h1>
        <p class="text-xs text-text-secondary mt-1">
          إدارة سندات نقل الأصناف والتشغيلات بين المخازن والفروع بالتكلفة مع الترحيل المحاسبي الآلي.
        </p>
      </div>
      <AppButton v-if="canCreateTransfer" type="button" @click="goToCreatePage">
        تحويل مخزني جديد
      </AppButton>
    </div>

    <div class="flex flex-wrap items-center gap-2 mb-4" dir="rtl">
      <button
        v-for="tab in directionTabs"
        :key="tab.value"
        type="button"
        @click="selectDirection(tab.value)"
        :aria-pressed="directionFilter === tab.value"
        class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-black transition-all cursor-pointer"
        :class="
          directionFilter === tab.value
            ? 'border-primary bg-primary/15 text-primary shadow-xs'
            : 'border-surface-border bg-surface-card text-text-secondary hover:border-primary/50 hover:text-text-primary'
        "
      >
        <span>{{ tab.label }}</span>
        <span
          v-if="tab.badge > 0"
          class="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black bg-warning text-white"
        >
          {{ tab.badge }}
        </span>
      </button>
    </div>

    <StockTransferFilters
      v-model:searchQuery="searchQuery"
      v-model:fromStoreFilter="fromStoreFilter"
      v-model:toStoreFilter="toStoreFilter"
      v-model:statusFilter="statusFilter"
      :stores="filterStores"
      @update:searchQuery="onSearch"
      @update:fromStoreFilter="handlePageChange(1)"
      @update:toStoreFilter="handlePageChange(1)"
      @update:statusFilter="handlePageChange(1)"
    />

    <StockTransferTable
      :transfers="stockTransfers"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @edit-transfer="goToEditPage"
      @print-transfer="openPrintPage"
      @confirm-transfer="openConfirmDialog"
      @delete-transfer="openDeleteDialog"
      @row-clicked="goToEditPage"
    />

    <AppConfirmDialog
      v-model="isConfirmDialogOpen"
      title="تأكيد اعتماد وترحيل سند التحويل"
      :message="`هل أنت متأكد من اعتماد سند التحويل رقم '#${transferToConfirm?.transfer_number}' من (${transferToConfirm?.from_store_name}) إلى (${transferToConfirm?.to_store_name})؟ سيتم تحريك المخزون وتوليد القيد المحاسبي فوراً.`"
      @confirmed="confirmSelectedTransfer"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف سند التحويل المخزني"
      :message="`هل أنت متأكد من رغبتك في حذف سند التحويل رقم '#${transferToDelete?.transfer_number}'؟ في حال كان السند مؤكداً سيتم عكس حركاته المخزنية وقيده المالي بالكامل.`"
      @confirmed="deleteSelectedTransfer"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useStockTransferStore } from '@/stores/stockTransferStore'
import { useStoreStore } from '@/stores/storeStore'
import { useLookupStore } from '@/stores/lookupStore'
import { useAuthStore } from '@/stores/authStore'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import StockTransferFilters from './StockTransferFilters.vue'
import StockTransferTable from './StockTransferTable.vue'

const router = useRouter()
const toast = useToast()

const stockTransferStore = useStockTransferStore()
const storeStore = useStoreStore()
const lookupStore = useLookupStore()
const authStore = useAuthStore()

const { stockTransfers, pagination, pendingIncomingCount, loading } =
  storeToRefs(stockTransferStore)

const searchQuery = ref('')
const fromStoreFilter = ref('')
const toStoreFilter = ref('')
const statusFilter = ref('')
const directionFilter = ref('all')
let searchTimeout = null

const isScopedUser = computed(() => authStore.isStoreLocked || authStore.isBranchLocked)

const directionTabs = computed(() => {
  const tabs = [
    { value: 'all', label: 'كل التحويلات', badge: 0 },
    {
      value: 'pending_incoming',
      label: isScopedUser.value ? 'بانتظار استلامي' : 'بانتظار الاعتماد',
      badge: pendingIncomingCount.value,
    },
  ]

  if (isScopedUser.value) {
    tabs.push(
      { value: 'incoming', label: 'الواردة إليّ', badge: 0 },
      { value: 'outgoing', label: 'الصادرة من عندي', badge: 0 },
    )
  }

  return tabs
})

const selectDirection = (dir) => {
  if (directionFilter.value === dir) return
  directionFilter.value = dir
  handlePageChange(1)
}

const canCreateTransfer = computed(
  () => authStore.can('stock_transfer.draft') || authStore.can('stock_transfer.confirm'),
)

const canUseAdminStores = computed(
  () => authStore.can('store.view') && !authStore.isStoreLocked && !authStore.isBranchLocked,
)
const filterStores = computed(() =>
  canUseAdminStores.value ? storeStore.stores : lookupStore.transferDestinationStores,
)

const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 450)
}

const handlePageChange = (page = 1) => {
  const filters = {
    search: searchQuery.value,
    from_store_id: fromStoreFilter.value,
    to_store_id: toStoreFilter.value,
    status: statusFilter.value,
    direction: directionFilter.value !== 'all' ? directionFilter.value : '',
  }

  stockTransferStore.fetchStockTransfers(page, filters).catch(() => {
    toast.error(stockTransferStore.error || 'فشل في جلب سندات التحويل بين المخازن.')
  })
}

onMounted(async () => {
  handlePageChange(1)
  if (canUseAdminStores.value) {
    await storeStore.fetchStores(1, { is_active: 1 })
  } else {
    await lookupStore.fetchTransferDestinationStores({ is_active: 1 })
  }
})

const goToCreatePage = () => router.push('/app/stock-transfers/create')
const goToEditPage = (transfer) => router.push(`/app/stock-transfers/${transfer.id}/edit`)
const openPrintPage = (transfer) => window.open(`/print/stock-transfers/${transfer.id}`, '_blank')

// اعتماد سريع للمسودة
const isConfirmDialogOpen = ref(false)
const transferToConfirm = ref(null)

const openConfirmDialog = (transfer) => {
  transferToConfirm.value = transfer
  isConfirmDialogOpen.value = true
}

const confirmSelectedTransfer = async () => {
  if (!transferToConfirm.value) return
  try {
    await stockTransferStore.confirmStockTransfer(transferToConfirm.value.id)
    toast.success(`تم اعتماد سند التحويل '${transferToConfirm.value.transfer_number}' بنجاح.`)
    await handlePageChange(pagination.value?.current_page || 1)
  } catch {
    toast.error(stockTransferStore.error || 'فشلت عملية اعتماد سند التحويل.')
  } finally {
    isConfirmDialogOpen.value = false
    transferToConfirm.value = null
  }
}

// حذف سند التحويل
const isDeleteDialogOpen = ref(false)
const transferToDelete = ref(null)

const openDeleteDialog = (transfer) => {
  transferToDelete.value = transfer
  isDeleteDialogOpen.value = true
}

const deleteSelectedTransfer = async () => {
  if (!transferToDelete.value) return
  try {
    await stockTransferStore.deleteStockTransfer(transferToDelete.value.id)
    toast.success(`تم حذف سند التحويل '${transferToDelete.value.transfer_number}' بنجاح.`)

    if (stockTransfers.value.length === 1 && pagination.value?.current_page > 1) {
      await handlePageChange(pagination.value.current_page - 1)
    } else {
      await handlePageChange(pagination.value?.current_page || 1)
    }
  } catch {
    toast.error(stockTransferStore.error || 'فشلت عملية حذف سند التحويل المخزني.')
  } finally {
    isDeleteDialogOpen.value = false
    transferToDelete.value = null
  }
}
</script>
