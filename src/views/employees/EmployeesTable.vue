<!--src/views/employees/EmployeesTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="employees"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('view-details', $event)"
    >
      <template #cell-info="{ item }">
        <div class="flex flex-col gap-0.5 py-1 text-right" dir="rtl">
          <span class="font-bold text-text-primary text-base leading-tight">{{ item.name }}</span>
          <span class="text-xs text-text-muted">
            {{ item.job_title || 'بدون مسمى وظيفي' }}
            <template v-if="item.phone"> • <span class="font-mono">{{ item.phone }}</span></template>
          </span>
        </div>
      </template>

      <template #cell-branch="{ item }">
        <AppBadge v-if="item.cost_center?.name" variant="info" size="xs" pill>
          {{ item.cost_center.name }}
        </AppBadge>
        <span v-else class="text-xs text-text-muted">-</span>
      </template>

      <template #cell-basic_salary="{ item }">
        <span class="font-mono font-bold text-text-primary">{{ formatCurrency(item.basic_salary || 0) }}</span>
      </template>

      <template #cell-balance="{ item }">
        <div class="flex items-center gap-2">
          <span class="font-mono font-bold text-xs" :class="balanceMeta(item).text">
            {{ Number(item.current_balance || 0) === 0 ? '-' : formatCurrency(Math.abs(item.current_balance)) }}
          </span>
          <AppBadge :variant="balanceMeta(item).variant" size="xs" pill>
            {{ balanceMeta(item).label }}
          </AppBadge>
        </div>
        <!-- مشتريات الموظف التي ستُخصم من راتبه، والباقي له بعد إضافة الراتب وخصمها -->
        <div v-if="Number(item.pending_purchases) > 0" class="text-[11px] font-bold mt-1 leading-relaxed">
          <span class="text-warning">اشترى من المحل: {{ formatCurrency(item.pending_purchases) }}</span>
          <span class="text-text-muted">
            • {{ Number(item.expected_balance) >= 0 ? 'الباقي له' : 'الباقي عليه'
            }}{{ Number(item.salary_due) > 0 ? ' مع الراتب:' : ':' }}
            <span class="font-mono" :class="Number(item.expected_balance) >= 0 ? 'text-success' : 'text-danger'">
              {{ formatCurrency(Math.abs(Number(item.expected_balance))) }}
            </span>
          </span>
        </div>
      </template>

      <template #cell-status="{ item }">
        <AppBadge :variant="item.is_active ? 'success' : 'neutral'" size="xs" pill dot>
          {{ item.is_active ? 'نشط' : 'غير نشط' }}
        </AppBadge>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            v-if="item.is_active && authStore.can('payment_voucher.create')"
            @click="$emit('pay', item)"
            class="px-2.5 py-1 text-xs font-bold text-success hover:bg-success/10 border border-success/30 rounded-lg transition-colors cursor-pointer"
            title="صرف راتب أو سلفة"
          >
            صرف
          </button>

          <button
            @click="$emit('view-details', item)"
            class="p-1.5 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="كشف الحساب"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('employee.update')"
            @click="$emit('edit', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="تعديل بيانات الموظف"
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
            v-if="authStore.can('employee.delete')"
            @click="$emit('delete', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            title="حذف الموظف"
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

    <AppPagination :meta="pagination" @page-change="$emit('page-change', $event)" />
  </AppCard>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

defineProps({
  employees: { type: Array, required: true },
  pagination: { type: Object, default: () => ({}) },
  loading: { type: Boolean, default: false },
})

defineEmits(['page-change', 'view-details', 'pay', 'edit', 'delete'])

const authStore = useAuthStore()

const tableHeaders = [
  { key: 'info', label: 'الموظف', class: 'min-w-[200px]' },
  { key: 'branch', label: 'الفرع' },
  { key: 'basic_salary', label: 'الراتب' },
  { key: 'balance', label: 'الرصيد', class: 'min-w-[220px]' },
  { key: 'status', label: 'الحالة' },
  { key: 'actions', label: 'إجراءات', class: 'text-left min-w-[180px]' },
]

const balanceMeta = (item) => {
  const balance = Number(item.current_balance || 0)
  if (balance > 0) return { label: 'له', variant: 'success', text: 'text-success' }
  if (balance < 0) return { label: 'عليه', variant: 'danger', text: 'text-danger' }
  return { label: 'مسدد', variant: 'neutral', text: 'text-text-muted' }
}
</script>
