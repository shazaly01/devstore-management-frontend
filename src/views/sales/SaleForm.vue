<!--src/views/sales/SaleForm.vue-->
<script setup>
import { computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useSaleFormLogic } from '@/composables/useSaleFormLogic'

import AppButton from '@/components/ui/AppButton.vue'

import SaleHeader from './components/SaleHeader.vue'
import SaleFooter from './components/SaleFooter.vue'
import SaleItemsTable from './components/SaleItemsTable.vue'
import SalePreviewModal from './components/SalePreviewModal.vue'
import SaleQuickCatalog from './components/SaleQuickCatalog.vue'
import SaleThermalReceipt from './components/SaleThermalReceipt.vue'

const {
  isEdit,
  submittingMode,
  isDraftInvoice,
  isConfirmedInvoice,
  isWhatsAppSource,
  isRepAppSource,
  isReadOnly,
  canDraft,
  canConfirmDirect,
  canConfirmDraft,
  canUpdateConfirmed,
  showPosDraftButton,
  isReturnFromInvoice,
  isFormLoaded,
  isHydrating,
  isPos,
  isFullscreen,
  loadingParentItems,
  isBatchesEnabled,
  expiryWarningDays,
  blockExpiredSale,
  isInstallmentsEnabled,
  installmentDefaultIntervalDays,
  toggleFullscreen,
  exitPosTerminal,
  canApplyDiscount,
  refreshDailySummary,
  autoPreviewAfterSave,
  autoPrintReceipt,
  receiptWidth,
  thermalPrintSale,
  triggerThermalPrint,
  quickSaleMode,
  quickSalePinned,
  isQuickSaleActive,
  toggleQuickSaleMode,
  toggleQuickSalePinned,
  getQuickItemPrice,
  showPrintItemCodesOption,
  itemsWithoutPrintCode,
  quickItemQtyMap,
  addOrIncrementQuickItem,
  decrementQuickItem,
  isPreviewModalOpen,
  previewSaleData,
  lastSavedSale,
  openDraftPreview,
  openLastSavedPreview,
  form,
  items,
  installments,
  detailSchema,
  visibleTableSchema,
  headerSubtotal,
  headerGrandTotal,
  getValidationError,
  normalizeBatchNumber,
  parseSmartExpiryInput,
  getExpiryStatus,
  resolveItemUsesBatchTracking,
  getRowUsesBatchTracking,
  getRowUnitFactor,
  getRowBatchSimulation,
  getRowSelectableBatches,
  getRowEffectiveStock,
  isRowBatchShortage,
  isRowReturnBatchInvalid,
  isRowReturnQtyExceedingParentBatch,
  hydrateRowBatchesFromStore,
  handleBatchSelectionChange,
  duplicateRowForNewBatch,
  loadItemsFromParentSale,
  handleSubmit,
  handleSaveDraft,
  handleConfirmAndSave,
  handleCancel,
  formatNumber,
  unformatNumber,
  removeRow,
  triggerAddNewEmptyLine,
  handleGlobalItemSelect,
  saleStore,
  lookupStore,
  settingStore,
} = useSaleFormLogic()

const DEFAULT_REPORT_LOGO = '/ReportLogo.png'
const receiptLogoUrl = computed(() => settingStore.companyLogoUrl || DEFAULT_REPORT_LOGO)
const receiptCompanyName = computed(
  () => settingStore.companyName || import.meta.env.VITE_COMPANY_NAME || '',
)

const invoiceLinesCount = computed(() => items.value.filter((row) => Boolean(row.item_id)).length)

// اسم الموظف إذا كان العميل المختار مربوطاً بموظف (لتوضيح ما سيُخصم من راتبه)
const customerEmployeeName = computed(
  () =>
    lookupStore.customers?.find((c) => Number(c.id) === Number(form.value.customer_id))
      ?.employee_name || '',
)

// تركيز المؤشر التلقائي المباشر على حقل الباركود والبحث السطري
const focusBarcodeInput = () => {
  nextTick(() => {
    const modernInput = document.querySelector('input[placeholder*="امسح الباركود"]')
    if (modernInput) {
      modernInput.focus()
      if (typeof modernInput.select === 'function') {
        modernInput.select()
      }
    }
  })
}

onMounted(() => {
  window.addEventListener('pos:focus-barcode', focusBarcodeInput)
  if (isPos.value) {
    focusBarcodeInput()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('pos:focus-barcode', focusBarcodeInput)
})
</script>

<template>
  <div
    :class="[
      'space-y-3 text-right font-sans pb-24 transition-all duration-200',
      isPos ? 'min-h-screen bg-surface-ground p-3.5' : '',
    ]"
    dir="rtl"
  >
    <!-- أزرار التحكم السريعة للكاشير (بدون شريط عنوان مشتت) -->
    <div
      v-if="isPos"
      class="flex items-center gap-2 flex-wrap"
      :class="isBatchesEnabled ? 'justify-between' : 'justify-end'"
    >
      <span
        v-if="isBatchesEnabled"
        class="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-info/10 text-info border border-info/30 select-none"
      >
        تتبع التشغيلات (FEFO)
      </span>

      <div class="flex items-center justify-end gap-2 flex-wrap">
        <!-- زر تبديل وضع البيع السريع (كتالوج التصنيفات والأصناف) -->
        <button
          v-if="form.invoice_type !== 'return'"
          type="button"
          @click="toggleQuickSaleMode"
          :aria-pressed="quickSaleMode"
          :class="[
            'px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer',
            quickSaleMode
              ? 'bg-primary text-white border-primary'
              : 'bg-surface-card border-surface-border text-text-secondary hover:text-text-primary hover:border-primary/50',
          ]"
          title="تفعيل أو إيقاف قائمة البيع السريع للتصنيفات والأصناف (يُحفظ في المتصفح)"
        >
          <span>⚡</span>
          <span class="text-[11px]">وضع البيع السريع</span>
        </button>

        <!-- خيار الطباعة التلقائية لفاتورة الرول الصغيرة (يُحفظ في المتصفح) -->
        <div
          class="flex items-center gap-1.5 bg-surface-card border border-surface-border px-2.5 py-1 rounded-lg text-xs font-bold text-text-secondary shadow-2xs"
          title="طباعة فاتورة رول الطابعة الصغيرة تلقائياً بعد كل عملية بيع (يُحفظ في المتصفح)"
        >
          <label class="flex items-center gap-1.5 cursor-pointer select-none hover:text-text-primary">
            <input
              type="checkbox"
              v-model="autoPrintReceipt"
              class="rounded border-surface-border text-primary focus:ring-primary/20 w-3.5 h-3.5 cursor-pointer accent-primary"
            />
            <span class="text-[11px]">طباعة رول تلقائية</span>
          </label>
          <select
            v-if="autoPrintReceipt"
            v-model="receiptWidth"
            class="bg-surface-ground border border-surface-border rounded px-1.5 py-0.5 text-[10px] font-mono font-bold text-text-primary focus:outline-none focus:border-primary cursor-pointer"
            title="مقاس ورق رول الطابعة الحرارية"
          >
            <option value="80mm">80mm</option>
            <option value="58mm">58mm</option>
          </select>
        </div>

        <!-- خيار المعاينة التلقائية بعد الترحيل المباشر -->
        <label
          class="flex items-center gap-1.5 cursor-pointer select-none bg-surface-card border border-surface-border px-2.5 py-1.5 rounded-lg text-xs font-bold text-text-secondary hover:text-text-primary hover:border-primary/50 transition-colors shadow-2xs"
          title="عرض الفاتورة بنافذة منبثقة مخصصة للقطة الشاشة تلقائياً بعد كل عملية حفظ"
        >
          <input
            type="checkbox"
            v-model="autoPreviewAfterSave"
            class="rounded border-surface-border text-primary focus:ring-primary/20 w-3.5 h-3.5 cursor-pointer accent-primary"
          />
          <span class="text-[11px]">معاينة تلقائية بعد الحفظ</span>
        </label>

        <!-- زر استرجاع ومعاينة آخر فاتورة محفوظة إن وجدت -->
        <button
          v-if="lastSavedSale"
          type="button"
          @click="openLastSavedPreview"
          class="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          title="معاينة آخر فاتورة تم ترحيلها بنجاح لأخذ لقطة شاشة"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span class="text-[11px]">
            آخر فاتورة ({{ lastSavedSale.invoice_number || `#${lastSavedSale.id}` }})
          </span>
        </button>

        <!-- زر طباعة رول سريعة لآخر فاتورة محفوظة -->
        <button
          v-if="lastSavedSale"
          type="button"
          @click="triggerThermalPrint(lastSavedSale)"
          class="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-primary/35 bg-primary/10 text-primary hover:bg-primary hover:text-white flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          title="إعادة طباعة آخر فاتورة على رول الطابعة الحرارية"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
            />
          </svg>
          <span class="text-[11px]">طباعة رول</span>
        </button>

        <!-- زر تفعيل وإلغاء وضع ملء الشاشة -->
        <button
          type="button"
          @click="toggleFullscreen"
          class="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-surface-border bg-surface-card hover:bg-surface-section text-text-primary flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          :title="isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'تفعيل وضع ملء الشاشة الكامل'"
        >
          <svg
            v-if="!isFullscreen"
            class="w-3.5 h-3.5 text-primary"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0 0l-5-5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
            />
          </svg>
          <svg
            v-else
            class="w-3.5 h-3.5 text-warning"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M9 9L4 4m0 0h4m-4 0v4m7 7l5 5m0 0v-4m0 4h-4M9 15l-5 5m0 0h4m-4 0v-4m16-7l-5-5m0 0h4m-4 0v4"
            />
          </svg>
          <span>{{ isFullscreen ? 'تصغير الشاشة' : 'شاشة كاملة' }}</span>
        </button>

        <!-- زر الخروج وإغلاق الشاشة -->
        <button
          type="button"
          @click="exitPosTerminal"
          class="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-danger/30 bg-danger/10 text-danger hover:bg-danger hover:text-white flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
          title="الخروج من شاشة الكاشير والعودة للقائمة الرئيسية"
        >
          <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
            />
          </svg>
          <span>إغلاق وخروج</span>
        </button>
      </div>
    </div>

    <!-- ترويسة شاشة المبيعات داخل التطبيق العادي -->
    <div v-else class="flex justify-between items-center py-1 border-b border-surface-border/60">
      <div class="flex items-center gap-2.5 flex-wrap">
        <h1 class="text-sm font-black text-text-primary flex items-center gap-2">
          <span class="inline-block w-1.5 h-3 bg-primary rounded-full"></span>
          {{ isEdit ? 'تعديل مستند المبيعات' : 'فاتورة مبيعات جديدة' }}
        </h1>
        <span
          v-if="isEdit && saleStore.currentSale?.invoice_number"
          class="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-primary/10 text-primary border border-primary/25"
        >
          {{ saleStore.currentSale.invoice_number }}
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
          v-if="isWhatsAppSource"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          واردة من واتساب
        </span>
        <span
          v-if="isRepAppSource"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          واردة من تطبيق المندوب
        </span>
        <span
          v-if="isBatchesEnabled"
          class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
        >
          تتبع التشغيلات (FEFO)
        </span>
      </div>

      <div class="flex items-center gap-2 flex-wrap">
        <!-- خيار الطباعة التلقائية لفاتورة الرول الصغيرة في شاشة البيع العادية -->
        <div
          v-if="!isEdit"
          class="flex items-center gap-1.5 bg-surface-card border border-surface-border px-2.5 py-1 rounded-lg text-xs font-bold text-text-secondary shadow-2xs"
          title="طباعة فاتورة رول الطابعة الصغيرة تلقائياً بعد كل عملية بيع (يُحفظ في المتصفح)"
        >
          <label class="flex items-center gap-1.5 cursor-pointer select-none hover:text-text-primary">
            <input
              type="checkbox"
              v-model="autoPrintReceipt"
              class="rounded border-surface-border text-primary focus:ring-primary/20 w-3.5 h-3.5 cursor-pointer accent-primary"
            />
            <span class="text-[11px]">طباعة رول تلقائية</span>
          </label>
          <select
            v-if="autoPrintReceipt"
            v-model="receiptWidth"
            class="bg-surface-ground border border-surface-border rounded px-1.5 py-0.5 text-[10px] font-mono font-bold text-text-primary focus:outline-none focus:border-primary cursor-pointer"
            title="مقاس ورق رول الطابعة الحرارية"
          >
            <option value="80mm">80mm</option>
            <option value="58mm">58mm</option>
          </select>
        </div>

        <button
          v-if="form.invoice_type !== 'return'"
          type="button"
          @click="toggleQuickSaleMode"
          :aria-pressed="quickSaleMode"
          :class="[
            'px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition-colors shadow-2xs cursor-pointer',
            quickSaleMode
              ? 'bg-primary text-white border-primary'
              : 'bg-surface-card border-surface-border text-text-secondary hover:text-text-primary hover:border-primary/50',
          ]"
          title="تفعيل أو إيقاف قائمة البيع السريع للتصنيفات والأصناف (يُحفظ في المتصفح)"
        >
          <span>⚡</span>
          <span class="text-[11px]">وضع البيع السريع</span>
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

    <!-- تنبيه أخطاء السيرفر إن وجدت -->
    <div
      v-if="saleStore.error"
      class="p-2.5 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold shadow-2xs"
    >
      {{ saleStore.error }}
    </div>

    <!-- منصة العمل الرئيسية: عمودان متجاوبان في /pos عند تفعيل البيع السريع، أو لوحة منزلقة في الشاشة العادية -->
    <div
      :class="
        isPos && isQuickSaleActive
          ? 'grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start'
          : 'space-y-3'
      "
    >
      <div :class="isPos && isQuickSaleActive ? 'lg:col-span-7 space-y-3 min-w-0' : 'space-y-3'">
        <!-- ترويسة الفاتورة المدمجة مع قفل التاريخ من الواجهة -->
        <SaleHeader
          v-model="form"
          :validation-errors="saleStore.validationErrors"
          :is-pos="isPos"
          :lock-date="true"
          :loading-parent-items="loadingParentItems"
          :is-return-locked="isReturnFromInvoice || (isEdit && form.invoice_type === 'return')"
          :grand-total="headerGrandTotal"
          :is-hydrating="isHydrating"
          @load-parent-items="loadItemsFromParentSale"
        />

        <!-- منصة جدول الأصناف والباركود المباشر (بدون تغليف مزدوج) -->
        <SaleItemsTable
          :items="items"
          :form="form"
          :detail-schema="detailSchema"
          :visible-table-schema="visibleTableSchema"
          :get-validation-error="getValidationError"
          :format-number="formatNumber"
          :unformat-number="unformatNumber"
          :remove-row="removeRow"
          :trigger-add-new-empty-line="triggerAddNewEmptyLine"
          :handle-global-item-select="handleGlobalItemSelect"
          :is-form-loaded="isFormLoaded"
          :is-hydrating="isHydrating"
          :is-batches-enabled="isBatchesEnabled"
          :expiry-warning-days="expiryWarningDays"
          :block-expired-sale="blockExpiredSale"
          :normalize-batch-number="normalizeBatchNumber"
          :parse-smart-expiry-input="parseSmartExpiryInput"
          :get-expiry-status="getExpiryStatus"
          :resolve-item-uses-batch-tracking="resolveItemUsesBatchTracking"
          :get-row-uses-batch-tracking="getRowUsesBatchTracking"
          :get-row-unit-factor="getRowUnitFactor"
          :get-row-batch-simulation="getRowBatchSimulation"
          :get-row-selectable-batches="getRowSelectableBatches"
          :get-row-effective-stock="getRowEffectiveStock"
          :is-row-batch-shortage="isRowBatchShortage"
          :is-row-return-batch-invalid="isRowReturnBatchInvalid"
          :is-row-return-qty-exceeding-parent-batch="isRowReturnQtyExceedingParentBatch"
          :hydrate-row-batches-from-store="hydrateRowBatchesFromStore"
          :handle-batch-selection-change="handleBatchSelectionChange"
          :duplicate-row-for-new-batch="duplicateRowForNewBatch"
        />

        <!-- تذييل الفاتورة وحسابات الإجمالي والدفع وجدولة الأقساط وملخص مبيعات اليوم -->
        <SaleFooter
          v-model:notes="form.notes"
          v-model:discountAmount="form.discount_amount"
          v-model:taxAmount="form.tax_amount"
          v-model:cashAmount="form.cash_amount"
          v-model:bankAmount="form.bank_amount"
          v-model:paymentType="form.payment_type"
          v-model:paymentMode="form.payment_mode"
          v-model:installments="installments"
          :is-pos="isPos"
          :invoice-type="form.invoice_type"
          :invoice-date="form.invoice_date"
          :is-installments-enabled="isInstallmentsEnabled"
          :installment-default-interval-days="installmentDefaultIntervalDays"
          :subtotal="headerSubtotal"
          :grand-total="headerGrandTotal"
          :validation-errors="saleStore.validationErrors"
          :can-apply-discount="canApplyDiscount"
          :employee-name="customerEmployeeName"
          :daily-summary="saleStore.dailySummary"
          :daily-summary-loading="saleStore.dailySummaryLoading"
          @refresh-daily-summary="refreshDailySummary"
        />
      </div>

      <div v-if="isQuickSaleActive" :class="isPos ? 'lg:col-span-5 min-w-0' : ''">
        <SaleQuickCatalog
          :mode="isPos ? 'split' : 'drawer'"
          :pinned="quickSalePinned"
          :store-id="form.store_id"
          :is-batches-enabled="isBatchesEnabled"
          :resolve-item-uses-batch-tracking="resolveItemUsesBatchTracking"
          :get-quick-item-price="getQuickItemPrice"
          :quick-item-qty-map="quickItemQtyMap"
          :grand-total="headerGrandTotal"
          :invoice-lines-count="invoiceLinesCount"
          :format-number="formatNumber"
          @select-item="addOrIncrementQuickItem"
          @decrement-item="decrementQuickItem"
          @toggle-pin="toggleQuickSalePinned"
        />
      </div>
    </div>

    <!-- شريط الإجراءات السفلي الثابت -->
    <div
      class="fixed bottom-0 right-0 left-0 bg-surface-card border-t border-surface-border p-2.5 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] z-40 flex flex-wrap justify-between items-center gap-2 px-4 sm:px-6"
    >
      <div class="text-xs text-text-secondary font-medium">
        <span v-if="isDraftInvoice" class="text-warning font-bold">
          هذه الفاتورة في وضع المسودة ولم يتم خصم المخزون أو ترحيل أي قيد محاسبي بعد.
        </span>
        <span v-else-if="isConfirmedInvoice">
          مستند مبيعات مؤكد ومرحّل؛ أي تعديل سينعكس فوراً على الأرصدة والقيود المالية.
        </span>
        <span v-else-if="isPos && canConfirmDirect" class="text-primary font-bold">
          ⚡ وضع الكاشير السريع: ترحيل فوري وتصفير تلقائي للبدء بالفاتورة التالية فوراً.
        </span>
        <span v-else-if="isPos && !canConfirmDirect" class="text-warning font-bold">
          📝 وضع حفظ المسودات: سيتم حفظ الفاتورة كمسودة بانتظار المراجعة والاعتماد.
        </span>
        <span v-else> مستند المبيعات يخضع للمراقبة الجردية والتدقيق اللحظي للأرصدة. </span>
        <p v-if="itemsWithoutPrintCode.length > 0" class="text-warning font-bold mt-1">
          أصناف بدون باركود سيُطبع رقمها بدل الاسم: {{ itemsWithoutPrintCode.join('، ') }}
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <!-- طباعة الباركود بدل اسم الصنف في الفاتورة الحرارية (حسب إعداد المخزن) -->
        <label
          v-if="showPrintItemCodesOption"
          class="flex items-center gap-1.5 cursor-pointer select-none bg-surface-card border border-surface-border px-2.5 py-1.5 rounded-lg text-xs font-bold text-text-secondary hover:text-text-primary hover:border-primary/50 transition-colors shadow-2xs"
          title="تُطبع الفاتورة الحرارية بباركود الصنف بدل اسمه"
        >
          <input
            type="checkbox"
            v-model="form.print_item_codes"
            :disabled="isReadOnly"
            class="rounded border-surface-border text-primary focus:ring-primary/20 w-3.5 h-3.5 cursor-pointer accent-primary"
          />
          <span>فاتورة بالباركود</span>
        </label>

        <!-- زر معاينة الفاتورة قبل الترحيل لأخذ سكرين شوت -->
        <AppButton
          type="button"
          variant="secondary"
          size="sm"
          @click="openDraftPreview"
          title="معاينة شكل الفاتورة الحالية لأخذ لقطة شاشة ومشاركتها"
        >
          <span class="flex items-center gap-1.5">
            <svg class="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
            <span>معاينة الفاتورة</span>
          </span>
        </AppButton>

        <AppButton type="button" variant="secondary" size="sm" @click="handleCancel">
          {{ isPos ? 'إلغاء وخروج' : 'إلغاء وتراجع' }}
        </AppButton>

        <!-- أزرار فاتورة جديدة (POS أو شاشة عادية) -->
        <template v-if="!isEdit && !isReadOnly">
          <AppButton
            v-if="(!isPos && canDraft) || (isPos && showPosDraftButton)"
            type="button"
            :variant="canConfirmDirect ? 'secondary' : 'primary'"
            size="sm"
            :disabled="saleStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="saleStore.loading && submittingMode === 'draft'">
              جاري حفظ المسودة...
            </span>
            <span v-else>حفظ كمسودة</span>
          </AppButton>

          <AppButton
            v-if="canConfirmDirect"
            type="button"
            size="sm"
            :disabled="saleStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="saleStore.loading && submittingMode === 'confirmed'">
              جاري ترحيل حركة المبيعات...
            </span>
            <span v-else-if="isPos">حفظ الفاتورة والبدء بالتالية ↵</span>
            <span v-else>ترحيل وإصدار الفاتورة النهائية</span>
          </AppButton>
        </template>

        <!-- أزرار فاتورة في وضع المسودة -->
        <template v-else-if="isDraftInvoice && !isReadOnly">
          <AppButton
            v-if="canDraft || canConfirmDraft || canUpdateConfirmed"
            type="button"
            variant="secondary"
            size="sm"
            :disabled="saleStore.loading"
            @click="handleSaveDraft"
          >
            <span v-if="saleStore.loading && submittingMode === 'draft'">
              جاري تحديث المسودة...
            </span>
            <span v-else>حفظ تعديلات المسودة</span>
          </AppButton>

          <AppButton
            v-if="canConfirmDraft"
            type="button"
            size="sm"
            :disabled="saleStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="saleStore.loading && submittingMode === 'confirmed'">
              جاري الاعتماد والترحيل...
            </span>
            <span v-else>اعتماد وترحيل الفاتورة</span>
          </AppButton>
        </template>

        <!-- زر تعديل فاتورة مؤكدة -->
        <template v-else-if="isConfirmedInvoice && canUpdateConfirmed && !isReadOnly">
          <AppButton
            type="button"
            size="sm"
            :disabled="saleStore.loading"
            @click="handleConfirmAndSave"
          >
            <span v-if="saleStore.loading">جاري تحديث المستند...</span>
            <span v-else>تحديث ومزامنة الفاتورة</span>
          </AppButton>
        </template>
      </div>
    </div>

    <!-- نافذة معاينة الفاتورة المنبثقة المخصصة للقطات الشاشة والواتساب -->
    <SalePreviewModal v-model="isPreviewModalOpen" :sale="previewSaleData" />

    <!-- حاوية الطباعة الحرارية المباشرة (مخفية على الشاشة وتظهر فقط عند الطباعة) -->
    <Teleport to="body">
      <div v-if="thermalPrintSale" class="panda-thermal-print-host hidden">
        <SaleThermalReceipt
          :sale="thermalPrintSale"
          :width="receiptWidth"
          :logo="receiptLogoUrl"
          :company-name="receiptCompanyName"
          :company-phones="settingStore.companyPhones"
          :company-address="settingStore.companyAddress"
          :company-tax-number="settingStore.companyTaxNumber"
          :footer-text="settingStore.printInvoiceFooterText"
          :show-phone="settingStore.printShowPhone"
          :show-tax-number="settingStore.printShowTaxNumber"
        />
      </div>
    </Teleport>
  </div>
</template>
