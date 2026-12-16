<!-- src/views/accounts/AccountsList.vue -->
<template>
  <div class="space-y-5 text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية الهادئة -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div class="flex flex-col gap-1">
        <h1 class="text-2xl font-bold text-text-primary">شجرة الحسابات</h1>
        <p class="text-xs text-text-muted">
          انقر على أي حساب رئيسي لفتح فروعه — الحسابات القياسية المثبتة محمية من التعديل والحذف
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <AppButton variant="secondary" @click="refreshTreeStructure" :disabled="loading">
          <span class="flex items-center gap-1.5">
            <ArrowPathIcon class="w-4 h-4" :class="{ 'animate-spin': loading }" />
            تحديث
          </span>
        </AppButton>

        <AppButton
          v-if="authStore.can('account.create')"
          @click="handleOpenAddGeneral"
          variant="primary"
        >
          <span class="flex items-center gap-1.5">
            <PlusIcon class="w-4 h-4" />
            إضافة حساب فرعي
          </span>
        </AppButton>
      </div>
    </div>

    <!-- جدول شجرة الحسابات الموحّد بعرض الصفحة الكامل -->
    <AccountsTree
      ref="treeRef"
      :accounts="accounts"
      :loading="loading"
      @add-child="handleOpenAddChild"
      @edit-node="handleOpenEditNode"
      @delete-node="openDeleteDialog"
      @view-ledger="goToAccountLedger"
    />

    <!-- نافذة إضافة / تعديل الحساب -->
    <AccountModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :account="modalAccountData"
      :is-saving="isSaving"
      @save="handleSaveAccount"
    />

    <!-- نافذة تأكيد الحذف -->
    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف الحساب المالي"
      :message="`هل أنت متأكد من حذف الحساب '${accountToDelete?.name}' (${accountToDelete?.code}) من شجرة الحسابات؟`"
      @confirmed="deleteSelectedAccount"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAccountStore } from '@/stores/accountStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppButton from '@/components/ui/AppButton.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import AccountsTree from './AccountsTree.vue'
import AccountModal from './AccountModal.vue'
import { PlusIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

const router = useRouter()
const accountStore = useAccountStore()
const authStore = useAuthStore()
const { accounts, loading } = storeToRefs(accountStore)
const toast = useToast()

const treeRef = ref(null)
const isModalOpen = ref(false)
const isSaving = ref(false)
const modalAccountData = ref(null)
const isDeleteDialogOpen = ref(false)
const accountToDelete = ref(null)

const refreshTreeStructure = () => {
  accountStore.fetchAccounts(1).catch(() => {
    toast.error(accountStore.error || 'حدث خطأ أثناء تحميل شجرة الحسابات.')
  })
}

onMounted(() => {
  refreshTreeStructure()
})

const handleOpenAddGeneral = () => {
  if (!authStore.can('account.create')) {
    toast.error('عذراً، لا تمتلك صلاحية إضافة حسابات مالية.')
    return
  }
  accountStore.validationErrors = null
  modalAccountData.value = {
    id: null,
    name: '',
    parent_id: '',
    type: 'normal',
    nature: 'debit',
    requires_cost_center: false,
  }
  isModalOpen.value = true
}

const handleOpenAddChild = (parentNode) => {
  if (!authStore.can('account.create')) {
    toast.error('عذراً، لا تمتلك صلاحية إضافة حسابات فرعية.')
    return
  }
  if (!parentNode.can_add_children) {
    toast.warning('لا يمكن التفريع اليدوي تحت هذا الحساب.')
    return
  }
  accountStore.validationErrors = null
  modalAccountData.value = {
    id: null,
    name: '',
    parent_id: parentNode.id,
    type: parentNode.type && parentNode.type !== 'system' ? parentNode.type : 'normal',
    nature: parentNode.nature || 'debit',
    requires_cost_center: false,
  }
  isModalOpen.value = true
}

const handleOpenEditNode = (node) => {
  if (!authStore.can('account.update') || !node.can_edit) {
    toast.error('لا يمكن تعديل هذا الحساب.')
    return
  }
  accountStore.validationErrors = null
  modalAccountData.value = { ...node }
  isModalOpen.value = true
}

const handleSaveAccount = async (formData) => {
  isSaving.value = true
  try {
    let response
    if (formData.id) {
      response = await accountStore.updateAccount(formData.id, formData)
      toast.success(`تم تحديث الحساب '${formData.name}' بنجاح.`)
    } else {
      response = await accountStore.createAccount(formData)
      toast.success(
        `تم إنشاء الحساب '${formData.name}' بكود (${response?.data?.code || 'تلقائي'}) بنجاح.`,
      )
    }
    await accountStore.fetchAccounts(1)
    if (response?.data?.id && treeRef.value?.expandPathTo) {
      treeRef.value.expandPathTo(response.data.id)
    }
    isModalOpen.value = false
  } catch (error) {
    const errorMessage =
      accountStore.error || error.response?.data?.message || 'فشلت عملية حفظ الحساب المالي.'
    toast.error(errorMessage)
  } finally {
    isSaving.value = false
  }
}

const openDeleteDialog = (node) => {
  if (!node.can_delete) {
    toast.warning('هذا الحساب محمي ولا يمكن حذفه.')
    return
  }
  accountToDelete.value = node
  isDeleteDialogOpen.value = true
}

const deleteSelectedAccount = async () => {
  if (!accountToDelete.value) return
  try {
    await accountStore.deleteAccount(accountToDelete.value.id)
    toast.success(`تم حذف الحساب '${accountToDelete.value.name}' من الشجرة بنجاح.`)
    refreshTreeStructure()
  } catch (error) {
    const errorMessage =
      accountStore.error ||
      error.response?.data?.message ||
      'تعذر حذف الحساب المالي لوجود ارتباطات مالية أو أبناء تابعين له.'
    toast.error(errorMessage)
  } finally {
    isDeleteDialogOpen.value = false
    accountToDelete.value = null
  }
}

const goToAccountLedger = (node) => {
  router.push({
    name: 'AccountLedgerReport',
    query: { account_id: node.id },
  })
}
</script>
