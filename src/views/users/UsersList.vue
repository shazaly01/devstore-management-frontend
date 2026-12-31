<!---src\views\users\UsersList.vue--->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold text-gray-800 dark:text-text-primary">إدارة المستخدمين</h1>
      <AppButton @click="openUserModal()"> إضافة مستخدم </AppButton>
    </div>

    <AppCard>
      <AppTable
        :headers="tableHeaders"
        :items="users || []"
        :is-loading="loading"
        @row-click="openUserModal"
      >
        <template #cell-phone="{ item }">
          <span v-if="item.phone" class="font-mono text-xs font-semibold text-text-primary">
            {{ item.phone }}
          </span>
          <span v-else class="text-text-muted text-sm">—</span>
        </template>

        <template #cell-role="{ item }">
          <span
            v-if="item.roles && item.roles.length > 0"
            class="px-3 py-1 text-sm font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
          >
            {{ item.roles[0].name }}
          </span>
          <span v-else class="text-text-muted"> لا يوجد دور </span>
        </template>

        <template #cell-store="{ item }">
          <span v-if="item.store" class="font-medium text-text-primary">
            {{ item.store.name }}
          </span>
          <span v-else class="text-text-muted text-sm">—</span>
        </template>

        <template #cell-treasury="{ item }">
          <span v-if="item.treasury" class="font-medium text-text-primary">
            {{ item.treasury.name }}
          </span>
          <span v-else class="text-text-muted text-sm">—</span>
        </template>

        <template #cell-bank="{ item }">
          <span v-if="item.bank" class="font-medium text-text-primary">
            {{ item.bank.name }}
          </span>
          <span v-else class="text-text-muted text-sm">—</span>
        </template>

        <template #cell-cost_center="{ item }">
          <span
            v-if="item.cost_center"
            class="px-2 py-0.5 text-xs font-bold rounded-full bg-primary/10 text-primary border border-primary/25"
          >
            {{ item.cost_center.name }}
          </span>
          <span v-else class="text-text-muted text-xs">عام / كل الفروع</span>
        </template>

        <template #cell-stock_control="{ item }">
          <span
            v-if="item.stock_control"
            class="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300"
          >
            مفعّل
          </span>
          <span
            v-else
            class="px-2.5 py-0.5 text-xs font-medium rounded-full bg-gray-100 text-gray-600 dark:bg-surface-border dark:text-text-secondary"
          >
            غير مفعّل
          </span>
        </template>

        <template #cell-actions="{ item }">
          <div class="flex justify-end space-x-4 space-x-reverse">
            <button
              @click.stop="openUserModal(item)"
              class="font-semibold text-blue-500 hover:text-blue-700 cursor-pointer"
            >
              تعديل
            </button>
            <button
              v-if="canResetPassword(item)"
              @click.stop="openResetDialog(item)"
              class="font-semibold text-primary hover:text-primary-dark whitespace-nowrap cursor-pointer"
              title="إعطاء كلمة مرور مؤقتة لمن نسي كلمته"
            >
              إعادة تعيين كلمة المرور
            </button>
            <button
              v-if="!hasSuperAdminRole(item)"
              @click.stop="openDeleteDialog(item)"
              class="font-semibold text-danger hover:text-red-700 cursor-pointer"
            >
              حذف
            </button>
          </div>
        </template>
      </AppTable>

      <AppPagination :meta="pagination" @page-change="handlePageChange" />
    </AppCard>

    <UserModal
      v-model="isModalOpen"
      :user="selectedUser"
      :is-saving="isSaving"
      @save="handleSaveUser"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف المستخدم"
      :message="`هل أنت متأكد من رغبتك في حذف المستخدم '${userToDelete?.full_name}'؟`"
      @confirmed="deleteSelectedUser"
    />

    <AppConfirmDialog
      v-model="isResetDialogOpen"
      title="إعادة تعيين كلمة المرور"
      :message="`ستتوقف كلمة مرور '${userToReset?.full_name}' الحالية ويخرج من أجهزته المفتوحة، وتظهر لك كلمة مؤقتة ترسلها له. هل تريد المتابعة؟`"
      @confirmed="resetSelectedUserPassword"
    />

    <AppDialog
      :model-value="Boolean(temporaryPassword)"
      title="كلمة المرور المؤقتة"
      size-class="max-w-sm"
      dir="rtl"
      @update:model-value="temporaryPassword = ''"
    >
      <div class="space-y-4 text-center">
        <p class="text-sm text-text-secondary">
          أرسل هذه الكلمة إلى <strong>{{ userToReset?.full_name }}</strong>
        </p>
        <p
          class="select-all rounded-xl border border-primary/25 bg-primary/10 py-4 text-3xl font-black font-mono tracking-widest text-primary"
          dir="ltr"
        >
          {{ temporaryPassword }}
        </p>
        <p class="text-xs text-text-muted leading-relaxed">
          لن تظهر مرة أخرى بعد إغلاق النافذة. سيختار المستخدم كلمته الخاصة عند الدخول بها.
        </p>
        <div class="flex justify-center gap-3">
          <AppButton type="button" size="sm" @click="copyTemporaryPassword">نسخ</AppButton>
          <AppButton type="button" size="sm" variant="secondary" @click="temporaryPassword = ''">
            إغلاق
          </AppButton>
        </div>
      </div>
    </AppDialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useUserStore } from '@/stores/userStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

// استيراد المكونات
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import UserModal from './UserModal.vue'

// إعدادات
const userStore = useUserStore()
const authStore = useAuthStore()
const { users, loading, pagination } = storeToRefs(userStore)
const toast = useToast()

// تعريف أعمدة الجدول بعد إضافة عمود التحكم بالمخزون
const tableHeaders = [
  { key: 'id', label: '#' },
  { key: 'full_name', label: 'الاسم الكامل' },
  { key: 'username', label: 'اسم المستخدم' },
  { key: 'phone', label: 'هاتف / واتساب' },
  { key: 'role', label: 'الدور' },
  { key: 'store', label: 'المخزن الافتراضي' },
  { key: 'treasury', label: 'الخزنة الافتراضية' },
  { key: 'bank', label: 'البنك الافتراضي' },
  { key: 'cost_center', label: 'مركز التكلفة' },
  { key: 'stock_control', label: 'التحكم بالمخزون' },
  { key: 'created_at', label: 'تاريخ الإنشاء' },
  { key: 'actions', label: 'إجراءات', class: 'text-left' },
]

// دالة للتحقق من دور Super Admin
const hasSuperAdminRole = (user) => {
  return user.roles && user.roles.some((role) => role.name === 'Super Admin')
}

// منطق جلب البيانات والترقيم
const handlePageChange = (page) => {
  userStore.fetchUsers(page).catch(() => {
    toast.error('حدث خطأ أثناء جلب بيانات المستخدمين.')
  })
}

onMounted(() => {
  handlePageChange(1)
})

// منطق الحفظ
const isModalOpen = ref(false)
const selectedUser = ref(null)
const isSaving = ref(false)

const openUserModal = (user = null) => {
  // لا تسمح بتعديل مستخدم Super Admin
  if (user && hasSuperAdminRole(user)) {
    toast.info('لا يمكن تعديل مستخدم Super Admin.')
    return
  }
  selectedUser.value = user
  isModalOpen.value = true
}

const handleSaveUser = async (formData) => {
  isSaving.value = true
  try {
    if (formData.id) {
      await userStore.updateUser(formData.id, formData)
      toast.success(`تم تعديل المستخدم '${formData.full_name}' بنجاح.`)
    } else {
      await userStore.createUser(formData)
      toast.success(`تمت إضافة المستخدم '${formData.full_name}' بنجاح.`)
    }
    await userStore.fetchUsers(pagination.value.current_page)
    isModalOpen.value = false
  } catch (error) {
    const message = error.response?.data?.message || 'حدث خطأ أثناء حفظ البيانات.'
    toast.error(message)
  } finally {
    isSaving.value = false
  }
}

// منطق الحذف
const isDeleteDialogOpen = ref(false)
const userToDelete = ref(null)

const openDeleteDialog = (user) => {
  userToDelete.value = user
  isDeleteDialogOpen.value = true
}

const deleteSelectedUser = async () => {
  if (userToDelete.value) {
    try {
      await userStore.deleteUser(userToDelete.value.id)
      toast.success(`تم حذف المستخدم '${userToDelete.value.full_name}' بنجاح.`)
    } catch (error) {
      const message = error.response?.data?.message || 'حدث خطأ أثناء محاولة الحذف.'
      toast.error(message)
    } finally {
      userToDelete.value = null
    }
  }
}

// منطق إعادة تعيين كلمة المرور لمن نسيها
const isResetDialogOpen = ref(false)
const userToReset = ref(null)
const temporaryPassword = ref('')

// المدير يغيّر كلمته هو من قائمة حسابه أعلى الشاشة
const canResetPassword = (user) =>
  authStore.can('user.update') && !hasSuperAdminRole(user) && user.id !== authStore.user?.id

const openResetDialog = (user) => {
  userToReset.value = user
  isResetDialogOpen.value = true
}

const resetSelectedUserPassword = async () => {
  try {
    temporaryPassword.value = await userStore.resetUserPassword(userToReset.value.id)
  } catch (error) {
    toast.error(error.response?.data?.message || 'تعذرت إعادة تعيين كلمة المرور.')
  }
}

const copyTemporaryPassword = async () => {
  try {
    await navigator.clipboard.writeText(temporaryPassword.value)
    toast.success('تم نسخ كلمة المرور المؤقتة.')
  } catch {
    // النسخ الآلي غير متاح عند فتح النظام عبر HTTP
    toast.info('تعذر النسخ التلقائي. حدد الرقم وانسخه يدوياً.')
  }
}
</script>
