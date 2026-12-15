<!--src/views/opening-stocks/OpeningStockTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="openingStocks"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <template #cell-opening_number="{ item }">
        <AppBadge variant="primary" size="sm">
          {{ item.opening_number }}
        </AppBadge>
      </template>

      <template #cell-opening_info="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right" dir="rtl">
          <span class="text-xs text-text-primary font-mono font-bold">
            {{ item.opening_date ? String(item.opening_date).substring(0, 10) : '-' }}
          </span>
          <span v-if="item.notes" class="text-xs text-text-muted max-w-[260px] truncate">
            {{ item.notes }}
          </span>
        </div>
      </template>

      <template #cell-store_info="{ item }">
        <div class="flex items-center gap-2 py-1 text-right" dir="rtl">
          <span class="inline-block w-1.5 h-1.5 bg-primary rounded-full"></span>
          <span class="font-bold text-xs text-text-primary">
            {{ item.store_name || '-' }}
          </span>
        </div>
      </template>

      <template #cell-summary_info="{ item }">
        <div class="flex flex-col gap-0.5 text-right font-mono" dir="rtl">
          <span class="text-xs font-black text-success">
            {{ formatCurrency(item.total_value ?? 0) }}
          </span>
          <span class="text-[11px] text-text-muted">
            {{ item.items_count ?? item.items?.length ?? 0 }} صنف
          </span>
        </div>
      </template>

      <template #cell-operator_info="{ item }">
        <span class="text-xs text-text-secondary font-medium">
          {{ item.user_name || '-' }}
        </span>
      </template>

      <template #cell-journal_info="{ item }">
        <div class="flex flex-col justify-center text-right" dir="rtl">
          <span
            v-if="item.journal_entry_id"
            class="font-mono font-bold text-xs text-success flex items-center gap-1"
          >
            <span class="w-1.5 h-1.5 bg-success rounded-full"></span>
            قيد رقم: {{ item.journal_entry_no || item.journal_entry_id }}
          </span>
          <span v-else class="text-[11px] text-danger font-bold"> غير موجه محاسبياً </span>
        </div>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            v-if="authStore.can('opening_stock.update')"
            @click="$emit('edit-opening-stock', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            title="تعديل مستند بضاعة أول المدة"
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
            v-if="authStore.can('opening_stock.delete')"
            @click="$emit('delete-opening-stock', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            title="حذف المستند وعكس أثره المالي والمخزني"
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
import { formatCurrency } from '@/utils/formatters'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppPagination from '@/components/ui/AppPagination.vue'

defineProps({
  openingStocks: { type: Array, required: true },
  pagination: { type: Object, required: true },
  loading: { type: Boolean, default: false },
})

defineEmits(['page-change', 'edit-opening-stock', 'delete-opening-stock', 'row-clicked'])

const authStore = useAuthStore()

const tableHeaders = computed(() => {
  const headers = [
    { key: 'opening_number', label: 'رقم المستند' },
    { key: 'opening_info', label: 'التاريخ والبيان' },
    { key: 'store_info', label: 'المستودع' },
    { key: 'summary_info', label: 'القيمة والأصناف' },
    { key: 'operator_info', label: 'المدخل' },
    { key: 'journal_info', label: 'التوجيه المحاسبي' },
  ]

  if (authStore.can('opening_stock.update') || authStore.can('opening_stock.delete')) {
    headers.push({ key: 'actions', label: 'إجراءات', class: 'text-left min-w-[90px]' })
  }

  return headers
})
</script>
