<!--src/views/journal-entries/JournalEntryTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="journalEntries"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <template #cell-id="{ item }">
        <AppBadge variant="neutral" size="sm"> #{{ item.id }} </AppBadge>
      </template>

      <template #cell-entry_info="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right" dir="rtl">
          <div class="flex items-center gap-2">
            <AppBadge :variant="getTypeBadgeVariant(item.type)" size="xs" pill>
              {{ getTypeLabel(item.type) }}
            </AppBadge>
            <span class="text-xs text-text-primary font-mono font-black">
              {{ item.entry_number }}
            </span>
          </div>
          <span class="text-[11px] text-text-muted font-mono">{{ item.entry_date }}</span>
        </div>
      </template>

      <template #cell-fiscal_year="{ item }">
        <AppBadge v-if="item.fiscal_year_name" variant="primary" size="xs" pill>
          {{ item.fiscal_year_name }}
        </AppBadge>
        <AppBadge v-else variant="neutral" size="xs" pill> غير محددة </AppBadge>
      </template>

      <template #cell-totals="{ item }">
        <div class="flex flex-col gap-0.5 text-xs font-mono">
          <span class="font-bold text-success">
            مدين: {{ formatCurrency(item.total_debit ?? 0) }}
          </span>
          <span class="font-bold text-danger">
            دائن: {{ formatCurrency(item.total_credit ?? 0) }}
          </span>
        </div>
      </template>

      <template #cell-notes="{ item }">
        <span
          v-if="item.notes"
          class="text-xs text-text-secondary max-w-[300px] truncate block text-right"
          dir="rtl"
        >
          {{ item.notes }}
        </span>
        <span
          v-else
          class="text-xs text-text-muted/60 font-medium italic text-right block"
          dir="rtl"
        >
          لا يوجد بيان عام...
        </span>
      </template>

      <template #cell-user="{ item }">
        <div class="flex flex-col justify-center text-right" dir="rtl">
          <span class="font-bold text-xs text-text-primary">
            {{ item.user_name || item.user?.name || 'النظام التلقائي' }}
          </span>
          <span class="text-[10px] text-text-muted">المسؤول عن المستند</span>
        </div>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <template v-if="item.type === 'closing'">
            <AppBadge
              variant="neutral"
              size="xs"
              pill
              title="قيد إقفال تلقائي — يُلغى فقط بإعادة فتح السنة المالية"
            >
              مقفل آلياً
            </AppBadge>
          </template>
          <template v-else>
            <button
              @click="$emit('edit-journal-entry', item)"
              class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
              title="تعديل السند المالي"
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
              @click="$emit('delete-journal-entry', item)"
              class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
              title="إلغاء وحذف السند المالي"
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
          </template>
        </div>
      </template>
    </AppTable>

    <AppPagination :meta="pagination" @page-change="$emit('page-change', $event)" />
  </AppCard>
</template>

<script setup>
import { computed } from 'vue'
import { formatCurrency } from '@/utils/formatters'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

defineProps({
  journalEntries: { type: Array, required: true },
  pagination: { type: Object, required: true },
  loading: { type: Boolean, default: false },
})

defineEmits(['page-change', 'edit-journal-entry', 'delete-journal-entry', 'row-clicked'])

const getTypeLabel = (type) => {
  const map = {
    journal: 'قيد يومية',
    adjustment: 'قيد تسوية',
    receipt: 'سند قبض',
    payment: 'سند صرف',
    opening_balance: 'رصيد افتتاحي',
    closing: 'قيد إقفال سنوي',
  }
  return map[type] || type || 'قيد يومية'
}

const getTypeBadgeVariant = (type) => {
  const map = {
    journal: 'info',
    adjustment: 'primary',
    receipt: 'success',
    payment: 'warning',
    opening_balance: 'neutral',
    closing: 'danger',
  }
  return map[type] || 'neutral'
}

const tableHeaders = computed(() => [
  { key: 'id', label: 'المعرف الرقمي' },
  { key: 'entry_info', label: 'تفاصيل وطبيعة السند المالي' },
  { key: 'fiscal_year', label: 'السنة المالية' },
  { key: 'totals', label: 'مجاميع القيد' },
  { key: 'notes', label: 'البيان التوضيحي العام' },
  { key: 'user', label: 'المدقق المالي' },
  { key: 'actions', label: 'إجراءات تخصصية', class: 'text-left min-w-[90px]' },
])
</script>
