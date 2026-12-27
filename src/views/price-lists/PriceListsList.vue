<!--src/views/price-lists/PriceListsList.vue-->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-text-primary">فئات أسعار البيع</h1>
      <AppButton v-if="authStore.can('price_list.create')" @click="openModal()">
        إضافة فئة سعر
      </AppButton>
    </div>

    <AppTable
      :headers="tableHeaders"
      :items="priceLists"
      :is-loading="loading"
      :row-clickable="authStore.can('price_list.update')"
      @row-click="openModal"
    >
      <template #cell-name="{ item }">
        <span class="font-bold text-text-primary text-base">{{ item.name }}</span>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            v-if="authStore.can('price_list.update')"
            @click="openModal(item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="تعديل الاسم"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('price_list.delete')"
            @click="openDeleteDialog(item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            title="حذف الفئة"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </template>
    </AppTable>

    <PriceListModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :price-list="selectedPriceList"
      :is-saving="saving"
      @save="handleSave"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف فئة السعر"
      :message="`هل تريد حذف فئة السعر '${priceListToDelete?.name}'؟`"
      @confirmed="handleDelete"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useAuthStore } from '@/stores/authStore'
import { usePriceListStore } from '@/stores/priceListStore'

import AppButton from '@/components/ui/AppButton.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import PriceListModal from './PriceListModal.vue'

const authStore = useAuthStore()
const priceListStore = usePriceListStore()
const { priceLists, loading, saving } = storeToRefs(priceListStore)
const toast = useToast()

const tableHeaders = computed(() => {
  const headers = [
    { key: 'id', label: '#' },
    { key: 'name', label: 'اسم الفئة', class: 'min-w-[200px]' },
  ]
  if (authStore.can('price_list.update') || authStore.can('price_list.delete')) {
    headers.push({ key: 'actions', label: 'إجراءات', class: 'text-left min-w-[100px]' })
  }
  return headers
})

const loadPriceLists = async () => {
  try {
    await priceListStore.fetchPriceLists()
  } catch {
    toast.error('تعذر جلب فئات الأسعار.')
  }
}

onMounted(loadPriceLists)

const isModalOpen = ref(false)
const selectedPriceList = ref(null)

const openModal = (priceList = null) => {
  if (priceList && !authStore.can('price_list.update')) return
  selectedPriceList.value = priceList ? { ...priceList } : null
  isModalOpen.value = true
}

const handleSave = async (formData) => {
  try {
    await priceListStore.savePriceList(formData)
    toast.success(`تم حفظ فئة السعر '${formData.name}' بنجاح.`)
    isModalOpen.value = false
    await loadPriceLists()
  } catch (error) {
    toast.error(error.response?.data?.message || 'تعذر حفظ فئة السعر.')
  }
}

const isDeleteDialogOpen = ref(false)
const priceListToDelete = ref(null)

const openDeleteDialog = (priceList) => {
  priceListToDelete.value = priceList
  isDeleteDialogOpen.value = true
}

const handleDelete = async () => {
  if (!priceListToDelete.value) return
  try {
    await priceListStore.deletePriceList(priceListToDelete.value.id)
    toast.success(`تم حذف فئة السعر '${priceListToDelete.value.name}' بنجاح.`)
    await loadPriceLists()
  } catch (error) {
    toast.error(error.response?.data?.message || 'تعذر حذف فئة السعر.')
  } finally {
    isDeleteDialogOpen.value = false
    priceListToDelete.value = null
  }
}
</script>
