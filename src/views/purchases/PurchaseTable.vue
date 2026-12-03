<!--src/views/purchases/PurchaseTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="purchases"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <!-- 1. بيانات الفاتورة والسند (الرقم + الحالة + النوع + السداد + التاريخ والملاحظات) -->
      <template #cell-invoice_info="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right" dir="rtl">
          <div class="flex items-center gap-1.5 flex-wrap">
            <AppBadge variant="primary" size="xs">
              {{ item.invoice_number || `#${item.id}` }}
            </AppBadge>

            <AppBadge :variant="isDraft(item) ? 'warning' : 'success'" size="xs">
              {{ isDraft(item) ? 'مسودة' : 'مؤكدة' }}
            </AppBadge>

            <AppBadge :variant="item.invoice_type === 'purchase' ? 'success' : 'danger'" size="xs">
              {{ item.invoice_type === 'purchase' ? 'فاتورة شراء' : 'مرتجع مشتريات' }}
            </AppBadge>

            <AppBadge :variant="getPaymentBadgeVariant(item.payment_type)" size="xs" pill>
              {{ getPaymentLabel(item) }}
            </AppBadge>
          </div>

          <div class="flex items-center gap-2 text-xs text-text-muted flex-wrap">
            <span class="font-mono">{{ formatDateOnly(item.invoice_date) }}</span>
            <span v-if="item.user_name" class="text-[11px]"> • {{ item.user_name }} </span>
            <span v-if="item.notes" class="truncate max-w-[180px] text-[11px]" :title="item.notes">
              • {{ item.notes }}
            </span>
          </div>
        </div>
      </template>

      <!-- 2. المورد والمستودع -->
      <template #cell-entities="{ item }">
        <div class="flex flex-col justify-center py-1 text-right" dir="rtl">
          <span class="font-bold text-sm text-text-primary">
            {{ item.supplier_name || item.supplier?.name || '-' }}
          </span>
          <span class="text-xs text-text-muted mt-0.5">
            {{ item.store_name || item.store?.name || '-' }}
          </span>
        </div>
      </template>

      <!-- 3. المبالغ المالية والخصومات -->
      <template #cell-financials="{ item }">
        <div class="flex flex-col justify-center min-w-[110px] py-1 text-right" dir="rtl">
          <span class="font-mono font-bold text-sm text-text-primary">
            {{ formatCurrency(item.grand_total || 0) }}
          </span>
          <span v-if="item.discount_amount" class="text-[10px] font-mono text-danger mt-0.5">
            خصم: {{ formatCurrency(item.discount_amount) }}
          </span>
        </div>
      </template>

      <!-- 4. الإجراءات المرتبطة بالصلاحيات وحالة الفاتورة -->
      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end gap-1" @click.stop>
          <!-- زر اعتماد وترحيل المسودة (يظهر فقط للمسودة ولمن يملك purchase.confirm) -->
          <button
            v-if="canConfirmRow(item)"
            type="button"
            @click="$emit('confirm-purchase', item)"
            class="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors cursor-pointer"
            title="اعتماد وترحيل الفاتورة نهائياً"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>

          <!-- زر طباعة الفاتورة -->
          <button
            v-if="canPrintRow"
            type="button"
            @click="$emit('print-purchase', item)"
            class="p-1.5 text-info hover:bg-info/10 rounded-lg transition-colors cursor-pointer"
            title="طباعة فاتورة المشتريات"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
          </button>

          <!-- زر التعديل أو الاستعراض حسب الصلاحية وحالة الفاتورة -->
          <button
            v-if="canEditRow(item)"
            type="button"
            @click="$emit('edit-purchase', item)"
            class="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
            :title="isDraft(item) ? 'تعديل المسودة' : 'تعديل الفاتورة بالكامل'"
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
            v-else-if="canPrintRow"
            type="button"
            @click="$emit('edit-purchase', item)"
            class="p-1.5 text-text-secondary hover:bg-surface-ground rounded-lg transition-colors cursor-pointer"
            title="استعراض تفاصيل الفاتورة"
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

          <!-- زر الحذف (مقيد بصلاحية purchase.delete) -->
          <button
            v-if="canDeleteRow"
            type="button"
            @click="$emit('delete-purchase', item)"
            class="p-1.5 text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer"
            :title="isDraft(item) ? 'حذف المسودة' : 'حذف وإلغاء المستند ماليًا ومخزنيًا'"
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
import AppBadge from '@/components/ui/AppBadge.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { formatCurrency } from '@/utils/formatters'

defineProps({
  purchases: { type: Array, required: true },
  pagination: { type: Object, required: true },
  loading: { type: Boolean, default: false },
})

defineEmits([
  'page-change',
  'edit-purchase',
  'delete-purchase',
  'confirm-purchase',
  'print-purchase',
  'row-clicked',
])

const authStore = useAuthStore()

const isDraft = (item) => item?.status === 'draft'

const canPrintRow = computed(() => authStore.can('purchase.view'))
const canDeleteRow = computed(() => !authStore.isReadOnly && authStore.can('purchase.delete'))

const canConfirmRow = (item) => {
  return !authStore.isReadOnly && isDraft(item) && authStore.can('purchase.confirm')
}

const canEditRow = (item) => {
  if (authStore.isReadOnly) return false

  if (isDraft(item)) {
    return (
      authStore.can('purchase.draft') ||
      authStore.can('purchase.confirm') ||
      authStore.can('purchase.update')
    )
  }

  return authStore.can('purchase.update')
}

const getPaymentBadgeVariant = (paymentType) => {
  if (paymentType === 'cash') return 'info'
  if (paymentType === 'card') return 'primary'
  return 'warning'
}

const getPaymentLabel = (item) => {
  if (item?.payment_type_lbl) return item.payment_type_lbl
  if (item?.payment_type === 'cash') return 'نقدي'
  if (item?.payment_type === 'card') return 'شبكة / دفع إلكتروني'
  return 'آجل / ذمم'
}

const formatDateOnly = (dateStr) => {
  if (!dateStr) return '-'
  return String(dateStr).split(' ')[0].split('T')[0]
}

const tableHeaders = computed(() => [
  { key: 'invoice_info', label: 'بيانات الفاتورة والسند' },
  { key: 'entities', label: 'المورد / المستودع' },
  { key: 'financials', label: 'الإجمالي الصافي' },
  { key: 'actions', label: 'إجراءات', class: 'text-left min-w-[140px]' },
])
</script>
