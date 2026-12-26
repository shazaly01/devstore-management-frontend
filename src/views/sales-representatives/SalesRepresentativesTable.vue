<!--src/views/sales-representatives/SalesRepresentativesTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="salesRepresentatives"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <template #cell-rep_info="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right" dir="rtl">
          <div class="flex items-center gap-2">
            <span
              class="px-2 py-0.5 rounded bg-primary/10 text-primary font-mono font-bold text-xs border border-primary/20"
            >
              {{ item.code }}
            </span>
            <span class="font-bold text-text-primary text-base leading-tight">
              {{ item.name }}
            </span>
          </div>

          <div v-if="item.phone" class="flex items-center gap-1 text-xs text-text-muted mt-0.5">
            <svg
              class="w-3.5 h-3.5 text-text-muted shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M3 5a2 2 0 012-2h3.28a1 1 0 01.94.725l.548 2.2a1 1 0 01-.321.988l-1.305.98a10.582 10.582 0 004.872 4.872l.98-1.305a1 1 0 01.988-.321l2.2.548a1 1 0 01.725.94V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
              />
            </svg>
            <span class="font-mono">{{ item.phone }}</span>
          </div>
        </div>
      </template>

      <template #cell-territory="{ item }">
        <div class="flex items-center">
          <AppBadge v-if="item.territory" variant="info" size="xs" pill>
            {{ item.territory }}
          </AppBadge>
          <span v-else class="text-xs text-text-muted font-medium">غير محدد</span>
        </div>
      </template>

      <template #cell-commission_rate="{ item }">
        <div class="flex flex-col gap-0.5 text-right font-mono text-xs" dir="rtl">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-sans text-text-muted">بيع:</span>
            <span class="font-bold text-info">
              {{ Number(item.sales_commission_rate || 0).toFixed(2) }}%
            </span>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-sans text-text-muted">تحصيل:</span>
            <span class="font-bold text-primary">
              {{ Number(item.commission_rate || 0).toFixed(2) }}%
            </span>
          </div>
        </div>
      </template>

      <template #cell-customers_count="{ item }">
        <span class="font-mono font-bold text-xs text-text-secondary">
          {{ item.customers_count ?? 0 }} عميل
        </span>
      </template>

      <template #cell-financials="{ item }">
        <div class="flex flex-col gap-1 text-sm min-w-[140px] text-right" dir="rtl">
          <div class="flex justify-between items-center gap-2">
            <span class="text-[11px] text-text-muted">الرصيد الحالي:</span>
            <span
              :class="[
                'font-bold font-mono text-xs',
                Number(item.current_balance || 0) >= 0 ? 'text-success' : 'text-danger',
              ]"
            >
              {{ formatCurrency(item.current_balance || 0) }}
            </span>
          </div>
          <span class="text-[10px] text-text-muted">
            {{
              Number(item.current_balance || 0) > 0
                ? 'مستحق للمندوب'
                : Number(item.current_balance || 0) < 0
                  ? 'مديونية على المندوب'
                  : 'متزن'
            }}
          </span>
        </div>
      </template>

      <template #cell-status="{ item }">
        <div class="flex items-center">
          <AppBadge :variant="item.is_active ? 'success' : 'neutral'" size="xs" pill dot>
            {{ item.is_active ? 'نشط' : 'غير نشط' }}
          </AppBadge>
        </div>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            @click="$emit('view-details', item)"
            class="p-1.5 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="ملف وحساب المندوب وتفاصيل السدادات"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
          </button>

          <button
            v-if="
              authStore.can(
                Number(item.current_balance || 0) < 0
                  ? 'receipt_voucher.create'
                  : 'payment_voucher.create',
              )
            "
            @click="$emit('settle-representative', item)"
            class="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors cursor-pointer"
            :title="
              Number(item.current_balance || 0) < 0
                ? 'استرداد سلفة من المندوب'
                : 'صرف مستحقات / سلفة للمندوب'
            "
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('report.sub_ledger')"
            @click="$emit('open-sub-ledger', item)"
            class="p-1.5 text-info hover:bg-info/10 rounded-lg transition-colors cursor-pointer"
            title="كشف الحساب المحاسبي التفصيلي"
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
            v-if="authStore.can('sales_representative.update')"
            @click="$emit('edit-representative', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="تعديل بيانات المندوب"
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
            v-if="authStore.can('sales_representative.delete')"
            @click="$emit('delete-representative', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            title="حذف المندوب"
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
import { computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import { formatCurrency } from '@/utils/formatters'

defineProps({
  salesRepresentatives: { type: Array, required: true },
  pagination: { type: Object, default: () => ({}) },
  loading: { type: Boolean, default: false },
})

defineEmits([
  'page-change',
  'view-details',
  'settle-representative',
  'open-sub-ledger',
  'edit-representative',
  'delete-representative',
  'row-clicked',
])

const authStore = useAuthStore()

const tableHeaders = computed(() => {
  const headers = [
    { key: 'id', label: '#' },
    { key: 'rep_info', label: 'بيانات المندوب', class: 'min-w-[220px]' },
    { key: 'territory', label: 'المنطقة / الخط' },
    { key: 'commission_rate', label: 'نسب العمولات' },
    { key: 'customers_count', label: 'العملاء المسندون' },
    { key: 'financials', label: 'الموقف المالي', class: 'min-w-[160px]' },
    { key: 'status', label: 'الحالة' },
    { key: 'actions', label: 'إجراءات', class: 'text-left min-w-[160px]' },
  ]
  return headers
})
</script>
