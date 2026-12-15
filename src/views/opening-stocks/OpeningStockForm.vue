<!--src/views/opening-stocks/OpeningStockForm.vue-->
<script setup>
import { useOpeningStockFormLogic } from '@/composables/useOpeningStockFormLogic'

import AppButton from '@/components/ui/AppButton.vue'
import OpeningStockHeader from './components/OpeningStockHeader.vue'
import OpeningStockItemsTable from './components/OpeningStockItemsTable.vue'
import OpeningStockFooter from './components/OpeningStockFooter.vue'

const {
  isEdit,
  isBatchesEnabled,
  expiryWarningDays,
  form,
  items,
  totalItemsCount,
  totalQuantity,
  totalValue,
  getValidationError,
  normalizeBatchNumber,
  parseSmartExpiryInput,
  getExpiryStatus,
  resolveItemUsesBatchTracking,
  getRowUsesBatchTracking,
  computeRowSubtotal,
  recalculateRowSubtotal,
  isRowBatchDuplicate,
  isRowUnitDuplicate,
  duplicateRowForNewBatch,
  triggerAddNewEmptyLine,
  syncUnitCostAndFields,
  removeRow,
  handleSubmit,
  handleCancel,
  openingStockStore,
} = useOpeningStockFormLogic()
</script>

<template>
  <div class="space-y-3 text-right font-sans pb-24 transition-all duration-200" dir="rtl">
    <div class="flex justify-between items-center py-1 border-b border-surface-border/60">
      <div class="flex items-center gap-2.5 flex-wrap">
        <h1 class="text-sm font-black text-text-primary flex items-center gap-2">
          <span class="inline-block w-1.5 h-3 bg-primary rounded-full"></span>
          {{ isEdit ? 'تعديل مستند بضاعة أول المدة' : 'إضافة مستند بضاعة أول المدة' }}
        </h1>
        <span
          v-if="isEdit && openingStockStore.currentOpeningStock?.opening_number"
          class="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-primary/10 text-primary border border-primary/25"
        >
          {{ openingStockStore.currentOpeningStock.opening_number }}
        </span>
        <span
          v-if="isBatchesEnabled"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          تتبع التشغيلات (Batches) مفعّل
        </span>
      </div>
    </div>

    <div
      v-if="openingStockStore.error"
      class="p-2.5 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold shadow-2xs"
    >
      {{ openingStockStore.error }}
    </div>

    <OpeningStockHeader
      v-model="form"
      :validation-errors="openingStockStore.validationErrors"
      :is-edit="isEdit"
    />

    <OpeningStockItemsTable
      :items="items"
      :form="form"
      :get-validation-error="getValidationError"
      :is-batches-enabled="isBatchesEnabled"
      :expiry-warning-days="expiryWarningDays"
      :normalize-batch-number="normalizeBatchNumber"
      :parse-smart-expiry-input="parseSmartExpiryInput"
      :get-expiry-status="getExpiryStatus"
      :resolve-item-uses-batch-tracking="resolveItemUsesBatchTracking"
      :get-row-uses-batch-tracking="getRowUsesBatchTracking"
      :compute-row-subtotal="computeRowSubtotal"
      :recalculate-row-subtotal="recalculateRowSubtotal"
      :is-row-batch-duplicate="isRowBatchDuplicate"
      :is-row-unit-duplicate="isRowUnitDuplicate"
      :duplicate-row-for-new-batch="duplicateRowForNewBatch"
      :remove-row="removeRow"
      :trigger-add-new-empty-line="triggerAddNewEmptyLine"
      :sync-unit-cost-and-fields="syncUnitCostAndFields"
    />

    <OpeningStockFooter
      v-model:notes="form.notes"
      :total-items="totalItemsCount"
      :total-quantity="totalQuantity"
      :total-value="totalValue"
      :validation-errors="openingStockStore.validationErrors"
    />

    <div
      class="fixed bottom-0 right-0 left-0 bg-surface-card border-t border-surface-border p-2.5 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] z-40 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-6"
    >
      <div class="text-xs text-text-secondary font-medium">
        يتم إثبات قيمة بضاعة أول المدة في حساب المخزون (1104) مقابل رأس مال الأصول المخزنية
        (2202) دون التأثير على قائمة الدخل.
      </div>
      <div class="flex items-center gap-2 sm:gap-2.5">
        <AppButton type="button" variant="secondary" size="sm" @click="handleCancel">
          إلغاء وتراجع
        </AppButton>
        <AppButton
          type="button"
          size="sm"
          :disabled="openingStockStore.loading"
          @click="handleSubmit"
        >
          <span v-if="openingStockStore.loading">جاري الحفظ والترحيل...</span>
          <span v-else>{{ isEdit ? 'تحديث بضاعة أول المدة' : 'حفظ وترحيل بضاعة أول المدة' }}</span>
        </AppButton>
      </div>
    </div>
  </div>
</template>
