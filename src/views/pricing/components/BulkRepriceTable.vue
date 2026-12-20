<!-- src/views/pricing/components/BulkRepriceTable.vue -->
<template>
  <AppCard class="!p-0 overflow-hidden" dir="rtl">
    <!-- الترويسة وشريط البحث والملخص الذكي -->
    <div class="p-4 border-b border-surface-border space-y-3 text-right">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 class="text-lg font-bold text-text-primary">معاينة نتائج التسعير الجماعي</h2>
          <p class="text-xs text-text-muted mt-0.5">
            راجع الأسعار المقترحة وحدد الوحدات التي تريد تطبيقها. يمكنك تعديل الهامش أو السعر مباشرة
            قبل الاعتماد.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex items-center gap-2 text-xs text-text-muted">
            <span>عرض:</span>
            <select
              v-model.number="perPage"
              @change="currentPage = 1"
              class="bg-surface-ground border border-surface-border rounded-lg px-2 py-1 text-text-primary font-medium focus:outline-none focus:border-primary cursor-pointer"
            >
              <option :value="10" class="bg-surface-section text-text-primary">10</option>
              <option :value="20" class="bg-surface-section text-text-primary">20</option>
              <option :value="50" class="bg-surface-section text-text-primary">50</option>
              <option :value="100" class="bg-surface-section text-text-primary">100</option>
            </select>
          </div>

          <div
            class="text-xs bg-primary/10 text-primary px-3 py-1.5 rounded-lg border border-primary/25 font-bold"
          >
            محدد للتطبيق: {{ selectedCount }} / {{ editableItems.length }}
          </div>
        </div>
      </div>

      <!-- شريط تنبيهات الاستبعاد الذكي (لمنع الارتباك وخلط العملات) -->
      <div
        v-if="
          previewMeta &&
          (previewMeta.excluded_other_currency_items > 0 ||
            previewMeta.excluded_no_foreign_cost_items > 0 ||
            previewMeta.excluded_by_policy_items > 0 ||
            previewMeta.excluded_zero_cost_units > 0)
        "
        class="flex flex-wrap items-center gap-2 text-[11px]"
      >
        <span
          v-if="previewMeta.excluded_other_currency_items > 0"
          class="px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border text-text-secondary"
        >
          مستبعد (عملة أخرى): <strong>{{ previewMeta.excluded_other_currency_items }}</strong> صنف
        </span>
        <span
          v-if="previewMeta.excluded_no_foreign_cost_items > 0"
          class="px-2.5 py-1 rounded-lg bg-warning/10 border border-warning/30 text-warning font-semibold flex items-center gap-2"
        >
          <span>
            مستبعد (بدون تكلفة أجنبية):
            <strong>{{ previewMeta.excluded_no_foreign_cost_items }}</strong> صنف
          </span>
          <button
            type="button"
            @click="$emit('go-foreign-cost')"
            class="underline font-bold hover:opacity-80 cursor-pointer"
          >
            تثبيت تكلفتها
          </button>
        </span>
        <span
          v-if="previewMeta.excluded_by_policy_items > 0"
          class="px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border text-text-secondary"
        >
          مستبعد (فلتر السياسة): <strong>{{ previewMeta.excluded_by_policy_items }}</strong> صنف
        </span>
        <span
          v-if="previewMeta.excluded_zero_cost_units > 0"
          class="px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border text-text-secondary"
        >
          بدون تكلفة محلية (لم يُعدّل سعرها):
          <strong>{{ previewMeta.excluded_zero_cost_units }}</strong> وحدة
        </span>
      </div>

      <!-- شريط البحث والفلاتر السريعة وتحديد الكل -->
      <div class="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div class="w-full md:w-72">
          <AppInput
            id="reprice-table-search"
            v-model="searchQuery"
            placeholder="بحث سريع باسم الصنف أو التصنيف..."
            input-class="!py-1.5 text-xs"
            @input="currentPage = 1"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            @click="rowFilter = 'all'; currentPage = 1"
            :class="[
              'px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors',
              rowFilter === 'all'
                ? 'bg-primary text-white border-primary'
                : 'bg-surface-ground text-text-secondary border-surface-border hover:bg-surface-section',
            ]"
          >
            الكل ({{ editableItems.length }})
          </button>
          <button
            type="button"
            @click="rowFilter = 'changed'; currentPage = 1"
            :class="[
              'px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors',
              rowFilter === 'changed'
                ? 'bg-primary text-white border-primary'
                : 'bg-surface-ground text-text-secondary border-surface-border hover:bg-surface-section',
            ]"
          >
            المتغيرة فقط ({{ changedRowsCount }})
          </button>
          <button
            type="button"
            @click="rowFilter = 'risk'; currentPage = 1"
            :class="[
              'px-2.5 py-1 rounded-lg border font-semibold cursor-pointer transition-colors',
              rowFilter === 'risk'
                ? 'bg-danger text-white border-danger'
                : 'bg-danger/10 text-danger border-danger/30 hover:bg-danger/20',
            ]"
          >
            تحت الحد / خاسرة ({{ riskRowsCount }})
          </button>

          <label
            class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border cursor-pointer select-none"
          >
            <input
              type="checkbox"
              :checked="allFilteredSelected"
              @change="toggleSelectAllFiltered($event.target.checked)"
              class="w-3.5 h-3.5 rounded text-primary focus:ring-primary cursor-pointer"
            />
            <span class="font-semibold text-text-primary">تحديد الظاهر</span>
          </label>
        </div>
      </div>
    </div>

    <AppTable
      :headers="tableHeaders"
      :items="paginatedItems"
      :is-loading="isLoading"
      :row-clickable="false"
    >
      <template #cell-select="{ item }">
        <div class="flex items-center justify-center">
          <input
            type="checkbox"
            v-model="item.selected"
            class="w-4 h-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
          />
        </div>
      </template>

      <template #cell-item_unit="{ item }">
        <div class="flex flex-col gap-1 py-1 text-right">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-bold text-text-primary text-sm leading-snug">{{
              item.item_name
            }}</span>
            <AppBadge v-if="isRowNegative(item)" variant="danger" size="xs">خاسر</AppBadge>
            <AppBadge v-else-if="isRowBelowMin(item)" variant="warning" size="xs">
              أقل من الحد ({{ formatNumber(item.min_margin_percentage) }}%)
            </AppBadge>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-xs text-text-muted">{{ item.category_name || 'عام' }}</span>
            <span class="text-text-muted text-[10px]">•</span>
            <span
              class="text-[11px] font-semibold px-2 py-0.5 rounded bg-surface-ground border border-surface-border text-text-secondary"
            >
              {{ item.unit_name }}
              <span
                v-if="item.conversion_factor > 1"
                class="text-[10px] text-primary mr-1 font-mono"
              >
                (معامل: {{ item.conversion_factor }})
              </span>
            </span>
          </div>
        </div>
      </template>

      <template #cell-cost_details="{ item }">
        <div class="flex flex-col gap-1 py-1 font-mono text-xs w-44 text-right">
          <div class="flex items-center justify-between gap-2">
            <span class="text-text-muted text-[11px]">الحالية:</span>
            <span class="text-text-secondary font-medium">{{
              formatNumber(item.current_cost)
            }}</span>
          </div>

          <div
            v-if="willUpdateCost && Math.abs(item.expected_cost - item.current_cost) > 0.009"
            class="flex items-center justify-between gap-2 text-success font-bold"
          >
            <span class="text-[11px]">الجديدة:</span>
            <span>{{ formatNumber(item.expected_cost) }}</span>
          </div>
          <div
            v-else-if="!willUpdateCost && Math.abs(item.expected_cost - item.current_cost) > 0.009"
            class="flex items-center justify-between gap-2 text-text-muted text-[10px]"
          >
            <span>الاستبدال:</span>
            <span>{{ formatNumber(item.expected_cost) }}</span>
          </div>

          <div
            v-if="item.reference_foreign_cost"
            class="flex items-center justify-between gap-2 text-text-muted text-[10px] border-t border-surface-border/60 pt-1 mt-0.5"
          >
            <span>المرجع:</span>
            <span class="font-semibold text-text-secondary">
              {{ formatNumber(item.reference_foreign_cost) }} {{ item.foreign_currency_code }}
            </span>
          </div>
        </div>
      </template>

      <!-- 3. هامش الربح وتتبع العائد (%) -->
      <template #cell-margin_details="{ item }">
        <div class="flex flex-col gap-1.5 py-1 w-36">
          <div class="relative flex items-center">
            <AppInput
              :id="`profit-margin-${item.item_id}-${item.item_unit_id}`"
              type="number"
              step="0.1"
              min="0"
              v-model="item.profit_margin"
              input-class="!py-1 pl-6 pr-2 text-xs text-center font-mono font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              @input="handleMarginChange(item)"
            />
            <span class="absolute left-2 text-xs text-text-muted font-bold pointer-events-none"
              >%</span
            >
          </div>

          <!-- مسار التغير في الهامش -->
          <div class="flex items-center justify-between gap-1 text-[11px] font-mono">
            <span
              :class="
                item.current_margin_percentage <= 0 && item.current_cost > 0
                  ? 'text-danger font-bold'
                  : 'text-text-muted'
              "
            >
              {{ formatNumber(item.current_margin_percentage) }}%
            </span>
            <span class="text-text-muted text-[10px]">&larr;</span>
            <span
              :class="[
                'font-bold px-1.5 py-0.5 rounded text-[10px] border',
                isRowNegative(item)
                  ? 'bg-danger/10 text-danger border-danger/30'
                  : item.expected_margin_percentage > item.current_margin_percentage
                    ? 'bg-success/10 text-success border-success/30'
                    : item.expected_margin_percentage < item.current_margin_percentage
                      ? 'bg-warning/10 text-warning border-warning/30'
                      : 'bg-surface-ground text-text-primary border-surface-border',
              ]"
            >
              {{ formatNumber(item.expected_margin_percentage) }}%
            </span>
          </div>

          <span
            v-if="
              Math.abs((Number(item.profit_margin) || 0) - (Number(item.item_profit_margin) || 0)) >
              0.01
            "
            class="text-[10px] text-warning font-mono"
          >
            الأصلي بالبطاقة: {{ formatNumber(item.item_profit_margin) }}%
          </span>
        </div>
      </template>

      <!-- 4. التسعير المقترح وفارق السعر -->
      <template #cell-price_details="{ item }">
        <div class="flex flex-col gap-1.5 py-1 w-44 text-right">
          <div>
            <AppCurrencyInput
              :id="`suggested-price-${item.item_id}-${item.item_unit_id}`"
              v-model="item.suggested_price"
              :precision="2"
              input-class="!py-1 text-xs font-bold text-primary"
              @update:model-value="handlePriceChange(item)"
            />
          </div>

          <div class="flex items-center justify-between gap-2 text-xs font-mono">
            <span class="text-text-muted text-[11px]">
              السابق:
              <span class="font-medium text-text-secondary">{{
                formatNumber(item.current_price)
              }}</span>
            </span>

            <span
              dir="ltr"
              :class="[
                'font-bold text-[11px]',
                item.suggested_price - item.current_price > 0
                  ? 'text-success'
                  : item.suggested_price - item.current_price < 0
                    ? 'text-danger'
                    : 'text-text-muted',
              ]"
            >
              {{ item.suggested_price - item.current_price > 0 ? '+' : ''
              }}{{ formatNumber(item.suggested_price - item.current_price) }}
            </span>
          </div>

          <span
            v-if="item.rounding_rule && item.rounding_rule !== 'none'"
            class="text-[10px] text-text-muted"
          >
            تقريب: {{ translateRoundingRule(item.rounding_rule) }}
          </span>
        </div>
      </template>
    </AppTable>

    <!-- الترقيم والصفحات -->
    <div
      v-if="filteredItems.length > 0"
      class="px-4 py-3 border-t border-surface-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted bg-surface-card"
    >
      <div>
        عرض من <span class="font-bold text-text-primary">{{ paginationFrom }}</span> إلى
        <span class="font-bold text-text-primary">{{ paginationTo }}</span> من إجمالي
        <span class="font-bold text-text-primary">{{ filteredItems.length }}</span> وحدة مطابقة
      </div>

      <div class="flex items-center gap-1">
        <button
          type="button"
          @click="currentPage = 1"
          :disabled="currentPage === 1"
          class="px-2.5 py-1 rounded border border-surface-border bg-surface-ground hover:bg-surface-section text-text-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          &laquo;
        </button>

        <button
          type="button"
          @click="currentPage--"
          :disabled="currentPage === 1"
          class="px-2.5 py-1 rounded border border-surface-border bg-surface-ground hover:bg-surface-section text-text-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          السابق
        </button>

        <div class="flex items-center gap-1 mx-1">
          <button
            v-for="page in visiblePages"
            :key="page"
            type="button"
            @click="currentPage = page"
            :class="[
              'w-7 h-7 rounded border font-bold text-xs flex items-center justify-center transition-colors cursor-pointer',
              currentPage === page
                ? 'bg-primary text-white border-primary'
                : 'border-surface-border bg-surface-ground hover:bg-surface-section text-text-secondary',
            ]"
          >
            {{ page }}
          </button>
        </div>

        <button
          type="button"
          @click="currentPage++"
          :disabled="currentPage === totalPages"
          class="px-2.5 py-1 rounded border border-surface-border bg-surface-ground hover:bg-surface-section text-text-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          التالي
        </button>

        <button
          type="button"
          @click="currentPage = totalPages"
          :disabled="currentPage === totalPages"
          class="px-2.5 py-1 rounded border border-surface-border bg-surface-ground hover:bg-surface-section text-text-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          &raquo;
        </button>
      </div>
    </div>

    <!-- شريط الإجراءات السفلي -->
    <div
      v-if="editableItems.length > 0"
      class="p-4 bg-surface-ground border-t border-surface-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
    >
      <div class="flex flex-col md:flex-row items-start md:items-center gap-4 flex-1">
        <div class="w-full md:w-80">
          <AppInput
            id="apply-notes"
            v-model="notes"
            placeholder="ملاحظات أو سبب التعديل (اختياري)..."
          />
        </div>
      </div>

      <div class="flex items-center gap-3 justify-end">
        <AppButton type="button" variant="secondary" @click="$emit('cancel')" :disabled="isSaving">
          إلغاء المعاينة
        </AppButton>

        <AppButton
          type="button"
          variant="success"
          @click="openConfirmModal"
          :disabled="isSaving || selectedCount === 0"
        >
          <span v-if="isSaving">جاري اعتماد وحفظ الأسعار...</span>
          <span v-else>مراجعة واعتماد ({{ selectedCount }})</span>
        </AppButton>
      </div>
    </div>

    <!-- بوابة الأمان: نافذة التأكيد النهائي قبل تعديل أسعار الأصناف -->
    <div
      v-if="isConfirmOpen"
      class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      @click.self="isConfirmOpen = false"
    >
      <div
        class="bg-surface-section rounded-2xl border border-surface-border shadow-2xl w-full max-w-lg p-6 space-y-4 text-right font-sans"
        dir="rtl"
      >
        <div class="flex justify-between items-center border-b border-surface-border pb-3">
          <div>
            <h3 class="text-base font-bold text-text-primary">تأكيد تطبيق التسعير الجماعي</h3>
            <p class="text-xs text-text-muted mt-0.5">
              راجع الملخص التالي جيداً قبل تحديث بيانات الأصناف في قاعدة البيانات
            </p>
          </div>
          <button
            type="button"
            @click="isConfirmOpen = false"
            class="text-text-muted hover:text-text-primary p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div
          class="p-3.5 rounded-xl bg-surface-ground border border-surface-border space-y-2 text-xs"
        >
          <div class="flex justify-between">
            <span class="text-text-muted">نطاق التصنيف:</span>
            <span class="font-bold text-text-primary">{{ scopeCategoryLabel }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-text-muted">معيار التحديث:</span>
            <span class="font-bold text-text-primary">{{ scopeCriterionLabel }}</span>
          </div>
          <div v-if="appliedCriteria.exchange_rate" class="flex justify-between">
            <span class="text-text-muted">العملة وسعر الصرف:</span>
            <span class="font-mono font-bold text-success">
              {{ scopeCurrencyLabel }} — {{ formatNumber(appliedCriteria.exchange_rate) }}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-text-muted">الأثر على التكلفة المحلية:</span>
            <span class="font-bold text-text-primary">
              {{ willUpdateCost ? 'تحديث التكلفة وسعر البيع معاً' : 'تحديث سعر البيع فقط' }}
            </span>
          </div>
          <div class="grid grid-cols-3 gap-2 pt-2 border-t border-surface-border/70 text-center">
            <div class="p-2 rounded-lg bg-surface-section border border-surface-border">
              <span class="text-[10px] text-text-muted block">وحدات محددة</span>
              <span class="font-mono font-bold text-primary text-sm">{{ selectedCount }}</span>
            </div>
            <div class="p-2 rounded-lg bg-success/10 border border-success/25">
              <span class="text-[10px] text-success block">زيادة سعر</span>
              <span class="font-mono font-bold text-success text-sm">{{
                confirmStats.increases
              }}</span>
            </div>
            <div class="p-2 rounded-lg bg-danger/10 border border-danger/25">
              <span class="text-[10px] text-danger block">خفض سعر</span>
              <span class="font-mono font-bold text-danger text-sm">{{
                confirmStats.decreases
              }}</span>
            </div>
          </div>
        </div>

        <!-- تحذير الهوامش الخاسرة أو الأقل من الحد الأدنى -->
        <div
          v-if="confirmStats.negative > 0 || confirmStats.belowMin > 0"
          class="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs leading-relaxed"
        >
          <strong>انتبه:</strong> ضمن الوحدات المحددة يوجد
          <span v-if="confirmStats.negative > 0">
            <strong>{{ confirmStats.negative }}</strong> وحدة بسعر بيع يساوي أو يقل عن التكلفة
          </span>
          <span v-if="confirmStats.negative > 0 && confirmStats.belowMin > 0"> و </span>
          <span v-if="confirmStats.belowMin > 0">
            <strong>{{ confirmStats.belowMin }}</strong> وحدة أقل من الحد الأدنى للهامش
          </span>
          .
        </div>

        <!-- تحذير استبدال هوامش بطاقات الأصناف أو تطمين بحمايتها -->
        <div
          v-if="appliedCriteria.update_item_margins"
          class="p-3 rounded-xl bg-warning/10 border border-warning/40 text-warning text-xs leading-relaxed"
        >
          <strong>تحذير هوامش الربح:</strong> سيتم استبدال هوامش الربح الفردية في بطاقات
          <strong>{{ confirmStats.itemsCount }}</strong> صنف بالهوامش الظاهرة في الجدول.
          <span class="block mt-1 opacity-90">
            (يمكنك استعادة الأسعار والهوامش السابقة لاحقاً عبر زر "تراجع" في الأرشيف).
          </span>
        </div>
        <div
          v-else
          class="p-3 rounded-xl bg-success/10 border border-success/30 text-success text-xs"
        >
          هوامش الربح الفردية المسجلة في بطاقات الأصناف ستبقى محفوظة كما هي دون تغيير.
        </div>

        <div class="flex justify-end items-center gap-3 pt-2 border-t border-surface-border">
          <AppButton
            type="button"
            variant="secondary"
            @click="isConfirmOpen = false"
            :disabled="isSaving"
          >
            العودة للمراجعة
          </AppButton>
          <AppButton type="button" variant="success" @click="confirmAndApply" :disabled="isSaving">
            <span v-if="isSaving">جاري التنفيذ...</span>
            <span v-else>تأكيد وحفظ الآن</span>
          </AppButton>
        </div>
      </div>
    </div>
  </AppCard>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppBadge from '@/components/ui/AppBadge.vue'

const props = defineProps({
  previewData: { type: Array, default: () => [] },
  previewMeta: { type: Object, default: null },
  isLoading: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
  appliedCriteria: {
    type: Object,
    default: () => ({
      category_id: null,
      criterion_type: 'exchange_rate',
      currency_id: null,
      exchange_rate: null,
      rounding_rule: 'none',
      update_cost: true,
      update_item_margins: false,
    }),
  },
  categories: { type: Array, default: () => [] },
  currencies: { type: Array, default: () => [] },
})

const emit = defineEmits(['apply', 'cancel', 'go-foreign-cost'])

const editableItems = ref([])
const notes = ref('')
const searchQuery = ref('')
const rowFilter = ref('all')
const isConfirmOpen = ref(false)

const currentPage = ref(1)
const perPage = ref(20)

const tableHeaders = [
  { key: 'select', label: 'تحديد', class: 'w-14 text-center' },
  { key: 'item_unit', label: 'الصنف والوحدة' },
  { key: 'cost_details', label: 'التكلفة (الحالية / المتوقعة)' },
  { key: 'margin_details', label: 'هامش الربح (%) والمقارنة' },
  { key: 'price_details', label: 'السعر المقترح وفارق السعر' },
]

const willUpdateCost = computed(() =>
  props.appliedCriteria?.criterion_type === 'target_margin'
    ? false
    : props.appliedCriteria?.update_cost !== false,
)

const isRowNegative = (item) => {
  const cost = Number(item.expected_cost ?? item.current_cost) || 0
  return cost > 0 && Number(item.expected_margin_percentage) <= 0
}

const isRowBelowMin = (item) => {
  const cost = Number(item.expected_cost ?? item.current_cost) || 0
  const minMargin = Number(item.min_margin_percentage) || 0
  return cost > 0 && minMargin > 0 && Number(item.expected_margin_percentage) < minMargin
}

const isRowChanged = (item) => {
  const priceChanged = Math.abs(Number(item.suggested_price) - Number(item.current_price)) > 0.009
  const costChanged =
    willUpdateCost.value && Math.abs(Number(item.expected_cost) - Number(item.current_cost)) > 0.009
  const marginChanged =
    Boolean(props.appliedCriteria?.update_item_margins) &&
    Math.abs((Number(item.profit_margin) || 0) - (Number(item.item_profit_margin) || 0)) > 0.009
  return priceChanged || costChanged || marginChanged
}

watch(
  () => props.previewData,
  (newData) => {
    editableItems.value = (newData || []).map((row) => {
      const priceDiff = Math.abs(Number(row.suggested_price) - Number(row.current_price)) > 0.009
      const costDiff =
        willUpdateCost.value &&
        Math.abs(Number(row.expected_cost ?? row.current_cost) - Number(row.current_cost)) > 0.009
      const marginDiff =
        Boolean(props.appliedCriteria?.update_item_margins) &&
        Math.abs((Number(row.profit_margin) || 0) - (Number(row.item_profit_margin) || 0)) > 0.009

      return {
        ...row,
        selected: priceDiff || costDiff || marginDiff,
        suggested_price: Number(row.suggested_price) || 0,
        expected_cost:
          row.expected_cost !== undefined && row.expected_cost !== null
            ? Number(row.expected_cost)
            : Number(row.current_cost) || 0,
        profit_margin:
          row.profit_margin !== undefined && row.profit_margin !== null
            ? Number(row.profit_margin)
            : Number(row.expected_margin_percentage) || 0,
        item_profit_margin: Number(row.item_profit_margin) || 0,
        min_margin_percentage: Number(row.min_margin_percentage) || 0,
        expected_margin_percentage: Number(row.expected_margin_percentage) || 0,
        current_margin_percentage: Number(row.current_margin_percentage) || 0,
        conversion_factor: Number(row.conversion_factor) || 1,
      }
    })
    searchQuery.value = ''
    rowFilter.value = 'all'
    currentPage.value = 1
  },
  { immediate: true, deep: true },
)

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return editableItems.value.filter((item) => {
    if (q) {
      const matchName = String(item.item_name || '').toLowerCase().includes(q)
      const matchCat = String(item.category_name || '').toLowerCase().includes(q)
      if (!matchName && !matchCat) return false
    }
    if (rowFilter.value === 'changed') return isRowChanged(item)
    if (rowFilter.value === 'risk') return isRowNegative(item) || isRowBelowMin(item)
    return true
  })
})

const changedRowsCount = computed(() => editableItems.value.filter(isRowChanged).length)
const riskRowsCount = computed(
  () => editableItems.value.filter((i) => isRowNegative(i) || isRowBelowMin(i)).length,
)
const selectedItems = computed(() => editableItems.value.filter((i) => i.selected))
const selectedCount = computed(() => selectedItems.value.length)

const allFilteredSelected = computed(() => {
  if (filteredItems.value.length === 0) return false
  return filteredItems.value.every((i) => i.selected)
})

const toggleSelectAllFiltered = (checked) => {
  filteredItems.value.forEach((item) => {
    item.selected = Boolean(checked)
  })
}

const totalPages = computed(() => {
  return Math.ceil(filteredItems.value.length / perPage.value) || 1
})

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * perPage.value
  const end = start + perPage.value
  return filteredItems.value.slice(start, end)
})

const paginationFrom = computed(() => {
  if (filteredItems.value.length === 0) return 0
  return (currentPage.value - 1) * perPage.value + 1
})

const paginationTo = computed(() => {
  const to = currentPage.value * perPage.value
  return to > filteredItems.value.length ? filteredItems.value.length : to
})

const visiblePages = computed(() => {
  const total = totalPages.value
  const current = currentPage.value
  const delta = 2

  let start = Math.max(1, current - delta)
  let end = Math.min(total, current + delta)

  if (end - start < 4) {
    if (start === 1) {
      end = Math.min(total, start + 4)
    } else if (end === total) {
      start = Math.max(1, end - 4)
    }
  }

  const pages = []
  for (let i = start; i <= end; i++) {
    pages.push(i)
  }
  return pages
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
      return Math.round(price * 100) / 100
  }
}

const translateRoundingRule = (rule) => {
  const map = {
    none: 'بدون تقريب',
    nearest_50: 'أقرب 50',
    nearest_100: 'أقرب 100',
    nearest_500: 'أقرب 500',
    psychological_90: 'نفسي (90)',
    psychological_900: 'نفسي (900)',
  }
  return map[rule] || rule
}

const handleMarginChange = (item) => {
  const cost = Number(item.expected_cost ?? item.current_cost) || 0
  const margin = Math.max(0, Number(item.profit_margin) || 0)

  if (cost > 0) {
    const calculatedPrice = cost * (1 + margin / 100)
    const roundedPrice = applyRounding(calculatedPrice, item.rounding_rule || 'none')
    item.suggested_price = roundedPrice
    item.expected_margin_percentage = Math.round(((roundedPrice - cost) / cost) * 10000) / 100
    item.selected = true
  }
}

const handlePriceChange = (item) => {
  const price = Number(item.suggested_price) || 0
  const cost = Number(item.expected_cost ?? item.current_cost) || 0

  if (cost > 0) {
    const margin = ((price - cost) / cost) * 100
    const roundedMargin = Math.round(margin * 100) / 100
    // إظهار الهامش الحقيقي (حتى لو سالب) في شارة المقارنة مع حماية حقل الإدخال من أخطاء 422
    item.expected_margin_percentage = roundedMargin
    item.profit_margin = Math.max(0, roundedMargin)
  } else {
    item.profit_margin = 0
    item.expected_margin_percentage = 0
  }
  item.selected = true
}

const scopeCategoryLabel = computed(() => {
  if (!props.appliedCriteria?.category_id) return 'جميع التصنيفات'
  const found = props.categories.find(
    (c) => Number(c.id) === Number(props.appliedCriteria.category_id),
  )
  return found ? found.full_path || found.name : 'تصنيف محدد'
})

const scopeCurrencyLabel = computed(() => {
  if (!props.appliedCriteria?.currency_id) return ''
  const found = props.currencies.find(
    (c) => Number(c.id) === Number(props.appliedCriteria.currency_id),
  )
  return found ? `${found.name} (${found.code})` : ''
})

const scopeCriterionLabel = computed(() => {
  const map = {
    exchange_rate: 'تحديث بناءً على سعر الصرف',
    percentage: 'تعديل تكلفة بنسبة تضخم',
    target_margin: 'هامش ربح مستهدف',
  }
  return map[props.appliedCriteria?.criterion_type] || 'تسعير جماعي'
})

const confirmStats = computed(() => {
  const itemIds = new Set()
  let increases = 0
  let decreases = 0
  let negative = 0
  let belowMin = 0

  selectedItems.value.forEach((item) => {
    itemIds.add(item.item_id)
    const diff = Number(item.suggested_price) - Number(item.current_price)
    if (diff > 0.009) increases++
    else if (diff < -0.009) decreases++
    if (isRowNegative(item)) negative++
    else if (isRowBelowMin(item)) belowMin++
  })

  return {
    itemsCount: itemIds.size,
    increases,
    decreases,
    negative,
    belowMin,
  }
})

const openConfirmModal = () => {
  if (selectedCount.value === 0) return
  isConfirmOpen.value = true
}

const confirmAndApply = () => {
  isConfirmOpen.value = false
  const payload = {
    currency_id: props.appliedCriteria?.currency_id
      ? Number(props.appliedCriteria.currency_id)
      : null,
    exchange_rate: props.appliedCriteria?.exchange_rate
      ? Number(props.appliedCriteria.exchange_rate)
      : null,
    change_type: props.appliedCriteria?.criterion_type || 'bulk_reprice',
    rounding_rule: props.appliedCriteria?.rounding_rule || 'none',
    update_cost: willUpdateCost.value,
    update_item_margins: Boolean(props.appliedCriteria?.update_item_margins),
    notes: notes.value ? notes.value.trim() : null,
    items: selectedItems.value.map((item) => ({
      item_id: Number(item.item_id),
      item_unit_id: Number(item.item_unit_id),
      old_price: Number(item.current_price),
      new_price: Number(item.suggested_price),
      old_cost: item.current_cost !== null ? Number(item.current_cost) : null,
      new_cost: willUpdateCost.value
        ? item.expected_cost !== null
          ? Number(item.expected_cost)
          : item.current_cost !== null
            ? Number(item.current_cost)
            : null
        : item.current_cost !== null
          ? Number(item.current_cost)
          : null,
      profit_margin:
        item.profit_margin !== undefined && item.profit_margin !== null
          ? Math.max(0, Number(item.profit_margin))
          : null,
      new_foreign_cost:
        item.reference_foreign_cost !== null ? Number(item.reference_foreign_cost) : null,
    })),
  }

  emit('apply', payload)
}

const formatNumber = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0.00'
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}
</script>
