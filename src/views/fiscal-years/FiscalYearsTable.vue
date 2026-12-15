<!--src/views/fiscal-years/FiscalYearsTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="fiscalYears"
      :is-loading="loading"
      :row-clickable="authStore.can('fiscal_year.update')"
      @row-click="$emit('row-clicked', $event)"
    >
      <template #cell-id="{ item }">
        <AppBadge variant="neutral" size="sm"> #{{ item.id }} </AppBadge>
      </template>

      <template #cell-year_info="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right" dir="rtl">
          <span class="font-bold text-text-primary text-sm leading-tight">
            {{ item.name }}
          </span>
          <span v-if="item.notes" class="text-xs text-text-muted max-w-[260px] truncate">
            {{ item.notes }}
          </span>
        </div>
      </template>

      <template #cell-period="{ item }">
        <div class="flex items-center gap-2 text-xs font-mono text-text-secondary">
          <span class="bg-surface-ground px-2 py-0.5 rounded border border-surface-border">
            {{ item.start_date }}
          </span>
          <span class="text-text-muted">←</span>
          <span class="bg-surface-ground px-2 py-0.5 rounded border border-surface-border">
            {{ item.end_date }}
          </span>
        </div>
      </template>

      <template #cell-status="{ item }">
        <div class="flex flex-col items-start gap-1">
          <AppBadge :variant="item.status === 'open' ? 'success' : 'warning'" size="xs" pill dot>
            {{ item.status_label || (item.status === 'open' ? 'مفتوحة' : 'مغلقة') }}
          </AppBadge>
          <span
            v-if="item.status === 'closed' && item.closed_at"
            class="text-[10px] text-text-muted font-mono"
          >
            {{ item.closed_at }}
          </span>
          <span
            v-if="item.status === 'closed' && item.closing_entry_number"
            class="text-[10px] text-primary font-mono font-bold"
          >
            قيد الإقفال: {{ item.closing_entry_number }}
          </span>
        </div>
      </template>

      <template #cell-entries_count="{ item }">
        <AppBadge variant="info" size="xs" pill>
          {{ item.entries_count ?? 0 }} قيد
        </AppBadge>
      </template>

      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse" @click.stop>
          <button
            v-if="authStore.can('fiscal_year.update') && item.status === 'open'"
            type="button"
            :disabled="actionLoadingId === item.id"
            @click="$emit('close-fiscal-year', item)"
            class="p-1.5 text-warning hover:bg-warning/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="إغلاق السنة المالية"
          >
            <LockClosedIcon class="w-5 h-5" />
          </button>

          <button
            v-if="authStore.can('fiscal_year.update') && item.status === 'closed'"
            type="button"
            :disabled="actionLoadingId === item.id"
            @click="$emit('reopen-fiscal-year', item)"
            class="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="إعادة فتح السنة المالية"
          >
            <LockOpenIcon class="w-5 h-5" />
          </button>

          <button
            v-if="authStore.can('fiscal_year.update')"
            type="button"
            :disabled="actionLoadingId === item.id"
            @click="$emit('edit-fiscal-year', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="تعديل السنة المالية"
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
            v-if="authStore.can('fiscal_year.delete')"
            type="button"
            :disabled="actionLoadingId === item.id"
            @click="$emit('delete-fiscal-year', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="حذف السنة المالية"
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
  </AppCard>
</template>

<script setup>
import { computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { LockClosedIcon, LockOpenIcon } from '@heroicons/vue/24/outline'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

defineProps({
  fiscalYears: { type: Array, required: true },
  loading: { type: Boolean, default: false },
  actionLoadingId: { type: [Number, String], default: null },
})

defineEmits([
  'edit-fiscal-year',
  'delete-fiscal-year',
  'close-fiscal-year',
  'reopen-fiscal-year',
  'row-clicked',
])

const authStore = useAuthStore()

const tableHeaders = computed(() => {
  const headers = [
    { key: 'id', label: '#' },
    { key: 'year_info', label: 'السنة المالية', class: 'min-w-[200px]' },
    { key: 'period', label: 'النطاق الزمني' },
    { key: 'status', label: 'الحالة' },
    { key: 'entries_count', label: 'القيود المرتبطة' },
  ]

  if (authStore.can('fiscal_year.update') || authStore.can('fiscal_year.delete')) {
    headers.push({ key: 'actions', label: 'إجراءات', class: 'text-left min-w-[140px]' })
  }

  return headers
})
</script>
