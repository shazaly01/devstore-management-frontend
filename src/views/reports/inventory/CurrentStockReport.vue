<!--src/views/reports/inventory/CurrentStockReport.vue-->
<template>
  <div class="space-y-6 print:hidden text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div>
      <h1 class="text-2xl font-black text-text-primary tracking-tight">تقرير الأرصدة اللحظية</h1>
      <p class="text-xs text-text-muted mt-1">
        جرد شامل وتقييم للكميات المتوفرة والقيمة المالية وهوامش الربحية
      </p>
    </div>

    <!-- شريط الفلاتر والإجراءات -->
    <AppCard>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div class="w-full md:col-span-2">
          <AppInput
            id="filter-item-search"
            v-model="filters.search"
            label="بحث عن صنف"
            placeholder="اكتب اسم الصنف أو امسح الباركود..."
            @keyup.enter="handleRefresh"
          />
        </div>

        <div class="w-full">
          <StoresDropdown
            id="filter-store-id"
            label="تصفية حسب المخزن"
            v-model="filters.store_id"
            :disabled="authStore.isStoreLocked"
            :show-clear="!authStore.isStoreLocked"
          />
        </div>

        <div class="w-full">
          <CategoriesDropdown
            id="filter-category-id"
            label="تصفية حسب التصنيف (يشمل الفرعية)"
            v-model="filters.category_id"
          />
        </div>

        <label
          class="flex items-center gap-2 w-full lg:col-span-2 cursor-pointer select-none text-sm font-bold text-text-secondary"
        >
          <input
            id="filter-hide-zero"
            v-model="hideZeroStock"
            type="checkbox"
            class="w-4 h-4 rounded border-surface-border bg-surface-ground text-primary focus:ring-primary/20 cursor-pointer accent-primary"
          />
          إخفاء الأرصدة الصفرية
        </label>

        <div class="flex flex-wrap gap-2 w-full lg:col-span-2 justify-end">
          <AppButton
            @click="handleResetFilters"
            :disabled="loading || !hasActiveFilters"
            variant="outline"
            class="flex-1 md:flex-none px-4"
          >
            <XMarkIcon class="w-4 h-4 ml-1.5" />
            مسح الفلاتر
          </AppButton>

          <AppButton
            @click="handleRefresh"
            :disabled="loading"
            variant="secondary"
            class="flex-1 md:flex-none px-4"
          >
            <ArrowPathIcon class="w-4 h-4 ml-1.5" :class="{ 'animate-spin': loading }" />
            تحديث البيانات
          </AppButton>

          <AppButton
            @click="handlePrint"
            :disabled="loading || visibleStockList.length === 0"
            class="flex-1 md:flex-none px-4"
          >
            <PrinterIcon class="w-4 h-4 ml-1.5" />
            طباعة التقرير
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- بطاقات ملخص الأرصدة والمخزون -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary uppercase tracking-widest mb-1 font-bold">
          إجمالي الأصناف
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ displaySummary.total_items }}
          <span class="text-xs font-normal text-text-muted">صنف</span>
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-info bg-surface-section shadow-sm">
        <div class="text-[10px] text-info uppercase tracking-widest mb-1 font-bold">
          {{
            displaySummary.quantity_mode === 'wholesale'
              ? 'إجمالي وحدات الجملة'
              : displaySummary.quantity_mode === 'mixed'
                ? 'إجمالي الكميات (عرض مختلط)'
                : 'إجمالي كميات المخزون'
          }}
        </div>
        <div class="text-xl font-black text-info font-mono">
          {{
            formatNumber(
              displaySummary.quantity_mode === 'wholesale'
                ? displaySummary.display_grand_total_quantity
                : displaySummary.grand_total_quantity,
            )
          }}
        </div>
        <div
          v-if="displaySummary.quantity_mode === 'mixed'"
          class="text-[10px] text-text-muted mt-0.5 font-medium"
        >
          بالوحدة الأساسية (لوجود مخازن جملة وقطعة معاً)
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-warning bg-surface-section shadow-sm">
        <div class="text-[10px] text-warning uppercase tracking-widest mb-1 font-bold">
          إجمالي قيمة التكلفة
        </div>
        <div class="text-xl font-black text-warning font-mono">
          {{ formatNumber(displaySummary.grand_total_cost_value) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success uppercase tracking-widest mb-1 font-bold">
          إجمالي القيمة البيعية
        </div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatNumber(displaySummary.grand_total_sale_value) }}
        </div>
      </AppCard>
    </div>

    <!-- جدول الأرصدة اللحظية مجمّعاً حسب التصنيف -->
    <AppCard>
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="text-sm font-black text-text-primary">
          الأصناف حسب التصنيف
          <span class="text-xs font-medium text-text-muted">
            ({{ formatNumber(stockGroups.length) }} تصنيف)
          </span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold text-text-muted">ترتيب التصنيفات:</span>
          <button
            v-for="option in groupSortOptions"
            :key="option.value"
            type="button"
            :aria-pressed="groupSort === option.value"
            class="px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors"
            :class="
              groupSort === option.value
                ? 'border-primary text-primary bg-primary/10'
                : 'border-surface-border text-text-secondary bg-surface-card hover:text-primary'
            "
            @click="groupSort = option.value"
          >
            {{ option.label }}
          </button>
          <button
            type="button"
            :disabled="stockGroups.length === 0"
            class="px-3 py-1.5 text-xs font-bold rounded-lg border border-surface-border text-text-secondary bg-surface-card hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            @click="toggleAllGroups"
          >
            {{ allCollapsed ? 'فتح الكل' : 'طي الكل' }}
          </button>
        </div>
      </div>

      <div
        class="bg-surface-section rounded-xl border border-surface-border overflow-x-auto transition-opacity duration-200"
        :class="{ 'opacity-60': loading && stockGroups.length > 0 }"
        :aria-busy="loading"
      >
        <table class="min-w-full w-full">
          <thead class="bg-surface-ground">
            <tr>
              <th
                v-for="header in tableHeaders"
                :key="header.key"
                class="px-6 py-3 text-right text-xs font-medium text-text-muted whitespace-nowrap"
              >
                {{ header.label }}
              </th>
            </tr>
          </thead>

          <tbody v-if="stockGroups.length === 0">
            <tr>
              <td
                :colspan="tableHeaders.length"
                class="px-6 py-16 text-center text-sm text-text-muted border-t border-surface-border"
              >
                <ArrowPathIcon v-if="loading" class="w-8 h-8 mx-auto text-primary animate-spin" />
                <template v-else>
                  {{
                    hasActiveFilters
                      ? 'لا توجد أصناف مطابقة للبحث أو الفلاتر المحددة.'
                      : 'لا توجد بيانات لعرضها.'
                  }}
                </template>
              </td>
            </tr>
          </tbody>

          <tbody v-for="group in stockGroups" :key="group.key">
            <!-- ترويسة التصنيف وإجمالياته (تبقى ظاهرة عند الطي) -->
            <tr class="bg-primary/5 dark:bg-primary/10">
              <td
                :colspan="tableHeaders.length"
                class="p-0 border-t-2 border-t-surface-border border-r-4 border-r-primary"
              >
                <button
                  type="button"
                  class="w-full flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 text-right hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 transition-colors"
                  :aria-expanded="!collapsedGroups.has(group.key)"
                  @click="toggleGroup(group.key)"
                >
                  <span class="flex items-center gap-3">
                    <ChevronDownIcon
                      class="w-4 h-4 shrink-0 text-primary transition-transform duration-200"
                      :class="{ 'rotate-90': collapsedGroups.has(group.key) }"
                    />
                    <span class="flex flex-col">
                      <span v-if="group.parent_path" class="text-[10px] text-text-muted">
                        {{ group.parent_path }}
                      </span>
                      <span class="text-sm font-black text-text-primary">{{ group.name }}</span>
                    </span>
                    <span
                      class="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold whitespace-nowrap"
                    >
                      {{ formatNumber(group.items.length) }} صنف
                    </span>
                  </span>

                  <span class="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <span class="flex flex-col">
                      <span class="text-[10px] font-bold text-text-muted">التكلفة</span>
                      <span class="text-sm font-black font-mono text-warning">
                        {{ formatNumber(group.total_cost_value) }}
                      </span>
                    </span>
                    <span class="flex flex-col">
                      <span class="text-[10px] font-bold text-text-muted">القيمة البيعية</span>
                      <span class="text-sm font-black font-mono text-success">
                        {{ formatNumber(group.total_sale_value) }}
                      </span>
                    </span>
                    <span class="flex flex-col">
                      <span class="text-[10px] font-bold text-text-muted">الربح المتوقع</span>
                      <span
                        class="text-sm font-black font-mono"
                        :class="group.expected_profit >= 0 ? 'text-info' : 'text-danger'"
                        dir="ltr"
                      >
                        {{ formatNumber(group.expected_profit) }}
                      </span>
                    </span>
                    <span class="flex flex-col gap-1 w-28">
                      <span class="flex justify-between text-[10px] font-bold text-text-muted">
                        <span>من التكلفة</span>
                        <span class="font-mono">{{ group.cost_share.toFixed(1) }}%</span>
                      </span>
                      <span class="block h-1.5 rounded-full bg-surface-border/50 overflow-hidden">
                        <span
                          class="block h-full rounded-full bg-primary/80"
                          :style="{ width: `${group.cost_share}%` }"
                        ></span>
                      </span>
                    </span>
                  </span>
                </button>
              </td>
            </tr>

            <!-- أصناف التصنيف -->
            <template v-if="!collapsedGroups.has(group.key)">
              <tr
                v-for="item in group.items"
                :key="item.stock_id"
                class="stock-row hover:bg-black/5 dark:hover:bg-white/5 transition-colors duration-200"
                :class="{ 'opacity-60': isZeroStock(item) }"
              >
                <td>
                  <span class="font-mono text-xs text-text-muted">#{{ item.stock_id }}</span>
                </td>
                <td>
                  <div class="flex flex-col">
                    <span class="font-bold text-text-primary text-xs">
                      {{ item.item_name }}
                    </span>
                    <span class="text-[10px] text-text-muted font-mono"
                      >كود: #{{ item.item_id }}</span
                    >
                  </div>
                </td>
                <td>
                  <span class="text-text-secondary font-medium text-xs">{{
                    item.store_name ?? 'غير محدد'
                  }}</span>
                </td>
                <td>
                  <span
                    v-if="item.store_wholesale_only"
                    :class="[
                      'font-bold font-mono text-xs',
                      isNegativeStock(item)
                        ? 'text-danger'
                        : item.display_is_fractional
                          ? 'text-warning'
                          : 'text-text-primary',
                    ]"
                    :title="
                      item.display_is_fractional
                        ? 'يوجد كسر قطع تاريخي داخل مخزن الجملة'
                        : 'معروض بوحدة الجملة'
                    "
                  >
                    {{
                      item.display_label ||
                      `${formatDecimal(item.display_quantity)} ${item.display_unit_name || ''}`
                    }}
                  </span>
                  <span
                    v-else
                    class="font-bold font-mono text-xs"
                    :class="isNegativeStock(item) ? 'text-danger' : 'text-text-primary'"
                  >
                    <bdi>{{ formatNumber(item.current_quantity_base) }}</bdi>
                    <span class="text-[11px] font-normal text-text-muted">
                      ({{ item.unit1_name }})</span
                    >
                  </span>
                </td>
                <td>
                  <span class="text-text-secondary font-mono text-xs font-medium">{{
                    formatNumber(
                      item.store_wholesale_only ? item.display_unit_cost : item.unit_cost,
                    )
                  }}</span>
                </td>
                <td>
                  <span
                    :class="item.profit_margin_percentage >= 0 ? 'text-success' : 'text-danger'"
                    class="font-bold font-mono text-xs"
                  >
                    {{ formatNumber(item.profit_margin_percentage) }}%
                  </span>
                </td>
                <td>
                  <span class="text-primary font-bold font-mono text-xs">{{
                    formatNumber(
                      item.store_wholesale_only ? item.display_unit_price : item.unit_price,
                    )
                  }}</span>
                </td>
                <td>
                  <span class="text-text-primary font-black font-mono text-xs">
                    {{ formatNumber(item.total_cost_value) }}
                  </span>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </AppCard>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useReportStore } from '@/stores/reportStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { PrinterIcon, ArrowPathIcon, ChevronDownIcon, XMarkIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import StoresDropdown from '@/components/forms/StoresDropdown.vue'
import CategoriesDropdown from '@/components/forms/CategoriesDropdown.vue'

const router = useRouter()
const reportStore = useReportStore()
const authStore = useAuthStore()

const getDefaultFilters = () => ({
  search: '',
  store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
  category_id: '',
})

const filters = ref(getDefaultFilters())
const hideZeroStock = ref(false)

const hasActiveFilters = computed(
  () =>
    hideZeroStock.value ||
    Boolean(filters.value.search?.trim()) ||
    Boolean(filters.value.category_id) ||
    (!authStore.isStoreLocked && Boolean(filters.value.store_id)),
)

const { currentStockList, currentStockSummary, loading } = storeToRefs(reportStore)

const isZeroStock = (item) => Math.abs(Number(item.current_quantity_base || 0)) <= 0.0001
const isNegativeStock = (item) => Number(item.current_quantity_base || 0) < -0.0001

const visibleStockList = computed(() => {
  const list = currentStockList.value || []
  return hideZeroStock.value ? list.filter((item) => !isZeroStock(item)) : list
})

const displaySummary = computed(() => {
  // عند إخفاء الأرصدة الصفرية تُحسب البطاقات من الأصناف المعروضة فعلياً
  if (
    !hideZeroStock.value &&
    currentStockSummary.value &&
    currentStockSummary.value.total_items > 0
  ) {
    return currentStockSummary.value
  }

  const list = visibleStockList.value
  const wholesaleCount = list.filter((i) => i.store_wholesale_only).length
  const allWholesale = list.length > 0 && wholesaleCount === list.length
  const isMixed = wholesaleCount > 0 && wholesaleCount < list.length
  return {
    total_items: list.length,
    quantity_mode: allWholesale ? 'wholesale' : isMixed ? 'mixed' : 'base',
    display_grand_total_quantity: allWholesale
      ? list.reduce((sum, item) => sum + Number(item.display_quantity || 0), 0)
      : list.reduce((sum, item) => sum + Number(item.current_quantity_base || 0), 0),
    grand_total_quantity: list.reduce(
      (sum, item) => sum + Number(item.current_quantity_base || 0),
      0,
    ),
    grand_total_cost_value: list.reduce((sum, item) => sum + Number(item.total_cost_value || 0), 0),
    grand_total_sale_value: list.reduce((sum, item) => sum + Number(item.total_sale_value || 0), 0),
  }
})

const tableHeaders = [
  { key: 'stock_id', label: '#' },
  { key: 'item_name', label: 'الصنف' },
  { key: 'store_name', label: 'المستودع' },
  { key: 'current_quantity_base', label: 'الكمية' },
  { key: 'unit_cost', label: 'التكلفة' },
  { key: 'profit_margin_percentage', label: 'الربح %' },
  { key: 'unit_price', label: 'البيع' },
  { key: 'total_cost_value', label: 'إجمالي التكلفة' },
]

// ==========================================
// تجميع الأصناف حسب التصنيف
// ==========================================
const UNCATEGORIZED_KEY = 'uncategorized'
const PATH_SEPARATOR = ' > '

const groupSortOptions = [
  { value: 'name', label: 'أبجدي' },
  { value: 'cost', label: 'الأعلى قيمة' },
]
const groupSort = ref('name')
const collapsedGroups = ref(new Set())

const compareText = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'ar')

const stockGroups = computed(() => {
  const groupsMap = new Map()

  visibleStockList.value.forEach((item) => {
    const key = item.category_id ?? UNCATEGORIZED_KEY
    if (!groupsMap.has(key)) {
      const fullPath = item.category_full_path || item.category_name || 'بدون تصنيف'
      const segments = fullPath.split(PATH_SEPARATOR)
      groupsMap.set(key, {
        key,
        full_path: fullPath,
        name: item.category_name || fullPath,
        parent_path: segments.slice(0, -1).join(PATH_SEPARATOR),
        items: [],
        total_cost_value: 0,
        total_sale_value: 0,
      })
    }

    const group = groupsMap.get(key)
    group.items.push(item)
    group.total_cost_value += Number(item.total_cost_value || 0)
    group.total_sale_value += Number(item.total_sale_value || 0)
  })

  const groups = [...groupsMap.values()]
  const grandTotalCost = groups.reduce((sum, group) => sum + group.total_cost_value, 0)

  groups.forEach((group) => {
    group.expected_profit = group.total_sale_value - group.total_cost_value
    group.cost_share =
      grandTotalCost > 0
        ? Math.min(100, Math.max(0, (group.total_cost_value / grandTotalCost) * 100))
        : 0
    group.items.sort(
      (a, b) => compareText(a.item_name, b.item_name) || compareText(a.store_name, b.store_name),
    )
  })

  return groups.sort((a, b) => {
    // مجموعة "بدون تصنيف" تبقى في آخر التقرير دائماً
    if (a.key === UNCATEGORIZED_KEY) return 1
    if (b.key === UNCATEGORIZED_KEY) return -1
    if (groupSort.value === 'cost' && a.total_cost_value !== b.total_cost_value) {
      return b.total_cost_value - a.total_cost_value
    }
    return compareText(a.full_path, b.full_path)
  })
})

const allCollapsed = computed(
  () =>
    stockGroups.value.length > 0 &&
    stockGroups.value.every((group) => collapsedGroups.value.has(group.key)),
)

const toggleGroup = (key) => {
  if (!collapsedGroups.value.delete(key)) {
    collapsedGroups.value.add(key)
  }
}

const toggleAllGroups = () => {
  collapsedGroups.value = allCollapsed.value
    ? new Set()
    : new Set(stockGroups.value.map((group) => group.key))
}

let searchDebounceTimer = null

const handleRefresh = () => {
  clearTimeout(searchDebounceTimer)
  const cleanedFilters = {}
  const search = filters.value.search?.trim()
  if (search) {
    cleanedFilters.search = search
  }
  if (authStore.isStoreLocked) {
    cleanedFilters.store_id = authStore.userStoreId
  } else if (filters.value.store_id) {
    cleanedFilters.store_id = filters.value.store_id
  }
  if (filters.value.category_id) {
    cleanedFilters.category_id = filters.value.category_id
  }

  reportStore.fetchCurrentStock(cleanedFilters)
}

const handleResetFilters = () => {
  hideZeroStock.value = false
  filters.value = getDefaultFilters()
}

watch(
  () => [filters.value.store_id, filters.value.category_id, filters.value.search],
  ([storeId, categoryId, search], [oldStoreId, oldCategoryId, oldSearch]) => {
    clearTimeout(searchDebounceTimer)

    if (search !== oldSearch) {
      // فتح كل المجموعات حتى لا تختفي نتائج البحث داخل مجموعة مطوية
      collapsedGroups.value = new Set()
    }

    const isTypingSearch = search?.trim() && storeId === oldStoreId && categoryId === oldCategoryId
    if (isTypingSearch) {
      searchDebounceTimer = setTimeout(handleRefresh, 400)
    } else {
      handleRefresh()
    }
  },
)

const handlePrint = () => {
  if (visibleStockList.value.length === 0) return

  sessionStorage.setItem(
    'printData',
    JSON.stringify({
      reportTitle: 'تقرير جرد الأرصدة وتقييم المخزون اللحظي',
      summary: {
        total_items: displaySummary.value.total_items,
        grand_total_quantity:
          displaySummary.value.quantity_mode === 'wholesale'
            ? displaySummary.value.display_grand_total_quantity
            : displaySummary.value.grand_total_quantity,
        grand_total_cost_value: displaySummary.value.grand_total_cost_value,
        grand_total_sale_value: displaySummary.value.grand_total_sale_value,
      },
      groups: stockGroups.value.map((group) => ({
        key: group.key,
        full_path: group.full_path,
        items_count: group.items.length,
        total_cost_value: group.total_cost_value,
        total_sale_value: group.total_sale_value,
        expected_profit: group.expected_profit,
      })),
      items: stockGroups.value.flatMap((group) => group.items).map((stock) => ({
        group_key: stock.category_id ?? UNCATEGORIZED_KEY,
        stock_id: stock.stock_id,
        item_id: stock.item_id,
        item_name: stock.item_name,
        store_name: stock.store_name ?? 'غير محدد',
        current_quantity_base: stock.store_wholesale_only
          ? (stock.display_quantity ?? stock.current_quantity_base)
          : stock.current_quantity_base,
        unit1_name: stock.store_wholesale_only
          ? (stock.display_unit_name || '')
          : (stock.unit1_name || ''),
        unit_cost: stock.store_wholesale_only
          ? (stock.display_unit_cost ?? stock.unit_cost)
          : stock.unit_cost,
        profit_margin_percentage: stock.profit_margin_percentage,
        unit_price: stock.store_wholesale_only
          ? (stock.display_unit_price ?? stock.unit_price)
          : stock.unit_price,
        total_cost_value: stock.total_cost_value,
      })),
    }),
  )

  const routeData = router.resolve({ name: 'PrintSummary' })
  window.open(routeData.href, '_blank')
}

const formatNumber = (value) => {
  if (value === undefined || value === null || isNaN(Number(value))) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(Number(value)))
}

const formatDecimal = (value) => {
  if (value === undefined || value === null || isNaN(Number(value))) return '0'
  const num = Number(value)
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Number.isInteger(num) ? 0 : 4,
  }).format(num)
}

onMounted(() => {
  handleRefresh()
})

onBeforeUnmount(() => {
  clearTimeout(searchDebounceTimer)
})
</script>

<style scoped>
.stock-row > td {
  @apply px-6 py-4 whitespace-nowrap text-sm border-t border-surface-border;
}
</style>
