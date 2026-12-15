<template>
  <div class="space-y-5 text-right font-sans" dir="rtl">
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="text-2xl font-bold text-text-primary">دليل مراكز التكلفة</h1>
        <p class="text-xs text-text-muted">
          إدارة الفروع والأقسام ومراكز التكلفة الشجرية لمتابعة الإيرادات والمصروفات والربحية
        </p>
      </div>

      <AppButton
        v-if="authStore.can('cost_center.create')"
        @click="openModal(null, true)"
        variant="primary"
      >
        <span class="flex items-center gap-1.5">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 4v16m8-8H4"
            />
          </svg>
          إضافة مركز تكلفة رئيسي
        </span>
      </AppButton>
    </div>

    <CostCentersTree
      :cost-centers="costCenters"
      :loading="loading"
      @add-child="handleOpenAddChild"
      @edit-node="handleOpenEditNode"
      @delete-node="openDeleteDialog"
    />

    <CostCenterModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :cost-center="selectedCostCenter"
      :is-saving="saving"
      @save="handleSave"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف مركز التكلفة"
      :message="`هل أنت متأكد من رغبتك في حذف مركز التكلفة '${costCenterToDelete?.name}' (${costCenterToDelete?.code})؟`"
      @confirmed="deleteSelectedCostCenter"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import CostCentersTree from './CostCentersTree.vue'
import CostCenterModal from './CostCenterModal.vue'

const costCenterStore = useCostCenterStore()
const authStore = useAuthStore()
const { costCenters, loading, saving } = storeToRefs(costCenterStore)
const toast = useToast()

const isModalOpen = ref(false)
const selectedCostCenter = ref(null)
const isDeleteDialogOpen = ref(false)
const costCenterToDelete = ref(null)

const refreshTree = () => {
  costCenterStore.fetchCostCenters().catch(() => {
    toast.error(costCenterStore.error || 'حدث خطأ أثناء تحميل شجرة مراكز التكلفة.')
  })
}

onMounted(() => {
  refreshTree()
})

const openModal = (initialData = null, isRoot = false) => {
  costCenterStore.clearErrors()
  if (isRoot) {
    selectedCostCenter.value = {
      id: null,
      parent_id: null,
      code: '',
      name: '',
      description: '',
      is_active: true,
    }
  } else {
    selectedCostCenter.value = initialData
  }
  isModalOpen.value = true
}

const handleOpenAddChild = (parentNode) => {
  if (!authStore.can('cost_center.create')) {
    toast.error('عذراً، لا تمتلك صلاحية إضافة مراكز تكلفة فرعية.')
    return
  }
  openModal(
    {
      id: null,
      parent_id: parentNode.id,
      code: '',
      name: '',
      description: '',
      is_active: true,
    },
    false,
  )
}

const handleOpenEditNode = (node) => {
  if (!authStore.can('cost_center.update')) {
    toast.error('عذراً، لا تمتلك صلاحية تعديل مراكز التكلفة.')
    return
  }
  openModal({ ...node }, false)
}

const handleSave = async (formData) => {
  try {
    if (formData.id) {
      await costCenterStore.updateCostCenter(formData.id, formData)
      toast.success(`تم تحديث مركز التكلفة '${formData.name}' بنجاح.`)
    } else {
      await costCenterStore.createCostCenter(formData)
      toast.success(`تم إضافة مركز التكلفة '${formData.name}' بنجاح.`)
    }
    refreshTree()
    isModalOpen.value = false
  } catch (error) {
    toast.error(
      costCenterStore.error || error.response?.data?.message || 'فشلت عملية حفظ مركز التكلفة.',
    )
  }
}

const openDeleteDialog = (node) => {
  costCenterToDelete.value = node
  isDeleteDialogOpen.value = true
}

const deleteSelectedCostCenter = async () => {
  if (!costCenterToDelete.value) return
  try {
    await costCenterStore.deleteCostCenter(costCenterToDelete.value.id)
    toast.success(`تم حذف مركز التكلفة '${costCenterToDelete.value.name}' بنجاح.`)
    refreshTree()
  } catch (error) {
    toast.error(
      costCenterStore.error ||
        error.response?.data?.message ||
        'تعذر حذف مركز التكلفة لوجود فروع أو حركات مرتبطة به.',
    )
  } finally {
    isDeleteDialogOpen.value = false
    costCenterToDelete.value = null
  }
}
</script>
