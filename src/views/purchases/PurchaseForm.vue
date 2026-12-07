<!--src/views/purchases/PurchaseForm.vue-->
<script setup>
import { usePurchaseFormLogic } from '@/composables/usePurchaseFormLogic'

import AppButton from '@/components/ui/AppButton.vue'

import PurchaseHeader from './components/PurchaseHeader.vue'
import PurchaseFooter from './components/PurchaseFooter.vue'
import PurchaseItemsTable from './components/PurchaseItemsTable.vue'

const {
  isEdit,
  submittingMode,
  loadingParentItems,
  isBatchesEnabled,
  expiryWarningDays,
  isDraftInvoice,
  isConfirmedInvoice,
  isReadOnly,
  canDraft,
  canConfirmDirect,
  canConfirmDraft,
  canUpdateConfirmed,
  canViewPrint,
  form,
  items,
  visibleTableSchema,
  globalProfitMargin,
  applyGlobalProfitMargin,
  headerSubtotal,
  headerGrandTotal,
  getValidationError,
  normalizeBatchNumber,
  parseSmartExpiryInput,
  getExpiryStatus,
  getRowUsesBatchTracking,
  getSelectedBatchForRow,
  getRowBatchAvailableStock,
  isRowQuantityInvalid,
  isRowMarginInvalid,
  isRowBatchNumberInvalid,
  isRowExpiryInvalid,
  isRowBatchDuplicate,
  isRowReturnQtyExceedingBatch,
  handleBatchSelectionChange,
  duplicateRowForNewBatch,
  loadItemsFromParentPurchase,
  handleSaveDraft,
  handleConfirmAndSave,
  handlePrint,
  handleCancel,
  formatNumber,
  unformatNumber,
  handleForeignUnitCostInput,
  handleUnitCostInput,
  handleSellingPriceInput,
  removeRow,
  triggerAddNewEmptyLine,
  handleGlobalItemSelect,
  syncUnitCostPrice,
  purchaseStore,
} = usePurchaseFormLogic()
</script>

<template>
  <div class="space-y-3 text-right font-sans pb-24 transition-all duration-200" dir="rtl">
    <!-- شريط العنوان الرئيسي مع حالة الفاتورة وزر الطباعة السريع -->
    <div
      class="flex flex-wrap justify-between items-center gap-2 py-1 border-b border-surface-border/60"
    >
      <div class="flex items-center gap-2.5 flex-wrap">
        <h1 class="text-sm font-black text-text-primary flex items-center gap-2">
          <span class="inline-block w-1.5 h-3 bg-primary rounded-full"></span>
          {{ isEdit ? 'مستند المشتريات' : 'فاتورة مشتريات جديدة' }}
        </h1>

        <span
          v-if="isEdit && purchaseStore.currentPurchase?.invoice_number"
          class="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-primary/10 text-primary border border-primary/25"
        >
          {{ purchaseStore.currentPurchase.invoice_number }}
        </span>

        <span
          v-if="isEdit"
          class="px-2.5 py-0.5 text-[11px] font-black rounded-md border"
          :class="
            isDraftInvoice
              ? 'bg-warning/15 text-warning border-warning/35'
              : 'bg-success/15 text-success border-success/35'
          "
        >
          {{ isDraftInvoice ? 'مسودة - غير مرحلة' : 'مؤكدة ومرحّلة' }}
        </span>

        <span
          v-if="isBatchesEnabled"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          تتبع التشغيلات (Batches)
        </span>
      </div>

      <div v-if="isEdit && canViewPrint" class="flex items-center gap-2">
        <button
          type="button"
          @click="handlePrint"
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-surface-card hover:bg-primary hover:text-white text-text-primary border border-surface-border hover:border-primary transition-all cursor-pointer shadow-2xs"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
            />
          </svg>
          <span>طباعة الفاتورة</span>
        </button>
      </div>
    </div>

    <!-- تنبيه وضع القراءة فقط -->
    <div
      v-if="isReadOnly"
      class="p-2.5 bg-warning/10 border border-warning/30 text-warning rounded-lg text-xs font-bold shadow-2xs"
    >
      أنت تستعرض هذا المستند بوضع القراءة فقط وفق صلاحيات حسابك الحالية.
    </div>

    <!-- تنبيه الخطأ العام الصادر من الخادم -->
    <div
      v-if="purchaseStore.error"
      class="p-2.5 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold shadow-2xs"
    >
      {{ purchaseStore.error }}
    </div>

    <!-- 1. ترويسة فاتورة المشتريات (المستودع، المورد، التاريخ المثبت، العملة، وخيار تحديث الأسعار) -->
    <PurchaseHeader
      v-model="form"
      :validation-errors="purchaseStore.validationErrors"
      :is-read-only="isReadOnly"
      :loading-parent-items="loadingParentItems"
      @load-parent-items="loadItemsFromParentPurchase"
    />

    <!-- 2. منصة جدول إدخال وبحث بنود المشتريات -->
    <PurchaseItemsTable
      :items="items"
      :form="form"
      :visible-table-schema="visibleTableSchema"
      v-model:global-profit-margin="globalProfitMargin"
      :apply-global-profit-margin="applyGlobalProfitMargin"
      :get-validation-error="getValidationError"
      :is-batches-enabled="isBatchesEnabled"
      :expiry-warning-days="expiryWarningDays"
      :normalize-batch-number="normalizeBatchNumber"
      :parse-smart-expiry-input="parseSmartExpiryInput"
      :get-expiry-status="getExpiryStatus"
      :get-row-uses-batch-tracking="getRowUsesBatchTracking"
      :get-selected-batch-for-row="getSelectedBatchForRow"
      :get-row-batch-available-stock="getRowBatchAvailableStock"
      :is-row-quantity-invalid="isRowQuantityInvalid"
      :is-row-margin-invalid="isRowMarginInvalid"
      :is-row-batch-number-invalid="isRowBatchNumberInvalid"
      :is-row-expiry-invalid="isRowExpiryInvalid"
      :is-row-batch-duplicate="isRowBatchDuplicate"
      :is-row-return-qty-exceeding-batch="isRowReturnQtyExceedingBatch"
      :handle-batch-selection-change="handleBatchSelectionChange"
      :duplicate-row-for-new-batch="duplicateRowForNewBatch"
      :is-read-only="isReadOnly"
      :format-number="formatNumber"
      :unformat-number="unformatNumber"
      :handle-foreign-unit-cost-input="handleForeignUnitCostInput"
      :handle-unit-cost-input="handleUnitCostInput"
      :handle-selling-price-input="handleSellingPriceInput"
      :remove-row="removeRow"
      :trigger-add-new-empty-line="triggerAddNewEmptyLine"
      :handle-global-item-select="handleGlobalItemSelect"
      :sync-unit-cost-price="syncUnitCostPrice"
    />

    <!-- 3. تذييل الفاتورة (الخصم، الضريبة، المجاميع، والملاحظات) -->
    <div :class="{ 'pointer-events-none opacity-75': isReadOnly }">
      <PurchaseFooter
        v-model:notes="form.notes"
        v-model:discountAmount="form.discount_amount"
        v-model:taxAmount="form.tax_amount"
        :subtotal="headerSubtotal"
        :grand-total="headerGrandTotal"
        :validation-errors="purchaseStore.validationErrors"
      />
    </div>

    <!-- 4. شريط التحكم السفلي الثابت (الأزرار مرتبطة بدقة بالصلاحيات وحالة الفاتورة) -->
    <div
      class="fixed bottom-0 right-0 left-0 bg-surface-card border-t border-surface-border p-2.5 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] z-40 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-6"
    >
      <div class="text-xs text-text-secondary font-medium">
        <span v-if="isDraftInvoice">
          هذه الفاتورة في وضع المسودة ولم يتم التأثير بعد على المخزون أو القيود المحاسبية.
        </span>
        <span v-else-if="isConfirmedInvoice">
          مستند مشتريات مؤكد ومرحّل؛ أي تعديل سينعكس فوراً على الأرصدة والقيود المالية.
        </span>
        <span v-else>
          مستند المشتريات والمدخلات المالية الحالية تخضع للمراقبة الجردية والتدقيق اللحظي للأرصدة
          وتكلفة الاستبدال.
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <AppButton type="button" variant="secondary" size="sm" @click="handleCancel">
          إلغاء وتراجع
        </AppButton>

        <AppButton
          v-if="isEdit && canViewPrint"
          type="button"
          variant="secondary"
          size="sm"
          @click="handlePrint"
        >
          طباعة
        </AppButton>

        <!-- أزرار فاتورة جديدة -->
        <template v-if="!isEdit && !isReadOnly">
          <AppButton
            v-if="canDraft"
            type="button"
            variant="secondary"
            size="sm"
            :disabled="purchaseStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="purchaseStore.loading && submittingMode === 'draft'">
              جاري حفظ المسودة...
            </span>
            <span v-else>حفظ كمسودة</span>
          </AppButton>

          <AppButton
            v-if="canConfirmDirect"
            type="button"
            size="sm"
            :disabled="purchaseStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="purchaseStore.loading && submittingMode === 'confirmed'">
              جاري الترحيل والحفظ...
            </span>
            <span v-else>ترحيل وحفظ الفاتورة النهائية</span>
          </AppButton>
        </template>

        <!-- أزرار فاتورة في وضع المسودة -->
        <template v-else-if="isDraftInvoice && !isReadOnly">
          <AppButton
            v-if="canDraft || canConfirmDraft || canUpdateConfirmed"
            type="button"
            variant="secondary"
            size="sm"
            :disabled="purchaseStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="purchaseStore.loading && submittingMode === 'draft'">
              جاري تحديث المسودة...
            </span>
            <span v-else>حفظ تعديلات المسودة</span>
          </AppButton>

          <AppButton
            v-if="canConfirmDraft"
            type="button"
            size="sm"
            :disabled="purchaseStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="purchaseStore.loading && submittingMode === 'confirmed'">
              جاري الاعتماد والترحيل...
            </span>
            <span v-else>اعتماد وترحيل الفاتورة</span>
          </AppButton>
        </template>

        <!-- زر تعديل فاتورة مؤكدة (للمدير صاحب صلاحية purchase.update) -->
        <template v-else-if="isConfirmedInvoice && canUpdateConfirmed && !isReadOnly">
          <AppButton
            type="button"
            size="sm"
            :disabled="purchaseStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="purchaseStore.loading">جاري تحديث المستند...</span>
            <span v-else>تحديث ومزامنة الفاتورة</span>
          </AppButton>
        </template>
      </div>
    </div>
  </div>
</template>
