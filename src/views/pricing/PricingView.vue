<!-- src/views/pricing/PricingView.vue -->
<template>
  <div class="space-y-6 text-right" dir="rtl">
    <!-- 1. شريط العنوان وأسعار الصرف السريعة -->
    <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">إدارة وسياسات التسعير المتقدم</h1>
        <p class="text-sm text-text-muted mt-1">
          محرك احتساب وهوامش الأسعار، مؤشرات الصرف، ومراقبة تآكل الربحية
        </p>
      </div>

      <!-- بطاقات أسعار الصرف الحية + زر تحديث الصرف السريع -->
      <div class="flex flex-wrap items-center gap-3">
        <div
          v-for="curr in activeForeignCurrencies"
          :key="curr.id"
          class="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-surface-border bg-surface-section shadow-xs"
        >
          <div
            class="w-2 h-2 rounded-full"
            :class="curr.latest_exchange_rate ? 'bg-success' : 'bg-warning'"
          ></div>
          <span class="text-xs font-semibold text-text-secondary"
            >{{ curr.name }} ({{ curr.code }}):</span
          >
          <span class="text-xs font-bold font-mono text-text-primary">
            {{
              curr.latest_exchange_rate ? formatNumber(curr.latest_exchange_rate.rate) : 'غير مسجل'
            }}
          </span>
        </div>

        <AppButton
          v-if="canManageExchangeRates"
          type="button"
          variant="secondary"
          @click="isExchangeRateModalOpen = true"
          class="text-xs flex items-center gap-1.5"
        >
          <svg class="w-4 h-4 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 6v6m0 0v6m0-6h6m-6 0H6"
            />
          </svg>
          <span>تحديث سعر صرف</span>
        </AppButton>
      </div>
    </div>

    <!-- شريط توجيهي لطيف يظهر بعد تحديث سعر الصرف مباشرة -->
    <div
      v-if="recentRatePrompt && canBulkReprice"
      class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-success/30 bg-success/10 text-xs"
    >
      <div class="text-text-primary">
        تم تحديث سعر صرف <strong>{{ recentRatePrompt.name }}</strong> إلى
        <strong class="font-mono text-success">{{ formatNumber(recentRatePrompt.rate) }}</strong>
        ومزامنته مع فلاتر المعاينة تلقائياً.
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <AppButton
          type="button"
          size="sm"
          variant="success"
          @click="previewUpdatedCurrency"
        >
          معاينة أصناف {{ recentRatePrompt.code }} الآن
        </AppButton>
        <button
          type="button"
          @click="recentRatePrompt = null"
          class="px-2 py-1 text-text-muted hover:text-text-primary cursor-pointer"
        >
          إغلاق
        </button>
      </div>
    </div>

    <!-- 2. أزرار التبويبات الرئيسية (Tabbed Navigation) -->
    <div class="border-b border-surface-border overflow-x-auto">
      <nav class="flex space-x-6 space-x-reverse whitespace-nowrap" aria-label="Tabs">
        <!-- تبويب (1): إعادة التسعير الجماعي -->
        <button
          v-if="canBulkReprice"
          type="button"
          @click="switchTab('bulk')"
          :class="[
            'pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer',
            activeTab === 'bulk'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary hover:border-surface-border',
          ]"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
            />
          </svg>
          <span>تحديث أسعار البيع</span>
          <span
            v-if="previewItems.length > 0"
            class="px-2 py-0.5 text-xs rounded-full bg-primary/20 text-primary font-mono"
          >
            {{ previewItems.length }}
          </span>
        </button>

        <!-- تبويب (2): تأصيل وتهيئة التكلفة الأجنبية -->
        <button
          v-if="canBulkReprice"
          type="button"
          @click="switchTab('foreign_cost')"
          :class="[
            'pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer',
            activeTab === 'foreign_cost'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary hover:border-surface-border',
          ]"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>تثبيت تكلفة العملة للأصناف</span>
          <span
            v-if="foreignCostPreviewItems.length > 0"
            class="px-2 py-0.5 text-xs rounded-full bg-primary/20 text-primary font-mono"
          >
            {{ foreignCostPreviewItems.length }}
          </span>
        </button>

        <!-- تبويب (3): رادار تآكل الهوامش -->
        <button
          v-if="canViewRadar"
          type="button"
          @click="switchTab('radar')"
          :class="[
            'pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer',
            activeTab === 'radar'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary hover:border-surface-border',
          ]"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M13 10V3L4 14h7v7l9-11h-7z"
            />
          </svg>
          <span>كاشف الأصناف الخاسرة</span>
          <span
            v-if="radarItems.length > 0"
            class="px-2 py-0.5 text-xs rounded-full bg-danger/10 text-danger border border-danger/30 font-mono font-bold"
          >
            {{ radarItems.length }}
          </span>
        </button>

        <!-- تبويب (4): أرشيف مجموعات التسعير والتراجع -->
        <button
          v-if="canViewHistory"
          type="button"
          @click="switchTab('history')"
          :class="[
            'pb-3 px-1 text-sm font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer',
            activeTab === 'history'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary hover:border-surface-border',
          ]"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <span>أرشيف المجموعات والتراجع</span>
        </button>
      </nav>
    </div>

    <!-- 3. المحتوى المتغير للتبويبات -->

    <!-- تبويب (1): محرك إعادة التسعير الجماعي -->
    <div v-if="canBulkReprice" v-show="activeTab === 'bulk'" class="space-y-6">
      <BulkRepriceFilter
        ref="bulkFilterRef"
        :categories="categories"
        :currencies="currencies"
        :is-loading="pricingStore.loading"
        :validation-errors="pricingStore.validationErrors"
        :latest-rate-update="latestRateUpdate"
        @preview="handlePreview"
        @reset="handleResetPreview"
      />

      <!-- تنبيه واضح إذا كانت جميع الأصناف مستبعدة لعدم ربطها بالعملة المختارة -->
      <div
        v-if="
          previewItems.length === 0 &&
          !pricingStore.loading &&
          previewMeta &&
          (previewMeta.excluded_no_foreign_cost_items > 0 ||
            previewMeta.excluded_other_currency_items > 0 ||
            previewMeta.excluded_by_policy_items > 0)
        "
        class="p-6 rounded-xl border border-warning/40 bg-warning/10 text-right space-y-3"
      >
        <h3 class="text-sm font-bold text-text-primary">
          لم تظهر أصناف للمعاينة لأن النظام حماك من خلط العملات
        </h3>
        <ul class="text-xs text-text-secondary space-y-1 list-disc pr-5">
          <li v-if="previewMeta.excluded_no_foreign_cost_items > 0">
            تم استبعاد <strong>{{ previewMeta.excluded_no_foreign_cost_items }}</strong> صنف غير مربوط
            بعملة أجنبية أو بدون تكلفة أجنبية مسجلة.
          </li>
          <li v-if="previewMeta.excluded_other_currency_items > 0">
            تم استبعاد <strong>{{ previewMeta.excluded_other_currency_items }}</strong> صنف مرتبط
            بعملة أجنبية مختلفة عن العملة المختارة.
          </li>
          <li v-if="previewMeta.excluded_by_policy_items > 0">
            تم استبعاد <strong>{{ previewMeta.excluded_by_policy_items }}</strong> صنف بسبب فلتر
            سياسة التسعير المختار.
          </li>
        </ul>
        <div v-if="previewMeta.excluded_no_foreign_cost_items > 0" class="pt-1">
          <AppButton type="button" size="sm" @click="switchTab('foreign_cost')">
            الانتقال إلى تبويب تثبيت تكلفة العملة للأصناف
          </AppButton>
        </div>
      </div>

      <BulkRepriceTable
        v-if="previewItems.length > 0"
        :preview-data="previewItems"
        :preview-meta="previewMeta"
        :is-loading="pricingStore.loading"
        :is-saving="isApplying"
        :applied-criteria="appliedCriteria"
        :categories="categories"
        :currencies="currencies"
        @apply="handleApplyPricing"
        @cancel="handleResetPreview"
        @go-foreign-cost="switchTab('foreign_cost')"
      />

      <div
        v-else-if="!pricingStore.loading && !previewMeta"
        class="p-12 text-center rounded-xl border-2 border-dashed border-surface-border bg-surface-ground/30"
      >
        <div
          class="w-12 h-12 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center mb-3"
        >
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
            />
          </svg>
        </div>
        <h3 class="text-base font-bold text-text-primary">جدول المعاينة جاهز</h3>
        <p class="text-xs text-text-muted mt-1 max-w-md mx-auto">
          قم بتحديد معيار إعادة التسعير (سعر الصرف، النسبة، أو هامش الربح) من الشريط أعلاه واضغط على
          "معاينة الأسعار المقترحة" لمراجعة التعديلات واعتمادها بأمان.
        </p>
      </div>
    </div>

    <!-- تبويب (2): تأصيل وتهيئة التكلفة بالعملة الأجنبية -->
    <div v-if="canBulkReprice" v-show="activeTab === 'foreign_cost'" class="space-y-6">
      <ForeignCostFilter
        :categories="categories"
        :currencies="currencies"
        :is-loading="pricingStore.loading"
        :validation-errors="pricingStore.validationErrors"
        :latest-rate-update="latestRateUpdate"
        @preview="handleForeignCostPreview"
        @reset="handleResetForeignCostPreview"
      />

      <ForeignCostTable
        v-if="foreignCostPreviewItems.length > 0"
        :preview-data="foreignCostPreviewItems"
        :is-loading="pricingStore.loading"
        :is-saving="isApplyingForeignCost"
        :selected-currency-id="appliedForeignCriteria.currency_id"
        :selected-exchange-rate="appliedForeignCriteria.exchange_rate"
        :currencies="currencies"
        @apply="handleApplyForeignCost"
        @cancel="handleResetForeignCostPreview"
      />

      <div
        v-else-if="!pricingStore.loading"
        class="p-12 text-center rounded-xl border-2 border-dashed border-surface-border bg-surface-ground/30"
      >
        <div
          class="w-12 h-12 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center mb-3"
        >
          <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h3 class="text-base font-bold text-text-primary">أداة تأصيل التكلفة الأجنبية جاهزة</h3>
        <p class="text-xs text-text-muted mt-1 max-w-md mx-auto">
          اختر طريقة الاحتساب وسعر الصرف المرجعي واضغط على "توليد ومطابقة التكاليف" لحساب التكلفة
          بالعملة الأجنبية وربطها بالأصناف دون المساس بأسعار البيع الحالية.
        </p>
      </div>
    </div>

    <!-- تبويب (3): رادار تآكل الهوامش -->
    <div v-if="canViewRadar" v-show="activeTab === 'radar'">
      <MarginRadarTable
        :items="radarItems"
        :categories="categories"
        :is-loading="pricingStore.loading"
        :can-reprice="canBulkReprice"
        @filter-change="loadRadarData"
        @refresh="loadRadarData(activeRadarFilters)"
        @reprice-category="handleRepriceFromRadar"
      />
    </div>

    <!-- تبويب (4): أرشيف المجموعات وسجل التراجع -->
    <div v-if="canViewHistory" v-show="activeTab === 'history'">
      <PriceHistoryTable
        :batches="batches"
        :pagination="batchesPagination"
        :categories="categories"
        :currencies="currencies"
        :is-loading="pricingStore.loading"
        @filter="handleBatchesFilter"
        @page-change="loadBatchesData"
        @rollback-batch="openRollbackModal"
      />
    </div>

    <!-- 4. النوافذ المنبثقة للعمليات السريعة -->

    <!-- نافذة تسجيل سعر الصرف السريع -->
    <ExchangeRateModal
      v-model="isExchangeRateModalOpen"
      :currencies="currencies"
      :is-saving="exchangeRateStore.loading"
      :validation-errors="exchangeRateStore.validationErrors"
      @save="handleSaveExchangeRate"
    />

    <!-- نافذة التراجع عن دفعة التسعير -->
    <RollbackModal
      v-model="isRollbackModalOpen"
      :batch-data="selectedRollbackBatch"
      :is-saving="isRollingBack"
      :validation-errors="pricingStore.validationErrors"
      @rollback="handleConfirmRollback"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import { usePricingStore } from '@/stores/pricingStore'
import { useExchangeRateStore } from '@/stores/exchangeRateStore'
import { useCategoryStore } from '@/stores/categoryStore'
import { useAuthStore } from '@/stores/authStore'

import AppButton from '@/components/ui/AppButton.vue'
import BulkRepriceFilter from './components/BulkRepriceFilter.vue'
import BulkRepriceTable from './components/BulkRepriceTable.vue'
import ForeignCostFilter from './components/ForeignCostFilter.vue'
import ForeignCostTable from './components/ForeignCostTable.vue'
import MarginRadarTable from './components/MarginRadarTable.vue'
import PriceHistoryTable from './components/PriceHistoryTable.vue'
import RollbackModal from './components/RollbackModal.vue'
import ExchangeRateModal from './components/ExchangeRateModal.vue'

const toast = useToast()
const authStore = useAuthStore()
const pricingStore = usePricingStore()
const exchangeRateStore = useExchangeRateStore()
const categoryStore = useCategoryStore()

const {
  previewItems,
  previewMeta,
  foreignCostPreviewItems,
  radarItems,
  batches,
  batchesPagination,
} = storeToRefs(pricingStore)

const { currencies } = storeToRefs(exchangeRateStore)
const { categories } = storeToRefs(categoryStore)

const canBulkReprice = computed(() => authStore.can('pricing.bulk-reprice'))
const canViewRadar = computed(() => authStore.can('pricing.view-radar'))
const canViewHistory = computed(() => authStore.can('pricing.bulk-reprice'))
const canManageExchangeRates = computed(() => authStore.can('pricing.manage-exchange-rates'))

const resolveInitialTab = () => {
  if (canBulkReprice.value) return 'bulk'
  if (canViewRadar.value) return 'radar'
  if (canViewHistory.value) return 'history'
  return 'bulk'
}

const activeTab = ref(resolveInitialTab())
const bulkFilterRef = ref(null)
const isExchangeRateModalOpen = ref(false)
const isRollbackModalOpen = ref(false)
const selectedRollbackBatch = ref(null)
const isApplying = ref(false)
const isApplyingForeignCost = ref(false)
const isRollingBack = ref(false)

const radarLoaded = ref(false)
const radarDirty = ref(false)
const batchesLoaded = ref(false)
const batchesDirty = ref(false)
const activeRadarFilters = ref({})
const activeBatchesFilters = ref({})
const latestRateUpdate = ref(null)
const recentRatePrompt = ref(null)

const defaultAppliedCriteria = () => ({
  category_id: null,
  criterion_type: 'exchange_rate',
  currency_id: null,
  exchange_rate: null,
  rounding_rule: 'none',
  update_cost: true,
  update_item_margins: false,
})

const appliedCriteria = ref(defaultAppliedCriteria())

const appliedForeignCriteria = ref({
  currency_id: null,
  exchange_rate: null,
})

const activeForeignCurrencies = computed(() => {
  return (currencies.value || []).filter((c) => !c.is_default && c.is_active)
})

const switchTab = (tab) => {
  activeTab.value = tab
  if (tab === 'radar' && (!radarLoaded.value || radarDirty.value)) {
    loadRadarData(activeRadarFilters.value)
  } else if (tab === 'history' && (!batchesLoaded.value || batchesDirty.value)) {
    loadBatchesData(1)
  }
}

const loadRadarData = (filters = {}) => {
  activeRadarFilters.value = filters
  pricingStore
    .fetchRadar(filters)
    .then(() => {
      radarLoaded.value = true
      radarDirty.value = false
    })
    .catch(() => {
      toast.error('حدث خطأ أثناء جلب بيانات رادار الهوامش.')
    })
}

const loadBatchesData = (page = 1) => {
  pricingStore
    .fetchBatches(page, activeBatchesFilters.value)
    .then(() => {
      batchesLoaded.value = true
      batchesDirty.value = false
    })
    .catch(() => {
      toast.error('حدث خطأ أثناء تحميل أرشيف مجموعات التسعير.')
    })
}

const handleBatchesFilter = (filters) => {
  activeBatchesFilters.value = filters
  loadBatchesData(1)
}

const markRadarAndHistoryStale = () => {
  radarDirty.value = true
  batchesDirty.value = true
  if (activeTab.value === 'radar' && canViewRadar.value) {
    loadRadarData(activeRadarFilters.value)
  }
  if (activeTab.value === 'history' && canViewHistory.value) {
    loadBatchesData(1)
  }
}

// معالجات التسعير الجماعي
const handlePreview = async (payload) => {
  appliedCriteria.value = {
    category_id: payload.category_id || null,
    criterion_type: payload.criterion_type || 'exchange_rate',
    currency_id: payload.currency_id || null,
    exchange_rate: payload.exchange_rate || null,
    rounding_rule: payload.rounding_rule || 'none',
    update_cost: payload.update_cost !== undefined ? Boolean(payload.update_cost) : true,
    update_item_margins: Boolean(payload.update_item_margins),
  }

  try {
    const items = await pricingStore.fetchPreview(payload)
    if (items.length === 0) {
      toast.info('لم يتم العثور على أصناف مطابقة لمعايير التسعير والعملة المحددة.')
    } else {
      toast.success(`تم احتساب مقترحات الأسعار بنجاح لـ (${items.length}) وحدة.`)
    }
  } catch (err) {
    if (err.response?.status !== 422) {
      toast.error(pricingStore.error || 'فشل في توليد معاينة الأسعار.')
    }
  }
}

const handleResetPreview = () => {
  pricingStore.clearBulkPreview()
  appliedCriteria.value = defaultAppliedCriteria()
}

const handleApplyPricing = async (payload) => {
  isApplying.value = true
  try {
    const repricePayload = {
      ...payload,
      category_id: appliedCriteria.value.category_id || payload.category_id || null,
    }
    const response = await pricingStore.applyReprice(repricePayload)
    const marginsNote =
      response.updated_margins_count > 0
        ? ` (وتحديث هوامش ${response.updated_margins_count} صنف)`
        : ''
    toast.success(
      `${response.message || 'تم اعتماد وتطبيق الأسعار الجديدة بنجاح!'}${marginsNote}`,
    )
    handleResetPreview()
    markRadarAndHistoryStale()
  } catch (err) {
    if (err.response?.status === 422) {
      toast.error(pricingStore.error || 'لم يتم تنفيذ أي تعديل، راجع البيانات المحددة.')
    } else {
      toast.error(pricingStore.error || 'حدث خطأ أثناء حفظ وتطبيق مجموعة الأسعار.')
    }
  } finally {
    isApplying.value = false
  }
}

// معالجات أداة تأصيل التكلفة الأجنبية
const handleForeignCostPreview = async (payload) => {
  appliedForeignCriteria.value = {
    currency_id: payload.currency_id || null,
    exchange_rate: payload.exchange_rate || null,
  }

  try {
    const items = await pricingStore.fetchForeignCostPreview(payload)
    if (items.length === 0) {
      toast.info('جميع الوحدات مؤصلة مسبقاً أو لا توجد أصناف تطابق الشروط.')
    } else {
      toast.success(`تم توليد واحتساب التكاليف الأجنبية لـ (${items.length}) وحدة.`)
    }
  } catch (err) {
    if (err.response?.status !== 422) {
      toast.error(pricingStore.error || 'فشل في احتساب التكلفة بالعملة الأجنبية.')
    }
  }
}

const handleResetForeignCostPreview = () => {
  pricingStore.clearForeignCostPreview()
  appliedForeignCriteria.value = {
    currency_id: null,
    exchange_rate: null,
  }
}

const handleApplyForeignCost = async (payload) => {
  isApplyingForeignCost.value = true
  try {
    const response = await pricingStore.applyForeignCost(payload)
    toast.success(response.message || 'تم تثبيت التكلفة الأجنبية للأصناف المحددة بنجاح!')
    handleResetForeignCostPreview()
    radarDirty.value = true
  } catch (err) {
    if (err.response?.status !== 422) {
      toast.error(pricingStore.error || 'حدث خطأ أثناء حفظ التكلفة الأجنبية.')
    }
  } finally {
    isApplyingForeignCost.value = false
  }
}

const openRollbackModal = (batch) => {
  selectedRollbackBatch.value = batch
  isRollbackModalOpen.value = true
}

const handleConfirmRollback = async (payload) => {
  isRollingBack.value = true
  try {
    const response = await pricingStore.rollbackBatch(payload)
    toast.success(
      response.message || 'تم التراجع عن مجموعة التسعير واستعادة الأسعار السابقة بنجاح.',
    )
    isRollbackModalOpen.value = false
    selectedRollbackBatch.value = null
    radarDirty.value = true
    loadBatchesData(batchesPagination.value?.current_page || 1)
  } catch (err) {
    toast.error(pricingStore.error || 'فشلت عملية التراجع عن مجموعة التسعير.')
  } finally {
    isRollingBack.value = false
  }
}

const handleSaveExchangeRate = async (payload) => {
  try {
    const res = await exchangeRateStore.createExchangeRate(payload)
    toast.success(res.message || 'تم تحديث وتسجيل سعر الصرف بنجاح.')
    isExchangeRateModalOpen.value = false

    const updatedCurrency = currencies.value.find(
      (c) => Number(c.id) === Number(payload.currency_id),
    )
    latestRateUpdate.value = {
      currency_id: Number(payload.currency_id),
      rate: Number(payload.rate),
      timestamp: Date.now(),
    }

    if (updatedCurrency) {
      recentRatePrompt.value = {
        currency_id: Number(payload.currency_id),
        name: updatedCurrency.name,
        code: updatedCurrency.code,
        rate: Number(payload.rate),
      }
    }

    radarDirty.value = true
    if (activeTab.value === 'radar' && canViewRadar.value) {
      loadRadarData(activeRadarFilters.value)
    }
  } catch (err) {
    if (err.response?.status !== 422) {
      toast.error(exchangeRateStore.error || 'حدث خطأ أثناء تسجيل سعر الصرف.')
    }
  }
}

const previewUpdatedCurrency = async () => {
  if (!recentRatePrompt.value) return
  const target = { ...recentRatePrompt.value }
  recentRatePrompt.value = null
  activeTab.value = 'bulk'
  await nextTick()
  if (bulkFilterRef.value?.applyCurrencyAndPreview) {
    bulkFilterRef.value.applyCurrencyAndPreview(target.currency_id, target.rate)
  }
}

const handleRepriceFromRadar = async (categoryId) => {
  if (!canBulkReprice.value) return
  activeTab.value = 'bulk'
  await nextTick()
  if (bulkFilterRef.value?.applyCategoryFilter) {
    bulkFilterRef.value.applyCategoryFilter(categoryId || null)
  }
}

const formatNumber = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0.00'
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

onMounted(() => {
  exchangeRateStore.fetchCurrencies().catch(() => {})
  categoryStore.fetchCategories(1, { per_page: 1000 }).catch(() => {})
  if (activeTab.value === 'radar' && canViewRadar.value) {
    loadRadarData()
  } else if (activeTab.value === 'history' && canViewHistory.value) {
    loadBatchesData(1)
  }
})
</script>
