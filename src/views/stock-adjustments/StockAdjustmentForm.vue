<!--src/views/stock-adjustments/StockAdjustmentForm.vue-->
<script setup>
import { useStockAdjustmentFormLogic } from '@/composables/useStockAdjustmentFormLogic'

import AppButton from '@/components/ui/AppButton.vue'

import StockAdjustmentHeader from './components/StockAdjustmentHeader.vue'
import StockAdjustmentFooter from './components/StockAdjustmentFooter.vue'
import StockAdjustmentItemsTable from './components/StockAdjustmentItemsTable.vue'

const {
  isEdit,
  isBatchesEnabled,
  expiryWarningDays,
  form,
  items,
  visibleTableSchema,
  totalShortageValue,
  totalSurplusValue,
  getValidationError,
  normalizeBatchNumber,
  parseSmartExpiryInput,
  getExpiryStatus,
  resolveItemUsesBatchTracking,
  getRowUsesBatchTracking,
  getRowUnitFactor,
  getSelectedBatchForRow,
  getBatchPreAdjustmentBaseQty,
  buildMergedBatchesForItem,
  computeRowBookQty,
  recalculateRowQuantities,
  pickNextUnusedBatchForItem,
  isRowBatchDuplicate,
  isRowBatchMissing,
  isRowPhysicalInvalid,
  handleBatchSelectChange,
  tryAutoLinkExistingBatch,
  stepPhysicalQuantity,
  applyRowDifference,
  matchBookQuantityRow,
  zeroOutBatchRow,
  duplicateRowForNewBatch,
  handleSubmit,
  handleCancel,
  removeRow,
  triggerAddNewEmptyLine,
  handleGlobalItemSelect,
  syncUnitCostAndFields,
  stockAdjustmentStore,
} = useStockAdjustmentFormLogic()
</script>

<template>
  <div class="space-y-3 text-right font-sans pb-24 transition-all duration-200" dir="rtl">
    <!-- شريط العنوان الرئيسي -->
    <div class="flex justify-between items-center py-1 border-b border-surface-border/60">
      <div class="flex items-center gap-2.5 flex-wrap">
        <h1 class="text-sm font-black text-text-primary flex items-center gap-2">
          <span class="inline-block w-1.5 h-3 bg-primary rounded-full"></span>
          {{ isEdit ? 'تعديل مستند التسوية الجردية' : 'مستند تسوية جردية جديد' }}
        </h1>
        <span
          v-if="isEdit && stockAdjustmentStore.currentStockAdjustment?.reference_number"
          class="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-primary/10 text-primary border border-primary/25"
        >
          {{ stockAdjustmentStore.currentStockAdjustment.reference_number }}
        </span>
        <span
          v-if="isBatchesEnabled"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          جرد التشغيلات (Batches)
        </span>
      </div>
    </div>

    <!-- تنبيه الخطأ العام الصادر من الخادم -->
    <div
      v-if="stockAdjustmentStore.error"
      class="p-2.5 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold shadow-2xs"
    >
      {{ stockAdjustmentStore.error }}
    </div>

    <!-- 1. ترويسة التسوية الجردية (المستودع، تاريخ الجرد) -->
    <StockAdjustmentHeader
      v-model="form"
      :validation-errors="stockAdjustmentStore.validationErrors"
      :is-edit="isEdit"
    />

    <!-- 2. منصة جدول إدخال وبحث بنود التسوية الجردية (بدون تغليف مزدوج) -->
    <StockAdjustmentItemsTable
      :items="items"
      :form="form"
      :visible-table-schema="visibleTableSchema"
      :get-validation-error="getValidationError"
      :is-batches-enabled="isBatchesEnabled"
      :expiry-warning-days="expiryWarningDays"
      :normalize-batch-number="normalizeBatchNumber"
      :parse-smart-expiry-input="parseSmartExpiryInput"
      :get-expiry-status="getExpiryStatus"
      :resolve-item-uses-batch-tracking="resolveItemUsesBatchTracking"
      :get-row-uses-batch-tracking="getRowUsesBatchTracking"
      :get-row-unit-factor="getRowUnitFactor"
      :get-selected-batch-for-row="getSelectedBatchForRow"
      :get-batch-pre-adjustment-base-qty="getBatchPreAdjustmentBaseQty"
      :build-merged-batches-for-item="buildMergedBatchesForItem"
      :compute-row-book-qty="computeRowBookQty"
      :recalculate-row-quantities="recalculateRowQuantities"
      :pick-next-unused-batch-for-item="pickNextUnusedBatchForItem"
      :is-row-batch-duplicate="isRowBatchDuplicate"
      :is-row-batch-missing="isRowBatchMissing"
      :is-row-physical-invalid="isRowPhysicalInvalid"
      :handle-batch-select-change="handleBatchSelectChange"
      :try-auto-link-existing-batch="tryAutoLinkExistingBatch"
      :step-physical-quantity="stepPhysicalQuantity"
      :apply-row-difference="applyRowDifference"
      :match-book-quantity-row="matchBookQuantityRow"
      :zero-out-batch-row="zeroOutBatchRow"
      :duplicate-row-for-new-batch="duplicateRowForNewBatch"
      :remove-row="removeRow"
      :trigger-add-new-empty-line="triggerAddNewEmptyLine"
      :handle-global-item-select="handleGlobalItemSelect"
      :sync-unit-cost-and-fields="syncUnitCostAndFields"
    />

    <!-- 3. تذييل التسوية الجردية (إجمالي العجز، إجمالي الفائض، والملاحظات) -->
    <StockAdjustmentFooter
      v-model:notes="form.notes"
      :total-items="items.filter((r) => r.item_id).length"
      :total-shortage="totalShortageValue"
      :total-surplus="totalSurplusValue"
      :validation-errors="stockAdjustmentStore.validationErrors"
    />

    <!-- 4. شريط التحكم السفلي الثابت -->
    <div
      class="fixed bottom-0 right-0 left-0 bg-surface-card border-t border-surface-border p-2.5 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] z-40 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-6"
    >
      <div class="text-xs text-text-secondary font-medium">
        تنبيه: حركات التسوية الجردية قيود تسوية فوارق تقييم مخزنية آلية وتؤثر مباشرة على حساب
        أرباح/خسائر الجرد.
      </div>
      <div class="flex items-center gap-2 sm:gap-2.5">
        <AppButton type="button" variant="secondary" size="sm" @click="handleCancel">
          إلغاء وتراجع
        </AppButton>
        <AppButton
          type="button"
          size="sm"
          :disabled="stockAdjustmentStore.loading"
          @click="handleSubmit"
        >
          <span v-if="stockAdjustmentStore.loading">جاري ترحيل ومعالجة الفروقات الجردية...</span>
          <span v-else>{{
            isEdit ? 'تحديث ومزامنة مستند التسوية' : 'ترحيل وإقفال الجرد النهائي'
          }}</span>
        </AppButton>
      </div>
    </div>
  </div>
</template>
