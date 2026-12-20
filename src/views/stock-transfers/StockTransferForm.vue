<!--src/views/stock-transfers/StockTransferForm.vue-->
<script setup>
import { useStockTransferFormLogic } from '@/composables/useStockTransferFormLogic'
import AppButton from '@/components/ui/AppButton.vue'
import StockTransferHeader from './components/StockTransferHeader.vue'
import StockTransferItemsTable from './components/StockTransferItemsTable.vue'
import StockTransferFooter from './components/StockTransferFooter.vue'

const {
  isEdit,
  isDraftTransfer,
  isConfirmedTransfer,
  isReadOnly,
  isForeignSource,
  isReceiverReviewMode,
  isScopedUser,
  canDraft,
  canDirectConfirm,
  canConfirmDraft,
  canUpdateConfirmed,
  isBatchesEnabled,
  itemsLoading,
  submittingMode,
  form,
  items,
  catalogItems,
  fromStores,
  toStores,
  fromStoreCostCenterName,
  toStoreCostCenterName,
  canSwapStores,
  swapStores,
  totalItemsCount,
  totalBaseQuantity,
  totalTransferCost,
  hasAnyCost,
  stockTransferStore,
  getExpiryStatus,
  getRowUnitFactor,
  getBatchEffectiveBaseQty,
  getRowAvailableQty,
  recalculateRow,
  isRowQuantityInvalid,
  isRowExceedingStock,
  isRowDuplicate,
  ensureTrailingEmptyRow,
  triggerAddNewEmptyLine,
  removeRow,
  applyProductToRow,
  handleUnitChange,
  handleBatchChange,
  duplicateRowForAnotherBatch,
  getValidationError,
  handleSaveDraft,
  handleConfirmAndSave,
  handleConfirmIncomingDraft,
  handleCancel,
} = useStockTransferFormLogic()
</script>

<template>
  <div class="space-y-3 text-right font-sans pb-24 transition-all duration-200" dir="rtl">
    <!-- شريط العنوان الرئيسي -->
    <div
      class="flex flex-wrap justify-between items-center gap-2 py-1 border-b border-surface-border/60"
    >
      <div class="flex items-center gap-2.5 flex-wrap">
        <h1 class="text-sm font-black text-text-primary flex items-center gap-2">
          <span class="inline-block w-1.5 h-3 bg-primary rounded-full"></span>
          {{ isEdit ? 'سند تحويل مخزني' : 'تحويل جديد بين المخازن' }}
        </h1>

        <span
          v-if="isEdit && stockTransferStore.currentStockTransfer?.transfer_number"
          class="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-primary/10 text-primary border border-primary/25"
        >
          {{ stockTransferStore.currentStockTransfer.transfer_number }}
        </span>

        <span
          v-if="isEdit && stockTransferStore.currentStockTransfer?.status"
          class="px-2.5 py-0.5 text-[11px] font-black rounded-md border"
          :class="
            isDraftTransfer
              ? 'bg-warning/15 text-warning border-warning/35'
              : 'bg-success/15 text-success border-success/35'
          "
        >
          {{ isDraftTransfer ? 'مسودة - غير مرحّلة' : 'مؤكد ومرحّل' }}
        </span>

        <span
          v-if="isBatchesEnabled"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          دعم التشغيلات (FEFO)
        </span>
      </div>
    </div>

    <!-- تنبيه وضع المراجعة وتأكيد الاستلام أو القراءة فقط -->
    <div
      v-if="isReceiverReviewMode"
      class="p-2.5 bg-info/10 border border-info/35 text-info rounded-lg text-xs font-bold shadow-2xs"
    >
      شحنة واردة بانتظار تأكيد الاستلام — راجع الأصناف والكميات الفعلية ثم اضغط «تأكيد الاستلام
      والترحيل» لإضافتها إلى رصيد مخزنك.
    </div>

    <div
      v-else-if="isReadOnly"
      class="p-2.5 bg-warning/10 border border-warning/30 text-warning rounded-lg text-xs font-bold shadow-2xs"
    >
      <span v-if="isConfirmedTransfer && isScopedUser">
        هذا السند مؤكد ومستلم ولا يمكن تعديله أو حذفه؛ لتصحيح أي خطأ يرجى إنشاء تحويل عكسي أو سند
        تحويل جديد.
      </span>
      <span v-else-if="isForeignSource">
        هذا السند صادر من مخزن أو فرع آخر — يمكنك استعراض التفاصيل فقط دون تعديل.
      </span>
      <span v-else>
        أنت تستعرض هذا السند بوضع القراءة فقط وفق صلاحيات حسابك الحالية.
      </span>
    </div>

    <!-- تنبيه الخطأ العام من الخادم -->
    <div
      v-if="stockTransferStore.error"
      class="p-2.5 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold shadow-2xs"
    >
      {{ stockTransferStore.error }}
    </div>

    <!-- 1. ترويسة التحويل -->
    <StockTransferHeader
      v-model="form"
      :from-stores="fromStores"
      :to-stores="toStores"
      :from-cost-center-name="fromStoreCostCenterName"
      :to-cost-center-name="toStoreCostCenterName"
      :can-swap-stores="canSwapStores"
      :is-read-only="isReadOnly"
      :validation-errors="stockTransferStore.validationErrors"
      @swap="swapStores"
    />

    <!-- 2. جدول الأصناف المحوّلة -->
    <StockTransferItemsTable
      :items="items"
      :form="form"
      :catalog-items="catalogItems"
      :items-loading="itemsLoading"
      :is-batches-enabled="isBatchesEnabled"
      :is-read-only="isReadOnly"
      :has-any-cost="hasAnyCost"
      :get-expiry-status="getExpiryStatus"
      :get-row-unit-factor="getRowUnitFactor"
      :get-batch-effective-base-qty="getBatchEffectiveBaseQty"
      :get-row-available-qty="getRowAvailableQty"
      :recalculate-row="recalculateRow"
      :is-row-quantity-invalid="isRowQuantityInvalid"
      :is-row-exceeding-stock="isRowExceedingStock"
      :is-row-duplicate="isRowDuplicate"
      :get-validation-error="getValidationError"
      :apply-product-to-row="applyProductToRow"
      :handle-unit-change="handleUnitChange"
      :handle-batch-change="handleBatchChange"
      :duplicate-row-for-another-batch="duplicateRowForAnotherBatch"
      :ensure-trailing-empty-row="ensureTrailingEmptyRow"
      :trigger-add-new-empty-line="triggerAddNewEmptyLine"
      :remove-row="removeRow"
    />

    <!-- 3. ملخص وملاحظات التحويل -->
    <StockTransferFooter
      v-model:notes="form.notes"
      :total-items="totalItemsCount"
      :total-base-quantity="totalBaseQuantity"
      :total-cost="totalTransferCost"
      :has-any-cost="hasAnyCost"
      :is-read-only="isReadOnly"
      :validation-errors="stockTransferStore.validationErrors"
    />

    <!-- 4. شريط التحكم السفلي الثابت -->
    <div
      class="fixed bottom-0 right-0 left-0 bg-surface-card border-t border-surface-border p-2.5 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] z-40 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-6"
    >
      <div class="text-xs text-text-secondary font-medium">
        <span v-if="isDraftTransfer">
          السند في وضع المسودة ولم يتم تحريك المخزون أو توليد قيد محاسبي بعد.
        </span>
        <span v-else-if="isConfirmedTransfer">
          سند تحويل مؤكد ومرحّل؛ أي تعديل سينعكس مباشرة على رصيد المخزنين والقيد المحاسبي.
        </span>
        <span v-else>
          تُنقل البضاعة بالتكلفة فقط بين المخزنين مع استنتاج مراكز التكلفة تلقائياً (إن وُجدت).
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <AppButton type="button" variant="secondary" size="sm" @click="handleCancel">
          إلغاء وتراجع
        </AppButton>

        <!-- إنشاء سند جديد -->
        <template v-if="!isEdit && !isReadOnly">
          <AppButton
            v-if="canDraft"
            type="button"
            :variant="canDirectConfirm ? 'secondary' : 'primary'"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="stockTransferStore.loading && submittingMode === 'draft'">
              جاري حفظ وإرسال السند...
            </span>
            <span v-else>{{
              isScopedUser && !canDirectConfirm ? 'إرسال للمخزن المستلم (بانتظار الاستلام)' : 'حفظ كمسودة'
            }}</span>
          </AppButton>

          <AppButton
            v-if="canDirectConfirm"
            type="button"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="stockTransferStore.loading && submittingMode === 'confirm'">
              جاري الاعتماد والترحيل...
            </span>
            <span v-else>اعتماد وترحيل مباشر</span>
          </AppButton>
        </template>

        <!-- المستلم يؤكد استلام مسودة واردة إليه -->
        <template v-else-if="isReceiverReviewMode">
          <AppButton
            type="button"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleConfirmIncomingDraft"
          >
            <span v-if="stockTransferStore.loading && submittingMode === 'confirm'">
              جاري تأكيد الاستلام والترحيل...
            </span>
            <span v-else>تأكيد الاستلام والترحيل</span>
          </AppButton>
        </template>

        <!-- تعديل / اعتماد مسودة قائمة (المرسل أو المدير غير المقيّد) -->
        <template v-else-if="isDraftTransfer && !isReadOnly">
          <AppButton
            v-if="canDraft || canUpdateConfirmed"
            type="button"
            :variant="canConfirmDraft ? 'secondary' : 'primary'"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="stockTransferStore.loading && submittingMode === 'draft'">
              جاري تحديث المسودة...
            </span>
            <span v-else>حفظ التعديلات كمسودة</span>
          </AppButton>

          <AppButton
            v-if="canConfirmDraft"
            type="button"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="stockTransferStore.loading && submittingMode === 'confirm'">
              جاري الاعتماد والترحيل...
            </span>
            <span v-else>تأكيد الاستلام والترحيل</span>
          </AppButton>
        </template>

        <!-- تحديث سند مؤكد -->
        <template v-else-if="isConfirmedTransfer && canUpdateConfirmed">
          <AppButton
            type="button"
            size="sm"
            :disabled="stockTransferStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="stockTransferStore.loading">جاري تحديث السند...</span>
            <span v-else>تحديث ومزامنة التحويل</span>
          </AppButton>
        </template>
      </div>
    </div>
  </div>
</template>
