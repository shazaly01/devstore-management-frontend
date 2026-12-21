<!--src/views/employees/EmployeesList.vue-->
<template>
  <div class="space-y-5">
    <div class="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">الموظفون</h1>
        <p class="text-xs text-text-muted mt-0.5">الرواتب، الصرف والسلف، وكشف حساب كل موظف</p>
      </div>

      <div class="flex items-center gap-2.5">
        <AppButton
          v-if="authStore.can('employee.payroll')"
          variant="secondary"
          @click="router.push({ name: 'PayrollRun' })"
        >
          ترحيل وصرف الرواتب
        </AppButton>
        <AppButton v-if="authStore.can('employee.create')" @click="openEmployeeModal()">
          إضافة موظف
        </AppButton>
      </div>
    </div>

    <!-- بطاقات الملخص -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-right" dir="rtl">
      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-primary shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">الموظفون (النشطون / الإجمالي)</div>
        <div class="text-xl font-black font-mono text-text-primary mt-1">
          {{ kpi.activeCount }}
          <span class="text-xs font-bold text-text-muted">/ {{ kpi.totalCount }}</span>
        </div>
      </div>
      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-success shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">مستحقات للموظفين (له)</div>
        <div class="text-xl font-black font-mono text-success mt-1">{{ formatCurrency(kpi.payable) }}</div>
      </div>
      <div class="p-4 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-danger shadow-2xs">
        <div class="text-[11px] font-bold text-text-muted">سلف على الموظفين (عليه)</div>
        <div class="text-xl font-black font-mono text-danger mt-1">{{ formatCurrency(kpi.advances) }}</div>
      </div>
    </div>

    <!-- الفلتر -->
    <AppCard>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-end" dir="rtl">
        <div class="md:col-span-2">
          <label class="block font-semibold text-xs mb-2 text-text-secondary">بحث سريع</label>
          <input
            v-model="searchQuery"
            @input="onSearch"
            type="text"
            placeholder="الاسم، الهاتف، المسمى الوظيفي..."
            class="block w-full px-3 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-semibold"
          />
        </div>
        <div>
          <label class="block font-semibold text-xs mb-2 text-text-secondary">الحالة</label>
          <select
            v-model="statusFilter"
            @change="handlePageChange(1)"
            class="block w-full px-3 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">الكل</option>
            <option value="1" class="bg-surface-section text-text-primary">نشط</option>
            <option value="0" class="bg-surface-section text-text-primary">غير نشط</option>
          </select>
        </div>
      </div>
    </AppCard>

    <EmployeesTable
      :employees="employees"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @view-details="openDetails"
      @pay="openVoucher($event, 'payment')"
      @edit="openEmployeeModal"
      @delete="openDeleteDialog"
    />

    <EmployeeModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :employee="selectedEmployee"
      :is-saving="loading"
      :validation-errors="validationErrors"
      @save="handleSaveEmployee"
    />

    <EmployeeDetailsModal
      ref="detailsModalRef"
      v-model="isDetailsOpen"
      :employee-id="detailsEmployeeId"
      @pay="openVoucher($event, 'payment')"
      @recover="openVoucher($event, 'receipt')"
    />

    <VoucherModal
      v-if="isVoucherOpen"
      v-model="isVoucherOpen"
      :voucher="voucherDraft"
      :is-saving="voucherLoading"
      :accounts="[]"
      :validation-errors="voucherValidationErrors"
      :balance-context="voucherBalanceContext"
      is-type-disabled
      @save="handleSaveVoucher"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف الموظف"
      :message="`هل أنت متأكد من حذف الموظف '${employeeToDelete?.name}'؟`"
      @confirmed="deleteSelectedEmployee"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useEmployeeStore } from '@/stores/employeeStore'
import { useVoucherStore } from '@/stores/voucherStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'

import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import EmployeesTable from './EmployeesTable.vue'
import EmployeeModal from './EmployeeModal.vue'
import EmployeeDetailsModal from './EmployeeDetailsModal.vue'
import VoucherModal from '@/views/vouchers/VoucherModal.vue'

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()
const employeeStore = useEmployeeStore()
const voucherStore = useVoucherStore()
const { employees, pagination, loading, validationErrors } = storeToRefs(employeeStore)
const { loading: voucherLoading, validationErrors: voucherValidationErrors } = storeToRefs(voucherStore)

const searchQuery = ref('')
const statusFilter = ref('')
let searchTimeout = null

const kpi = computed(() => {
  let activeCount = 0
  let payable = 0
  let advances = 0
  for (const e of employees.value || []) {
    if (e.is_active) activeCount += 1
    const bal = Number(e.current_balance || 0)
    if (bal > 0) payable += bal
    if (bal < 0) advances += Math.abs(bal)
  }
  return { totalCount: pagination.value?.total ?? employees.value.length, activeCount, payable, advances }
})

const handlePageChange = (page = 1) =>
  employeeStore.fetchEmployees(page, {
    per_page: 15,
    search: searchQuery.value,
    is_active: statusFilter.value,
  })

const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => handlePageChange(1), 400)
}

onMounted(() => handlePageChange(1))

const refreshAll = async () => {
  await handlePageChange(pagination.value?.current_page || 1)
  if (isDetailsOpen.value) await detailsModalRef.value?.refresh()
  employeeStore.fetchActiveEmployees()
}

// إضافة / تعديل
const isModalOpen = ref(false)
const selectedEmployee = ref(null)

const openEmployeeModal = (employee = null) => {
  validationErrors.value = null
  selectedEmployee.value = employee ? { ...employee } : null
  isModalOpen.value = true
}

const handleSaveEmployee = async (formData) => {
  try {
    await employeeStore.saveEmployee(formData)
    toast.success(formData.id ? 'تم تحديث بيانات الموظف.' : 'تم إضافة الموظف بنجاح.')
    isModalOpen.value = false
    await refreshAll()
  } catch {
    if (!validationErrors.value) toast.error(employeeStore.error)
  }
}

// كشف الحساب
const isDetailsOpen = ref(false)
const detailsEmployeeId = ref(null)
const detailsModalRef = ref(null)

const openDetails = (employee) => {
  if (!employee?.id) return
  detailsEmployeeId.value = employee.id
  isDetailsOpen.value = true
}

// صرف / استرداد عبر نافذة السند الموحدة
const isVoucherOpen = ref(false)
const voucherDraft = ref(null)
const voucherBalanceContext = ref(null)

const openVoucher = (employee, type) => {
  const perm = type === 'receipt' ? 'receipt_voucher.create' : 'payment_voucher.create'
  if (!authStore.can(perm)) {
    toast.error('ليس لديك صلاحية إنشاء هذا السند.')
    return
  }
  voucherValidationErrors.value = null

  const balance = Number(employee.current_balance || 0)
  const isPayment = type === 'payment'
  const suggested = isPayment ? (balance > 0 ? balance : '') : balance < 0 ? Math.abs(balance) : ''

  voucherDraft.value = {
    id: null,
    voucher_type: type,
    sub_ledger_type: 'employee',
    sub_ledger_id: employee.id,
    account_id: employee.account_id || '',
    cost_center_id: employee.cost_center_id || null,
    amount: suggested,
    notes: isPayment ? (balance > 0 ? 'صرف راتب' : 'سلفة') : 'استرداد سلفة',
  }
  voucherBalanceContext.value = { current_balance: balance }
  isVoucherOpen.value = true
}

const handleSaveVoucher = async (formData) => {
  try {
    await voucherStore.createVoucher(formData)
    toast.success('تم حفظ السند وتحديث حساب الموظف.')
    isVoucherOpen.value = false
    await refreshAll()
  } catch (error) {
    if (error.response?.status !== 422) {
      toast.error(voucherStore.error || 'حدث خطأ أثناء حفظ السند.')
    }
  }
}

// الحذف
const isDeleteDialogOpen = ref(false)
const employeeToDelete = ref(null)

const openDeleteDialog = (employee) => {
  employeeToDelete.value = employee
  isDeleteDialogOpen.value = true
}

const deleteSelectedEmployee = async () => {
  if (!employeeToDelete.value) return
  try {
    await employeeStore.deleteEmployee(employeeToDelete.value.id)
    toast.success('تم حذف الموظف.')
    await handlePageChange(pagination.value?.current_page || 1)
  } catch {
    toast.error(employeeStore.error)
  } finally {
    isDeleteDialogOpen.value = false
    employeeToDelete.value = null
  }
}
</script>
