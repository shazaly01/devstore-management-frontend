<!--src/views/stock-transfers/StockTransferTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="transfers"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <template #cell-transfer_number="{ item }">
        <div class="flex flex-col gap-1 py-0.5 text-right" dir="rtl">
          <AppBadge variant="primary" size="sm">
            {{ item.transfer_number }}
          </AppBadge>
          <span class="text-[11px] text-text-muted font-mono">
            {{ item.transfer_date || '-' }}
          </span>
        </div>
      </template>

      <template #cell-route_info="{ item }">
        <div class="flex flex-col gap-1 py-0.5 text-right" dir="rtl">
          <div class="flex items-center gap-1.5 flex-wrap text-xs font-bold">
            <span
              v-if="isScopedUser && item.is_incoming && !item.is_outgoing"
              class="px-1.5 py-0.5 rounded text-[9px] font-black bg-success/15 text-success border border-success/30"
            >
              وارد
            </span>
            <span
              v-else-if="isScopedUser && item.is_outgoing && !item.is_incoming"
              class="px-1.5 py-0.5 rounded text-[9px] font-black bg-info/15 text-info border border-info/30"
            >
              صادر
            </span>
            <span class="text-danger">{{ item.from_store_name || '-' }}</span>
            <span class="text-text-muted">←</span>
            <span class="text-success">{{ item.to_store_name || '-' }}</span>
          </div>
          <div
            v-if="item.from_cost_center_name || item.to_cost_center_name"
            class="flex items-center gap-1 text-[10px] text-info font-medium flex-wrap"
          >
            <span>{{ item.from_cost_center_name || 'عام' }}</span>
            <span>←</span>
            <span>{{ item.to_cost_center_name || 'عام' }}</span>
          </div>
          <span v-if="item.notes" class="text-[11px] text-text-muted max-w-[260px] truncate">
            {{ item.notes }}
          </span>
        </div>
      </template>

      <template #cell-status_info="{ item }">
        <AppBadge :variant="item.status === 'draft' ? 'warning' : 'success'" size="xs" pill dot>
          {{ item.status === 'draft' ? 'مسودة' : 'مؤكد' }}
        </AppBadge>
      </template>

      <template #cell-cost_info="{ item }">
        <span class="font-mono font-bold text-xs text-text-primary">
          {{ item.items_count || 0 }} أصناف
        </span>
      </template>

      <template #cell-journal_info="{ item }">
        <div class="flex flex-col justify-center text-right" dir="rtl">
          <span
            v-if="item.journal_entry_id"
            class="font-mono font-bold text-xs text-success flex items-center gap-1"
          >
            <span class="w-1.5 h-1.5 bg-success rounded-full"></span>
            قيد: {{ item.journal_entry_no || item.journal_entry_id }}
          </span>
          <span v-else-if="item.status === 'draft'" class="text-[11px] text-text-muted font-bold">
            بانتظار الاعتماد
          </span>
          <span v-else class="text-[11px] text-text-muted font-medium">بدون قيد</span>
        </div>
      </template>

      <template #cell-operator_info="{ item }">
        <div class="flex flex-col text-right" dir="rtl">
          <span class="text-xs text-text-secondary font-medium">{{ item.user_name || '-' }}</span>
          <span v-if="item.confirmer_name" class="text-[10px] text-text-muted">
            اعتماد: {{ item.confirmer_name }}
          </span>
        </div>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            v-if="canConfirmRow(item)"
            @click="$emit('confirm-transfer', item)"
            class="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors cursor-pointer"
            title="تأكيد الاستلام والترحيل"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2.2"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </button>

          <button
            type="button"
            @click="$emit('print-transfer', item)"
            class="p-1.5 text-info hover:bg-info/10 rounded-lg transition-colors cursor-pointer"
            title="طباعة سند التحويل"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
          </button>

          <button
            @click="$emit('edit-transfer', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="عرض / تعديل سند التحويل"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>

          <button
            v-if="canDeleteRow(item)"
            @click="$emit('delete-transfer', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            title="حذف سند التحويل وعكس أثره"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
import AppBadge from '@/components/ui/AppBadge.vue'
import AppPagination from '@/components/ui/AppPagination.vue'

defineProps({
  transfers: { type: Array, required: true },
  pagination: { type: Object, required: true },
  loading: { type: Boolean, default: false },
})

defineEmits([
  'page-change',
  'edit-transfer',
  'print-transfer',
  'confirm-transfer',
  'delete-transfer',
  'row-clicked',
])

const authStore = useAuthStore()
const isScopedUser = computed(() => authStore.isStoreLocked || authStore.isBranchLocked)

const canConfirmRow = (item) => {
  if (typeof item.can_confirm === 'boolean') return item.can_confirm
  return item.status === 'draft' && authStore.can('stock_transfer.confirm')
}

const canDeleteRow = (item) => {
  if (typeof item.can_delete === 'boolean') return item.can_delete
  return authStore.can('stock_transfer.delete')
}

const tableHeaders = computed(() => [
  { key: 'transfer_number', label: 'رقم السند والتاريخ' },
  { key: 'route_info', label: 'مسار التحويل' },
  { key: 'status_info', label: 'الحالة' },
  { key: 'cost_info', label: 'عدد البنود' },
  { key: 'journal_info', label: 'القيد المحاسبي' },
  { key: 'operator_info', label: 'المستخدم' },
  { key: 'actions', label: 'إجراءات', class: 'text-left min-w-[110px]' },
])
</script>
