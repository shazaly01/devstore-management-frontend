<!--src/views/items/components/ItemBaseInfo.vue-->
<template>
  <AppCard>
    <!-- بطاقة واحدة مريحة وبسيطة ترتب كل عناصر المسار السريع رأسياً تحت بعضها -->
    <div class="max-w-2xl mx-auto space-y-4 py-1">
      <!-- 1. التصنيف الشجري للصنف -->
      <div>
        <label
          for="item-category"
          class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
        >
          التصنيف الشجري للصنف
        </label>
        <AppDropdown
          id="item-category"
          :model-value="props.formState.category_id"
          @update:model-value="(val) => updateField('category_id', val)"
          :options="categoryOptions"
          placeholder="اختر فئة التصنيف..."
        />
        <div v-if="validationErrors && validationErrors.category_id" class="mt-1 space-y-0.5">
          <p
            v-for="(err, i) in validationErrors.category_id"
            :key="i"
            class="text-danger text-xs font-bold"
          >
            {{ err }}
          </p>
        </div>
      </div>

      <!-- 2. الوحدة الأساسية الصغرى (قاعدة الجرد) -->
      <div>
        <label
          for="item-base-unit"
          class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
        >
          الوحدة الأساسية الصغرى (قاعدة الجرد) <span class="text-danger">*</span>
        </label>
        <AppDropdown
          id="item-base-unit"
          :model-value="props.formState.base_unit_id"
          @update:model-value="(val) => handleBaseUnitChange(val !== null ? Number(val) : null)"
          :options="unitStore.units"
          option-label="name"
          option-value="id"
          placeholder="اختر الوحدة الصغرى التي يتم جرد الصنف بها..."
          :disabled="isEditMode"
          :show-clear="false"
        />
        <div v-if="validationErrors && validationErrors.base_unit_id" class="mt-1 space-y-0.5">
          <p
            v-for="(err, i) in validationErrors.base_unit_id"
            :key="i"
            class="text-danger text-xs font-bold"
          >
            {{ err }}
          </p>
        </div>
      </div>

      <!-- 3. شريط العملة المرجعية وسعر صرف اليوم للصنف -->
      <div class="p-3 bg-surface-ground/35 rounded-xl border border-surface-border space-y-3">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div class="flex-1">
            <label
              for="purchase-currency"
              class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
            >
              العملة المرجعية للتكلفة
            </label>
            <AppDropdown
              id="purchase-currency"
              :model-value="props.formState.purchase_currency_id"
              @update:model-value="(val) => handleCurrencyChange(val)"
              :options="currencyOptions"
              placeholder="العملة المحلية الافتراضية..."
            />
          </div>

          <!-- سعر صرف اليوم للصنف (يظهر فور اختيار عملة أجنبية ويظل ثابتاً بين الأصناف) -->
          <div v-if="isForeignCurrency" class="w-full sm:w-44">
            <label
              for="custom-rate"
              class="block text-xs font-semibold text-primary tracking-wide mb-1.5"
            >
              سعر الصرف للصنف
            </label>
            <AppInput
              id="custom-rate"
              type="number"
              step="0.01"
              :model-value="activeExchangeRate"
              @update:model-value="handleRateAdjustment"
              input-class="h-10 font-mono text-center"
            />
          </div>
        </div>
        <p
          v-if="isForeignCurrency && selectedCurrencyMissingRate && !customExchangeRate"
          class="text-[11px] text-warning font-semibold"
        >
          تنبيه: لا يوجد سعر صرف مسجل لـ ({{ selectedCurrencyInfo?.name }}) بعد — يتم استخدام القيمة
          1 مؤقتاً. أدخل سعر الصرف يدوياً أو سجّله من شاشة العملة وسياسات التسعير.
        </p>

        <!-- سياسة التسعير المطبقة للصنف (مرتبطة مباشرة بسعر الصرف) -->
        <div class="pt-2 border-t border-surface-border/60">
          <label
            for="pricing-policy"
            class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
          >
            سياسة التسعير المطبقة للصنف
          </label>
          <AppDropdown
            id="pricing-policy"
            :model-value="props.formState.pricing_policy"
            @update:model-value="(val) => updateField('pricing_policy', val)"
            :options="pricingPolicies"
            placeholder="اختر السياسة..."
            :show-clear="false"
          />
          <p class="text-[11px] text-text-muted mt-1">
            (تلقائي مرتبط بسعر الصرف): يتيح تحديث سعر البيع تلقائياً عند اعتماد فاتورة مشتريات،
            وفلترة هذه الأصناف وحدها في شاشة تحديث أسعار البيع.
          </p>
          <div v-if="validationErrors && validationErrors.pricing_policy" class="mt-1 space-y-0.5">
            <p
              v-for="(err, i) in validationErrors.pricing_policy"
              :key="i"
              class="text-danger text-xs font-bold"
            >
              {{ err }}
            </p>
          </div>
        </div>
      </div>

      <!-- 4. كبسولة التسعير التبادلي المزدوج (أجنبي ⇄ محلي) وهامش وسعر البيع -->
      <div
        v-if="props.formState.base_unit_id"
        class="pricing-focus-card p-4 rounded-xl space-y-3.5"
      >
        <div class="flex items-center justify-between border-b border-primary/20 pb-2.5">
          <span class="text-xs font-black text-text-primary flex items-center gap-1.5">
            <span>⚡</span>
            <span>تسعير الوحدة الأساسية [{{ baseUnitName }}]</span>
          </span>
          <span
            class="text-[10px] font-bold text-primary bg-primary/15 border border-primary/25 px-2.5 py-0.5 rounded-md select-none"
          >
            احتساب تبادلي فوري
          </span>
        </div>

        <!-- أ. التكلفة بالعملة الأجنبية (مكتوبة باسم العملة الصريح وليس الرمز) -->
        <div v-if="isForeignCurrency">
          <AppCurrencyInput
            id="base-foreign-cost"
            :label="`تكلفة الشراء بـ (${selectedCurrencyInfo?.name || 'العملة المرجعية'})`"
            :model-value="baseUnitForeignCost"
            :precision="4"
            label-class="!text-xs !font-semibold !text-primary !mb-1.5"
            input-class="!h-10 !font-mono !text-right"
            @update:model-value="handleForeignCostInput"
          />
        </div>

        <!-- ب. تكلفة الشراء بالعملة المحلية -->
        <div>
          <AppCurrencyInput
            id="base-local-cost"
            label="تكلفة الشراء بالعملة المحلية"
            :model-value="baseUnitCost"
            :precision="2"
            label-class="!text-xs !font-semibold !text-text-muted !mb-1.5"
            input-class="!h-10 !font-mono !text-right"
            @update:model-value="handleLocalCostInput"
          />
        </div>

        <!-- ج. هامش الربح المستهدف (%) وقاعدة التقريب السعري -->
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
          <div class="sm:col-span-4">
            <label
              for="direct-profit-margin"
              class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
            >
              هامش الربح المستهدف (%)
            </label>
            <div class="relative">
              <AppInput
                id="direct-profit-margin"
                :model-value="props.formState.profit_margin"
                @update:model-value="(val) => updateProfitMargin(val ? Number(val) : 0)"
                type="number"
                dir="ltr"
                min="0"
                step="0.01"
                placeholder="0.00"
                input-class="h-10 font-mono text-right pr-3 pl-7 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span
                class="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-text-muted pointer-events-none select-none"
              >
                %
              </span>
            </div>
            <div v-if="validationErrors && validationErrors.profit_margin" class="mt-1 space-y-0.5">
              <p
                v-for="(err, i) in validationErrors.profit_margin"
                :key="i"
                class="text-danger text-xs font-bold"
              >
                {{ err }}
              </p>
            </div>
          </div>

          <div class="sm:col-span-8">
            <label
              for="rounding-rule"
              class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
            >
              قاعدة التقريب السعري
            </label>
            <AppDropdown
              id="rounding-rule"
              :model-value="props.formState.rounding_rule"
              @update:model-value="(val) => handleRoundingRuleChange(val)"
              :options="roundingRules"
              placeholder="اختر قاعدة التقريب..."
              :show-clear="false"
            />
            <div v-if="validationErrors && validationErrors.rounding_rule" class="mt-1 space-y-0.5">
              <p
                v-for="(err, i) in validationErrors.rounding_rule"
                :key="i"
                class="text-danger text-xs font-bold"
              >
                {{ err }}
              </p>
            </div>
          </div>
        </div>

        <!-- د. سعر بيع الجمهور المعتمد للوحدة الأساسية -->
        <div>
          <AppCurrencyInput
            id="base-unit-price"
            label="سعر بيع الجمهور المعتمد"
            :model-value="baseUnitPrice"
            :precision="2"
            label-class="!text-xs !font-semibold !text-primary !mb-1.5"
            input-class="!h-10 !font-mono !text-right !border-primary/50 focus:!border-primary ring-1 ring-primary/20"
            @update:model-value="handleDirectPriceInput"
          />
        </div>

        <!-- هـ. الحد الأدنى للبيع (حماية السعر): احتساب تبادلي بين النسبة وأقل سعر بيع -->
        <div class="pt-3 border-t border-primary/15 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-bold text-text-primary flex items-center gap-1.5">
              <span>الحد الأدنى للبيع (حماية السعر)</span>
            </span>
            <button
              v-if="baseUnitCost > 0 && baseUnitPrice > 0"
              type="button"
              @click="matchMinPriceToSellingPrice"
              class="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-surface-section text-primary border border-primary/30 hover:bg-primary hover:text-white transition-colors cursor-pointer select-none"
              title="ضبط أقل سعر بيع مسموح ليساوي سعر بيع الجمهور الحالي"
            >
              = نفس سعر البيع
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label
                for="min-margin"
                class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
              >
                أقل هامش ربح (%)
              </label>
              <div class="relative">
                <AppInput
                  id="min-margin"
                  :model-value="props.formState.min_margin_percentage"
                  @update:model-value="handleMinMarginInput"
                  type="number"
                  dir="ltr"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  input-class="h-10 font-mono text-right pr-3 pl-7 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span
                  class="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-text-muted pointer-events-none select-none"
                >
                  %
                </span>
              </div>
              <div
                v-if="validationErrors && validationErrors.min_margin_percentage"
                class="mt-1 space-y-0.5"
              >
                <p
                  v-for="(err, i) in validationErrors.min_margin_percentage"
                  :key="i"
                  class="text-danger text-xs font-bold"
                >
                  {{ err }}
                </p>
              </div>
            </div>

            <div>
              <AppCurrencyInput
                id="min-selling-price"
                label="أقل سعر بيع مسموح"
                :model-value="displayedMinPrice"
                :precision="2"
                :disabled="baseUnitCost <= 0"
                label-class="!text-xs !font-semibold !text-text-muted !mb-1.5"
                input-class="!h-10 !font-mono !text-right"
                @update:model-value="handleMinPriceInput"
              />
              <p v-if="baseUnitCost <= 0" class="text-[10px] text-text-muted mt-1">
                أدخل التكلفة أولاً لتحديد أقل سعر بيع مباشرة.
              </p>
            </div>
          </div>

          <p class="text-[11px] text-text-muted leading-relaxed">
            اكتب أقل سعر بيع بدون كسور ليحسب النظام النسبة تلقائياً، أو أدخل النسبة لمشاهدة المبلغ
            المقابل لها فوراً. يُستخدم في فواتير المبيعات والمشتريات ورادار الهوامش.
          </p>

          <!-- تنبيه فوري عند تعارض التقريب أو ارتفاع الحد الأدنى عن سعر البيع المعتمد -->
          <div
            v-if="isMinPriceAboveSellingPrice"
            class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-warning/10 border border-warning/35 text-xs text-warning font-semibold"
          >
            <span>
              تنبيه: سعر البيع الحالي ({{ formatDisplayNumber(baseUnitPrice) }}) أقل من الحد الأدنى
              ({{ formatDisplayNumber(effectiveMinPrice) }} —
              {{ formatDisplayNumber(props.formState.min_margin_percentage) }}%).
            </span>
            <button
              type="button"
              @click="matchMinPriceToSellingPrice"
              class="shrink-0 px-2.5 py-1 rounded-lg bg-warning text-white font-bold text-[11px] hover:opacity-90 transition-opacity cursor-pointer"
            >
              ضبط الحد الأدنى على {{ formatDisplayNumber(baseUnitPrice) }}
            </button>
          </div>
        </div>
      </div>

      <!-- 5. الباركود السريع المباشر للوحدة الأساسية -->
      <div class="p-3.5 bg-surface-ground/30 rounded-xl border border-surface-border space-y-2">
        <div class="flex items-center justify-between">
          <label
            for="quick-barcode-input"
            class="text-xs font-semibold text-text-muted tracking-wide flex items-center gap-1.5"
          >
            <span>🏷️</span>
            <span>الباركود السريع (يدعم الإسكانر مباشرة)</span>
          </label>
          <span
            v-if="baseUnitBarcodes.length > 0"
            class="text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20"
          >
            {{ baseUnitBarcodes.length }} مسجل
          </span>
        </div>

        <div class="flex items-center gap-2">
          <div class="relative flex-1">
            <input
              id="quick-barcode-input"
              v-model="quickBarcode"
              @keydown.enter.prevent="handleQuickBarcodeAdd"
              type="text"
              :disabled="!props.formState.base_unit_id"
              placeholder="امسح الباركود بالإسكانر أو اكتب الرقم واضغط Enter..."
              class="block w-full h-10 pr-3 pl-16 border border-surface-border/90 rounded-lg bg-surface-ground/75 dark:bg-surface-ground/90 text-text-primary placeholder:text-text-muted/60 placeholder:font-normal text-sm font-mono font-bold shadow-inner outline-none hover:border-primary/50 focus:bg-surface-section focus:ring-2 focus:ring-primary/20 focus:border-primary focus:shadow-sm transition-all disabled:opacity-50 disabled:bg-surface-ground"
            />
            <span
              class="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-text-muted bg-surface-section px-1.5 py-0.5 rounded border border-surface-border pointer-events-none select-none"
            >
              Enter ↩
            </span>
          </div>

          <AppButton
            type="button"
            variant="secondary"
            size="sm"
            class="h-10 px-3.5 shrink-0"
            :disabled="!quickBarcode.trim() || !props.formState.base_unit_id"
            @click="handleQuickBarcodeAdd"
          >
            + إضافة
          </AppButton>
        </div>

        <!-- وسوم الباركودات المسجلة للوحدة الأساسية -->
        <div v-if="baseUnitBarcodes.length > 0" class="flex flex-wrap gap-1.5 pt-1">
          <span
            v-for="(bc, bIdx) in baseUnitBarcodes"
            :key="bIdx"
            class="inline-flex items-center gap-2 px-2.5 py-1 bg-surface-section text-text-primary font-mono text-xs font-bold rounded-md border border-surface-border shadow-2xs"
          >
            <span>{{ bc }}</span>
            <button
              type="button"
              @click="removeQuickBarcode(bIdx)"
              class="text-text-muted hover:text-danger text-xs font-bold cursor-pointer"
              title="إزالة هذا الباركود"
            >
              ✕
            </button>
          </span>
        </div>
      </div>

      <!-- 6. التحكم في التشغيلات وتاريخ الصلاحية -->
      <!-- أ. مفتاح تتبع التشغيلات (يظهر فقط عند تفعيل نظام الباتشات وللأصناف المخزنية غير التجميعية) -->
      <div v-if="canConfigureBatches" class="space-y-2">
        <div
          class="flex items-center justify-between gap-3 p-3.5 bg-surface-ground/40 border rounded-xl transition-all"
          :class="
            props.formState.track_batches
              ? 'border-info/40 bg-info/5'
              : 'border-surface-border hover:border-primary/40'
          "
        >
          <div class="space-y-1 flex-1">
            <div class="flex items-center gap-2 flex-wrap">
              <label
                @click="toggleTrackBatches"
                class="text-xs font-bold text-text-primary cursor-pointer select-none"
              >
                تتبع التشغيلات وتواريخ الصلاحية (Batches)
              </label>
              <span
                class="text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors"
                :class="
                  props.formState.track_batches
                    ? 'bg-info/15 text-info border-info/30'
                    : 'bg-surface-section text-text-muted border-surface-border'
                "
              >
                {{
                  props.formState.track_batches ? 'مفعّل — خاضع للتشغيلات' : 'معطّل — بدون تشغيلة'
                }}
              </span>
            </div>
            <p class="text-[11px] text-text-muted leading-relaxed">
              اتركه مفعّلاً للأدوية والمستلزمات ذات الصلاحية، وعطّله للأجهزة الطبية والأصناف المعمرة
              التي لا تتطلب رقم تشغيلة.
            </p>
          </div>

          <button
            type="button"
            dir="ltr"
            role="switch"
            :aria-checked="!!props.formState.track_batches"
            @click="toggleTrackBatches"
            :class="
              props.formState.track_batches ? 'bg-primary' : 'bg-surface-border dark:bg-slate-700'
            "
            class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-2xs"
          >
            <span
              :class="props.formState.track_batches ? 'translate-x-5' : 'translate-x-0'"
              class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
            />
          </button>
        </div>

        <div v-if="validationErrors && validationErrors.track_batches" class="space-y-0.5 pr-1">
          <p
            v-for="(err, i) in validationErrors.track_batches"
            :key="i"
            class="text-danger text-xs font-bold"
          >
            {{ err }}
          </p>
        </div>

        <!-- مؤشر معلوماتي للقراءة فقط بدل الإدخال اليدوي للصلاحية عندما يكون الصنف خاضعاً للتشغيلات -->
        <div
          v-if="isBatchTrackedItem"
          class="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface-ground/50 border border-dashed border-surface-border text-xs"
        >
          <span class="text-text-secondary font-medium">
            {{
              isEditMode && formattedReadOnlyExpiry
                ? 'أقرب تاريخ صلاحية نشط في المخزون (يُحدّث تلقائياً من التشغيلات):'
                : 'تُدار أرقام التشغيلات وتواريخ الصلاحية لهذا الصنف تلقائياً عبر فواتير المشتريات وحركات المخزون.'
            }}
          </span>
          <span
            v-if="isEditMode && formattedReadOnlyExpiry"
            class="px-2.5 py-0.5 rounded-md bg-info/10 text-info border border-info/25 font-mono font-bold"
          >
            {{ formattedReadOnlyExpiry }}
          </span>
        </div>
      </div>

      <!-- ب. تاريخ انتهاء الصلاحية اليدوي (للعملاء القدامى أو للأصناف غير الخاضعة للتشغيلات) -->
      <div v-if="!isBatchTrackedItem">
        <label
          for="expiry-date"
          class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
        >
          تاريخ انتهاء الصلاحية (اختياري)
        </label>
        <AppInput
          id="expiry-date"
          :model-value="props.formState.expiry_date"
          @update:model-value="(val) => updateField('expiry_date', val)"
          type="date"
          input-class="h-10"
        />
        <div v-if="validationErrors && validationErrors.expiry_date" class="mt-1 space-y-0.5">
          <p
            v-for="(err, i) in validationErrors.expiry_date"
            :key="i"
            class="text-danger text-xs font-bold"
          >
            {{ err }}
          </p>
        </div>
      </div>
    </div>
  </AppCard>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useItemStore } from '@/stores/itemStore'
import { useUnitStore } from '@/stores/unitStore'
import { useCategoryStore } from '@/stores/categoryStore'
import { useCurrencyStore } from '@/stores/currencyStore'
import { useSettingStore } from '@/stores/settingStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import { isUnpricedCategory } from '@/utils/priceCategories'

const props = defineProps({
  formState: { type: Object, required: true },
})

const emit = defineEmits(['update:formState', 'clear-error'])

const route = useRoute()
const itemStore = useItemStore()
const unitStore = useUnitStore()
const categoryStore = useCategoryStore()
const currencyStore = useCurrencyStore()
const settingStore = useSettingStore()
const toast = useToast()

const { validationErrors } = storeToRefs(itemStore)
const isEditMode = computed(() => !!route.params.id)
const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
const canConfigureBatches = computed(
  () =>
    isBatchesEnabled.value &&
    props.formState.item_type === 'product' &&
    !props.formState.is_composite,
)
const isBatchTrackedItem = computed(
  () => canConfigureBatches.value && Boolean(props.formState.track_batches),
)
const formattedReadOnlyExpiry = computed(() =>
  props.formState.expiry_date ? String(props.formState.expiry_date).substring(0, 10) : '',
)

const quickBarcode = ref('')
const customExchangeRate = ref(null)
const minPriceOverride = ref(null)

const pricingPolicies = computed(() => {
  const options = [
    { id: 'manual', name: 'تسعير يدوي مستقل' },
    { id: 'auto_indexed', name: 'تلقائي مرتبط بسعر الصرف' },
  ]
  if (props.formState.pricing_policy === 'phased') {
    options.push({ id: 'phased', name: 'تسعير مرحلي / شرائح (قديم)' })
  }
  return options
})

const roundingRules = [
  { id: 'none', name: 'بدون تقريب (الكسور المباشرة)' },
  { id: 'nearest_50', name: 'لأقرب 50 جنيه' },
  { id: 'nearest_100', name: 'لأقرب 100 جنيه' },
  { id: 'nearest_500', name: 'لأقرب 500 جنيه' },
  { id: 'psychological_90', name: 'تقريب نفسي (ينتهي بـ 90)' },
  { id: 'psychological_900', name: 'تقريب نفسي (ينتهي بـ 900)' },
]

// تفريغ حقل الباركود والسعر الأدنى المؤقت تلقائياً عند تصفير اسم الصنف للصنف الجديد
watch(
  () => props.formState.name,
  (newVal) => {
    if (!newVal) {
      quickBarcode.value = ''
      minPriceOverride.value = null
    }
  },
)

// تفريغ حقل الباركود عند تصفير الوحدة
watch(
  () => props.formState.base_unit_id,
  (newVal) => {
    if (!newVal) {
      quickBarcode.value = ''
      minPriceOverride.value = null
    }
  },
)

const categoryOptions = computed(() => {
  return categoryStore.categories.map((cat) => ({
    id: cat.id,
    name: cat.full_path || cat.indent_name || cat.name,
  }))
})

// عرض اسم العملة باللغة العربية بوضوح تام دون رموز إنجليزية
const currencyOptions = computed(() => {
  return currencyStore.currencies.map((curr) => ({
    id: curr.id,
    name: curr.name,
  }))
})

const selectedCurrencyInfo = computed(() => {
  if (!props.formState.purchase_currency_id) return null
  const curr = currencyStore.currencies.find((c) => c.id === props.formState.purchase_currency_id)
  if (!curr) return null

  const defaultRate =
    curr.latest_exchange_rate?.rate ||
    curr.latestExchangeRate?.rate ||
    curr.exchange_rate ||
    curr.rate ||
    1

  return {
    id: curr.id,
    name: curr.name,
    code: curr.code,
    default_rate: Number(defaultRate),
  }
})

const isForeignCurrency = computed(() => {
  return !!selectedCurrencyInfo.value
})

const selectedCurrencyMissingRate = computed(() => {
  if (!props.formState.purchase_currency_id) return false
  const curr = currencyStore.currencies.find((c) => c.id === props.formState.purchase_currency_id)
  if (!curr) return false
  return !(
    curr.latest_exchange_rate?.rate ||
    curr.latestExchangeRate?.rate ||
    curr.exchange_rate ||
    curr.rate
  )
})

const activeExchangeRate = computed(() => {
  if (customExchangeRate.value !== null && customExchangeRate.value > 0) {
    return customExchangeRate.value
  }
  return selectedCurrencyInfo.value?.default_rate || 1
})

const baseUnitName = computed(() => {
  if (!props.formState.base_unit_id) return ''
  const u = unitStore.units.find((x) => x.id === props.formState.base_unit_id)
  return u ? u.name : 'قاعدة الجرد'
})

const baseUnitCost = computed(() => {
  return props.formState.units?.[0]?.cost ?? 0
})

const baseUnitForeignCost = computed(() => {
  return props.formState.units?.[0]?.foreign_cost ?? 0
})

const baseUnitPrice = computed(() => {
  return props.formState.units?.[0]?.price ?? 0
})

const calculatedMinPrice = computed(() => {
  const cost = Number(baseUnitCost.value) || 0
  const minMargin = Number(props.formState.min_margin_percentage) || 0
  if (cost <= 0 || minMargin <= 0) return 0
  return Number((cost * (1 + minMargin / 100)).toFixed(2))
})

const displayedMinPrice = computed(() => {
  if (minPriceOverride.value !== null) {
    return minPriceOverride.value
  }
  return calculatedMinPrice.value
})

const effectiveMinPrice = computed(() => {
  if (minPriceOverride.value !== null) {
    return Number(minPriceOverride.value) || 0
  }
  return calculatedMinPrice.value
})

const isMinPriceAboveSellingPrice = computed(() => {
  const cost = Number(baseUnitCost.value) || 0
  const price = Number(baseUnitPrice.value) || 0
  const minMargin = Number(props.formState.min_margin_percentage) || 0
  if (cost <= 0 || price <= 0 || minMargin <= 0) return false
  return effectiveMinPrice.value - price > 0.009
})

const formatDisplayNumber = (value) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num)
}

const baseUnitBarcodes = computed(() => {
  return props.formState.units?.[0]?.barcodes || []
})

const applyRounding = (price, rule = 'none') => {
  if (!price || price <= 0) return 0

  switch (rule) {
    case 'nearest_50':
      return Math.round(price / 50) * 50
    case 'nearest_100':
      return Math.round(price / 100) * 100
    case 'nearest_500':
      return Math.round(price / 500) * 500
    case 'psychological_90': {
      const base = 100
      const ending = 90
      if (price <= ending) return ending
      const remainder = price % base
      const baseFloor = Math.floor(price / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    case 'psychological_900': {
      const base = 1000
      const ending = 900
      if (price <= ending) return ending
      const remainder = price % base
      const baseFloor = Math.floor(price / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    default:
      return Number(price.toFixed(2))
  }
}

const updatePricesArray = (pricesList, newPrice, roundingRule) => {
  if (!pricesList || pricesList.length === 0) return []
  return pricesList.map((pr) => {
    // فئة لم يُكتب لها سعر في هذا الصنف تبقى فارغة ولا تُملأ تلقائياً
    if (isUnpricedCategory(pr)) return pr
    const discount = Number(pr.discount_percentage || 0)
    const discountedPrice = newPrice * (1 - discount / 100)
    return {
      ...pr,
      price: applyRounding(discountedPrice, roundingRule),
    }
  })
}

/**
 * 1. إدخال التكلفة بالعملة الأجنبية -> احتساب التكلفة المحلية وسعر البيع آلياً
 */
const handleForeignCostInput = (foreignVal) => {
  if (!props.formState.units || props.formState.units.length === 0) return
  minPriceOverride.value = null

  const fCost = foreignVal !== null && foreignVal !== undefined ? Number(foreignVal) : 0
  const rate = activeExchangeRate.value
  const localCost = Number((fCost * rate).toFixed(2))
  const margin = Number(props.formState.profit_margin || 0)
  const rule = props.formState.rounding_rule || 'none'
  const rawPrice = localCost * (1 + margin / 100)
  const basePrice = applyRounding(rawPrice, rule)

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units))
  clonedUnits[0].foreign_cost = fCost
  clonedUnits[0].cost = localCost
  clonedUnits[0].price = basePrice
  clonedUnits[0].prices = updatePricesArray(clonedUnits[0].prices, basePrice, rule)

  for (let i = 1; i < clonedUnits.length; i++) {
    const factor = Number(clonedUnits[i].conversion_factor || 1)
    const unitForeign = Number((fCost * factor).toFixed(4))
    const unitCost = Number((localCost * factor).toFixed(2))
    const unitPrice = applyRounding(basePrice * factor, rule)

    clonedUnits[i].foreign_cost = unitForeign
    clonedUnits[i].cost = unitCost
    clonedUnits[i].price = unitPrice
    clonedUnits[i].prices = updatePricesArray(clonedUnits[i].prices, unitPrice, rule)
  }

  emit('update:formState', {
    ...props.formState,
    units: clonedUnits,
  })
}

/**
 * 2. إدخال التكلفة المحلية -> احتساب التكلفة الأجنبية وسعر البيع آلياً
 */
const handleLocalCostInput = (localVal) => {
  if (!props.formState.units || props.formState.units.length === 0) return
  minPriceOverride.value = null

  const lCost = localVal !== null && localVal !== undefined ? Number(localVal) : 0
  const rate = activeExchangeRate.value
  const fCost = isForeignCurrency.value && rate > 0 ? Number((lCost / rate).toFixed(4)) : null
  const margin = Number(props.formState.profit_margin || 0)
  const rule = props.formState.rounding_rule || 'none'
  const rawPrice = lCost * (1 + margin / 100)
  const basePrice = applyRounding(rawPrice, rule)

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units))
  clonedUnits[0].cost = lCost
  clonedUnits[0].foreign_cost = fCost
  clonedUnits[0].price = basePrice
  clonedUnits[0].prices = updatePricesArray(clonedUnits[0].prices, basePrice, rule)

  for (let i = 1; i < clonedUnits.length; i++) {
    const factor = Number(clonedUnits[i].conversion_factor || 1)
    const unitCost = Number((lCost * factor).toFixed(2))
    const unitForeign = fCost !== null ? Number((fCost * factor).toFixed(4)) : null
    const unitPrice = applyRounding(basePrice * factor, rule)

    clonedUnits[i].cost = unitCost
    clonedUnits[i].foreign_cost = unitForeign
    clonedUnits[i].price = unitPrice
    clonedUnits[i].prices = updatePricesArray(clonedUnits[i].prices, unitPrice, rule)
  }

  emit('update:formState', {
    ...props.formState,
    units: clonedUnits,
  })
}

/**
 * 3. تحديث هامش الربح -> إعادة احتساب أسعار البيع
 */
const updateProfitMargin = (marginVal) => {
  emit('clear-error', 'profit_margin')
  const margin = Number(marginVal || 0)
  const rule = props.formState.rounding_rule || 'none'

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units || []))
  if (clonedUnits.length > 0) {
    const baseCost = Number(clonedUnits[0].cost || 0)
    const rawPrice = baseCost * (1 + margin / 100)
    const basePrice = applyRounding(rawPrice, rule)

    clonedUnits[0].price = basePrice
    clonedUnits[0].prices = updatePricesArray(clonedUnits[0].prices, basePrice, rule)

    for (let i = 1; i < clonedUnits.length; i++) {
      const factor = Number(clonedUnits[i].conversion_factor || 1)
      const unitPrice = applyRounding(basePrice * factor, rule)
      clonedUnits[i].price = unitPrice
      clonedUnits[i].prices = updatePricesArray(clonedUnits[i].prices, unitPrice, rule)
    }
  }

  emit('update:formState', {
    ...props.formState,
    profit_margin: margin,
    units: clonedUnits,
  })
}

/**
 * 4. تعديل سعر بيع الجمهور المباشر -> احتساب هامش الربح تلقائياً
 */
const handleDirectPriceInput = (priceVal) => {
  if (!props.formState.units || props.formState.units.length === 0) return

  const pVal = priceVal !== null && priceVal !== undefined ? Number(priceVal) : 0
  const rule = props.formState.rounding_rule || 'none'
  const currentCost = Number(props.formState.units[0].cost || 0)

  let calculatedMargin = Number(props.formState.profit_margin || 0)
  if (currentCost > 0) {
    calculatedMargin = Number((((pVal - currentCost) / currentCost) * 100).toFixed(2))
  }

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units))
  clonedUnits[0].price = pVal
  clonedUnits[0].prices = updatePricesArray(clonedUnits[0].prices, pVal, rule)

  for (let i = 1; i < clonedUnits.length; i++) {
    const factor = Number(clonedUnits[i].conversion_factor || 1)
    const unitPrice = applyRounding(pVal * factor, rule)
    clonedUnits[i].price = unitPrice
    clonedUnits[i].prices = updatePricesArray(clonedUnits[i].prices, unitPrice, rule)
  }

  emit('update:formState', {
    ...props.formState,
    profit_margin: calculatedMargin,
    units: clonedUnits,
  })
}

/**
 * 4.5. إدارة قاعدة التقريب السعري والحد الأدنى التبادلي (أقل هامش % ⇄ أقل سعر بيع)
 */
const handleRoundingRuleChange = (ruleValue) => {
  emit('clear-error', 'rounding_rule')

  const rule = ruleValue || 'none'
  const margin = Number(props.formState.profit_margin || 0)

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units || []))

  if (clonedUnits.length > 0) {
    const baseCost = Number(clonedUnits[0].cost || 0)
    const rawBasePrice = baseCost * (1 + margin / 100)
    const basePrice = applyRounding(rawBasePrice, rule)

    clonedUnits[0].price = basePrice
    clonedUnits[0].prices = updatePricesArray(clonedUnits[0].prices, basePrice, rule)

    for (let i = 1; i < clonedUnits.length; i++) {
      const factor = Number(clonedUnits[i].conversion_factor || 1)
      const unitPrice = applyRounding(basePrice * factor, rule)
      clonedUnits[i].price = unitPrice
      clonedUnits[i].prices = updatePricesArray(clonedUnits[i].prices, unitPrice, rule)
    }
  }

  emit('update:formState', {
    ...props.formState,
    rounding_rule: rule,
    units: clonedUnits,
  })
}

const handleMinMarginInput = (val) => {
  emit('clear-error', 'min_margin_percentage')
  minPriceOverride.value = null
  const numericVal = val !== '' && val !== null && val !== undefined ? Math.max(0, Number(val)) : 0
  emit('update:formState', {
    ...props.formState,
    min_margin_percentage: Number.isFinite(numericVal) ? numericVal : 0,
  })
}

const handleMinPriceInput = (priceVal) => {
  emit('clear-error', 'min_margin_percentage')
  const cost = Number(baseUnitCost.value) || 0
  if (cost <= 0) return

  const pVal =
    priceVal !== null && priceVal !== undefined && priceVal !== '' ? Number(priceVal) : 0
  if (!Number.isFinite(pVal) || pVal <= 0) {
    minPriceOverride.value = null
    emit('update:formState', {
      ...props.formState,
      min_margin_percentage: 0,
    })
    return
  }

  minPriceOverride.value = pVal
  const computedMargin = pVal > cost ? Number((((pVal - cost) / cost) * 100).toFixed(2)) : 0
  emit('update:formState', {
    ...props.formState,
    min_margin_percentage: computedMargin,
  })
}

const matchMinPriceToSellingPrice = () => {
  const price = Number(baseUnitPrice.value) || 0
  if (price > 0) {
    handleMinPriceInput(price)
  }
}

/**
 * 5. ضبط سعر الصرف المخصص للصنف (يبقى ثابتاً في الذاكرة لتسهيل إدخال الأصناف التالية)
 */
const handleRateAdjustment = (newRate) => {
  const rate = Number(newRate > 0 ? newRate : 1)
  customExchangeRate.value = rate

  if (baseUnitForeignCost.value > 0) {
    handleForeignCostInput(baseUnitForeignCost.value)
  }
}

/**
 * 6. تغيير العملة المرجعية
 */
const handleCurrencyChange = (currId) => {
  emit('clear-error', 'purchase_currency_id')
  customExchangeRate.value = null

  const newCurr = currencyStore.currencies.find((c) => c.id === currId)
  const rate = Number(
    newCurr?.latest_exchange_rate?.rate ||
      newCurr?.latestExchangeRate?.rate ||
      newCurr?.exchange_rate ||
      newCurr?.rate ||
      1,
  )

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units || []))
  if (clonedUnits.length > 0) {
    for (let unit of clonedUnits) {
      unit.foreign_cost =
        currId && rate > 0 ? Number((Number(unit.cost || 0) / rate).toFixed(4)) : null
    }
  }

  emit('update:formState', {
    ...props.formState,
    purchase_currency_id: currId,
    units: clonedUnits,
  })
}

/**
 * 7. تغيير الوحدة الأساسية وتأسيس جدول الوحدات
 */
const handleBaseUnitChange = (unitId) => {
  emit('clear-error', 'base_unit_id')
  minPriceOverride.value = null

  let updatedUnits = []
  if (unitId) {
    const defaultPrices = itemStore.priceLists.map((pl) => ({
      price_list_id: pl.id,
      price_list_name: pl.name,
      discount_percentage: 0,
      price: 0,
    }))

    updatedUnits = [
      {
        unit_id: unitId,
        conversion_factor: 1,
        cost: 0,
        foreign_cost: null,
        price: 0,
        barcodes: [],
        prices: defaultPrices,
      },
    ]
  }

  emit('update:formState', {
    ...props.formState,
    base_unit_id: unitId,
    units: updatedUnits,
  })
}

/**
 * 8. إدارة الباركود السريع
 */
const handleQuickBarcodeAdd = () => {
  const code = quickBarcode.value.trim()
  if (!code) return

  if (!props.formState.units || props.formState.units.length === 0) {
    toast.warning('يرجى اختيار الوحدة الأساسية أولاً.')
    return
  }

  const currentBarcodes = props.formState.units[0].barcodes || []
  if (currentBarcodes.includes(code)) {
    toast.warning('هذا الباركود مدرج مسبقاً للوحدة الأساسية.')
    quickBarcode.value = ''
    return
  }

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units))
  clonedUnits[0].barcodes = [...currentBarcodes, code]

  emit('update:formState', {
    ...props.formState,
    units: clonedUnits,
  })

  quickBarcode.value = ''
}

const removeQuickBarcode = (index) => {
  if (!props.formState.units || props.formState.units.length === 0) return

  let clonedUnits = JSON.parse(JSON.stringify(props.formState.units))
  clonedUnits[0].barcodes = (clonedUnits[0].barcodes || []).filter((_, i) => i !== index)

  emit('update:formState', {
    ...props.formState,
    units: clonedUnits,
  })
}

/**
 * 9. تبديل حالة تتبع التشغيلات للصنف مع تصفير الصلاحية اليدوية عند التفعيل في وضع الإنشاء
 */
const toggleTrackBatches = () => {
  const nextVal = !props.formState.track_batches
  emit('clear-error', 'track_batches')

  const nextState = {
    ...props.formState,
    track_batches: nextVal,
  }

  if (nextVal && !isEditMode.value) {
    nextState.expiry_date = null
  }

  emit('update:formState', nextState)
}

const updateField = (field, value) => {
  emit('clear-error', field)
  emit('update:formState', {
    ...props.formState,
    [field]: value,
  })
}
</script>
