<!--src/views/employees/EmployeeDetailsModal.vue-->
<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="modelValue"
      class="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-40 p-3 sm:p-4"
      @click.self="close"
    >
      <div
        class="bg-surface-section border border-surface-border border-t-4 border-t-primary rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-right font-sans"
        role="dialog"
        aria-modal="true"
        dir="rtl"
      >
        <!-- الترويسة -->
        <div
          class="px-5 py-4 bg-surface-header border-b border-surface-border flex flex-wrap justify-between items-center gap-3 shrink-0"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <h3 class="text-lg font-black text-text-primary">
              {{ employee?.name || 'حساب الموظف' }}
            </h3>
            <span v-if="employee?.job_title" class="text-xs font-bold text-text-muted">
              {{ employee.job_title }}
            </span>
            <AppBadge v-if="employee?.cost_center?.name" variant="info" size="xs" pill>
              {{ employee.cost_center.name }}
            </AppBadge>
            <AppBadge
              v-if="employee"
              :variant="employee.is_active ? 'success' : 'neutral'"
              size="xs"
              pill
              dot
            >
              {{ employee.is_active ? 'نشط' : 'غير نشط' }}
            </AppBadge>
          </div>

          <div class="flex items-center gap-2">
            <AppButton
              v-if="employee?.is_active && authStore.can('payment_voucher.create')"
              size="sm"
              @click="$emit('pay', employee)"
            >
              صرف
            </AppButton>
            <AppButton
              v-if="employee?.is_active && authStore.can('receipt_voucher.create')"
              size="sm"
              variant="secondary"
              @click="$emit('recover', employee)"
            >
              استرداد
            </AppButton>
            <AppButton
              v-if="lines.length > 0"
              size="sm"
              variant="secondary"
              @click="printStatement"
            >
              طباعة الكشف
            </AppButton>
            <button
              type="button"
              @click="close"
              class="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-card transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div class="p-5 overflow-y-auto flex-1 custom-scrollbar">
          <div v-if="statementLoading && !statementData" class="py-16 text-center text-text-muted text-sm">
            جاري تحميل كشف حساب الموظف...
          </div>

          <EmployeeStatementPanel
            v-else-if="statementData"
            :key="employeeId"
            :statement="statementData"
            :loading="statementLoading"
            @load="loadPeriod"
          />
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useEmployeeStore } from '@/stores/employeeStore'
import { useAuthStore } from '@/stores/authStore'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmployeeStatementPanel from './EmployeeStatementPanel.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  employeeId: { type: [Number, String], default: null },
})

const emit = defineEmits(['update:modelValue', 'pay', 'recover'])

const router = useRouter()
const authStore = useAuthStore()
const employeeStore = useEmployeeStore()
const { statementData, statementLoading } = storeToRefs(employeeStore)

// آخر فترة معروضة: تُحفظ هنا حتى يبقى الكشف على نفس الفترة عند تحديثه بعد حفظ سند
const period = ref({ from_date: '', to_date: '' })

const employee = computed(() => statementData.value?.employee || null)
const summary = computed(() => statementData.value?.summary || {})
const lines = computed(() => statementData.value?.lines || [])

const loadStatement = async () => {
  if (!props.employeeId) return
  try {
    await employeeStore.fetchStatement(props.employeeId, {
      from_date: period.value.from_date || undefined,
      to_date: period.value.to_date || undefined,
    })
  } catch {
    // الخطأ يُعالج في الـ store
  }
}

const loadPeriod = (newPeriod) => {
  period.value = newPeriod
  loadStatement()
}

const close = () => emit('update:modelValue', false)

// إعادة استخدام صفحة طباعة كشف الحساب المساعد القائمة بنفس هيكل بياناتها
const printStatement = () => {
  if (!employee.value) return
  sessionStorage.setItem(
    'printData',
    JSON.stringify({
      grandSummary: {
        grand_total_contract_value: summary.value.previous_balance || 0,
        grand_total_due_value: summary.value.total_debit || 0,
        grand_total_paid: summary.value.total_credit || 0,
        grand_total_remaining: summary.value.closing_balance || 0,
        total_companies: 1,
        total_projects: lines.value.length,
        title_override: `كشف حساب الموظف: ${employee.value.name} (الرصيد الموجب = له، السالب = عليه)`,
      },
      companiesSummary: lines.value.map((line) => ({
        id: line.id,
        name: line.description,
        license_number: line.date,
        projects_count: line.document_number || '-',
        total_contract_value: line.debit,
        total_due_value: line.credit,
        total_paid: line.credit - line.debit,
        total_remaining: line.balance,
      })),
    }),
  )
  const routeData = router.resolve({ name: 'SubLedgerPrint' })
  window.open(routeData.href, '_blank')
}

watch(
  () => [props.modelValue, props.employeeId],
  ([isOpen, id]) => {
    if (isOpen && id) {
      period.value = { from_date: '', to_date: '' }
      loadStatement()
    }
  },
  { immediate: true },
)

defineExpose({ refresh: loadStatement })
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgb(var(--color-surface-border));
  border-radius: 10px;
}
</style>
