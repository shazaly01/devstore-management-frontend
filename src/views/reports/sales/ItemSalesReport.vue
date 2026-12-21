<!-- src/views/reports/sales/ItemSalesReport.vue -->
<template>
  <div class="space-y-6 text-right font-sans" dir="rtl">
    <!-- الترويسة العلوية -->
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <div>
        <h1 class="text-2xl font-black text-text-primary tracking-tight">
          تقرير مبيعات الأصناف والخدمات والبراندات
        </h1>
        <p class="text-xs text-text-muted mt-1">
          تحليل تفصيلي لحركة المبيعات والمرتجعات والصافي حسب الصنف أو البراند أو التصنيف الشجري
        </p>
      </div>

      <div class="flex items-center gap-2">
        <AppButton
          type="button"
          variant="secondary"
          :disabled="loading"
          @click="handleResetFilters"
          class="px-4"
        >
          <XMarkIcon class="w-4 h-4 ml-1.5" />
          إعادة تعيين الفلاتر
        </AppButton>

        <AppButton
          type="button"
          :disabled="loading"
          @click="handleFetch"
          class="px-4 font-bold shadow-sm"
        >
          <ArrowPathIcon class="w-4 h-4 ml-1.5" :class="{ 'animate-spin': loading }" />
          تحديث التقرير
        </AppButton>
      </div>
    </div>

    <!-- بطاقة الفلاتر الذكية -->
    <AppCard>
      <div class="space-y-4">
        <!-- الصف الأول: اختيار صنف محدد + البحث النصي بالبراند أو الاسم -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-end">
          <div class="flex flex-col space-y-1">
            <label class="text-sm font-medium text-text-secondary">
              تحديد صنف أو خدمة بعينها (اختياري)
            </label>
            <SmartSearchGrid
              ref="itemSearchGridRef"
              class="sales-report-item-search"
              :data="salesReportItemSearchResults"
              :columns="itemSearchColumns"
              :search-keys="itemSearchKeys"
              :server-search="true"
              :loading="salesReportItemSearchLoading"
              :error="salesReportItemSearchError"
              :min-search-length="1"
              :debounce-ms="300"
              display-key="name"
              placeholder="ابحث واختر صنفاً محدداً (مثل: التوصيل)..."
              @search="handleItemSearch"
              @clear="handleItemClear"
              @select="handleItemSelect"
            />
          </div>

          <div>
            <AppInput
              id="filter-brand-search"
              v-model="filters.search"
              type="text"
              label="بحث بالبراند أو جزء من اسم الصنف (يعرض كل الأصناف المطابقة)"
              placeholder="اكتب اسم البراند أو كلمة مفتاحية لعرض جميع أصنافها ومبيعاتها..."
              @keyup.enter="handleFetch"
            />
          </div>
        </div>

        <!-- الصف الثاني: التصنيف، نوع الصنف، المخزن، ونطاق التاريخ -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <CategoriesDropdown
              id="filter-category-id"
              label="التصنيف (يشمل الفرعية)"
              v-model="filters.category_id"
            />
          </div>

          <div>
            <AppDropdown
              id="filter-item-type"
              label="نوع الصنف"
              v-model="filters.item_type"
              :options="itemTypeOptions"
              option-label="label"
              option-value="value"
              placeholder="الكل (مخزني وخدمي)"
              :show-clear="true"
            />
          </div>

          <div>
            <label for="filter-store-id" class="block text-sm font-medium mb-1 text-text-secondary">
              المستودع / الفرع
            </label>
            <StoresDropdown
              id="filter-store-id"
              v-model="filters.store_id"
              :disabled="authStore.isStoreLocked"
              :show-clear="!authStore.isStoreLocked"
            />
          </div>

          <div>
            <AppCalendar id="filter-from-date" label="من تاريخ" v-model="filters.from_date" />
          </div>

          <div>
            <AppCalendar id="filter-to-date" label="إلى تاريخ" v-model="filters.to_date" />
          </div>
        </div>
      </div>
    </AppCard>

    <!-- بطاقات مؤشرات الملخص الإجمالي -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      <AppCard class="p-4 border-r-4 border-r-info bg-surface-section shadow-sm">
        <div class="text-[10px] text-info uppercase tracking-widest mb-1 font-bold">
          عدد الأصناف المباعة
        </div>
        <div class="text-xl font-black text-info font-mono">
          {{ itemSalesSummary.total_items }}
          <span class="text-xs font-normal text-text-muted">صنف</span>
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          صافي الكمية:
          {{
            formatNumber(
              itemSalesSummary.quantity_mode === 'wholesale'
                ? itemSalesSummary.display_total_net_quantity
                : itemSalesSummary.total_net_quantity,
            )
          }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-primary uppercase tracking-widest mb-1 font-bold">
          إجمالي المبيعات (قبل المرتجع)
        </div>
        <div class="text-xl font-black text-primary font-mono">
          {{ formatCurrency(itemSalesSummary.total_sales_amount) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          الكمية المباعة:
          {{
            formatNumber(
              itemSalesSummary.quantity_mode === 'wholesale'
                ? itemSalesSummary.display_total_sold_quantity
                : itemSalesSummary.total_sold_quantity,
            )
          }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-warning bg-surface-section shadow-sm">
        <div class="text-[10px] text-warning uppercase tracking-widest mb-1 font-bold">
          إجمالي الخصومات الممنوحة
        </div>
        <div class="text-xl font-black text-warning font-mono">
          {{ formatCurrency(itemSalesSummary.total_sales_discount) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          قبل الخصم: {{ formatCurrency(itemSalesSummary.total_sales_subtotal) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-danger bg-surface-section shadow-sm">
        <div class="text-[10px] text-danger uppercase tracking-widest mb-1 font-bold">
          إجمالي المرتجعات (-)
        </div>
        <div class="text-xl font-black text-danger font-mono">
          {{ formatCurrency(itemSalesSummary.total_returns_amount) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1 font-mono">
          الكمية المرتجعة:
          {{
            formatNumber(
              itemSalesSummary.quantity_mode === 'wholesale'
                ? itemSalesSummary.display_total_returned_quantity
                : itemSalesSummary.total_returned_quantity,
            )
          }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success uppercase tracking-widest mb-1 font-bold">
          صافي المبيعات الفعلي
        </div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatCurrency(itemSalesSummary.total_net_sales) }}
        </div>
        <div class="text-[11px] text-text-muted mt-1">المبيعات مطروحاً منها المرتجعات</div>
      </AppCard>
    </div>

    <!-- جدول تفاصيل مبيعات ومرتجعات الأصناف -->
    <AppCard>
      <AppTable :headers="tableHeaders" :items="itemSalesList" :is-loading="loading">
        <template #cell-item_name="{ item }">
          <div class="flex flex-col">
            <span class="font-bold text-text-primary text-xs">
              {{ item.item_name }}
            </span>
            <span class="text-[10px] text-text-muted">
              التصنيف: {{ item.category_name }} • الوحدة:
              {{ item.store_wholesale_only ? item.display_unit_name : item.base_unit_name }}
            </span>
          </div>
        </template>

        <template #cell-item_type_lbl="{ item }">
          <AppBadge :variant="item.item_type === 'service' ? 'info' : 'neutral'" size="xs" pill dot>
            {{ item.item_type_lbl }}
          </AppBadge>
        </template>

        <template #cell-sold_quantity="{ item }">
          <div class="flex flex-col font-mono text-xs">
            <span class="font-bold text-text-primary">
              {{
                item.store_wholesale_only
                  ? item.display_sold_label || `${formatNumber(item.display_sold_quantity)} ${item.display_unit_name}`
                  : formatNumber(item.sold_quantity)
              }}
              <span v-if="!item.store_wholesale_only" class="text-[10px] font-normal text-text-muted">{{ item.base_unit_name }}</span>
            </span>
            <span class="text-[10px] text-text-muted">
              ({{ item.sales_invoices_count }} فاتورة)
            </span>
          </div>
        </template>

        <template #cell-sales_discount="{ item }">
          <span
            class="font-mono text-xs font-medium"
            :class="item.sales_discount > 0 ? 'text-warning font-bold' : 'text-text-muted'"
          >
            {{ item.sales_discount > 0 ? formatCurrency(item.sales_discount) : '-' }}
          </span>
        </template>

        <template #cell-sales_total="{ item }">
          <span class="font-mono font-bold text-primary text-xs">
            {{ formatCurrency(item.sales_total) }}
          </span>
        </template>

        <template #cell-returned_quantity="{ item }">
          <div class="flex flex-col font-mono text-xs">
            <span :class="item.returned_quantity > 0 ? 'text-danger font-bold' : 'text-text-muted'">
              {{
                item.returned_quantity > 0
                  ? item.store_wholesale_only
                    ? item.display_returned_label || `${formatNumber(item.display_returned_quantity)} ${item.display_unit_name}`
                    : formatNumber(item.returned_quantity)
                  : '-'
              }}
            </span>
            <span v-if="item.returns_invoices_count > 0" class="text-[10px] text-text-muted">
              ({{ item.returns_invoices_count }} مرتجع)
            </span>
          </div>
        </template>

        <template #cell-returns_total="{ item }">
          <span
            class="font-mono text-xs"
            :class="item.returns_total > 0 ? 'text-danger font-bold' : 'text-text-muted'"
          >
            {{ item.returns_total > 0 ? formatCurrency(item.returns_total) : '-' }}
          </span>
        </template>

        <template #cell-net_quantity="{ item }">
          <span class="font-mono font-bold text-text-primary text-xs">
            {{
              item.store_wholesale_only
                ? item.display_net_label || `${formatNumber(item.display_net_quantity)} ${item.display_unit_name}`
                : formatNumber(item.net_quantity)
            }}
          </span>
        </template>

        <template #cell-net_sales="{ item }">
          <span
            class="font-mono font-black text-xs px-2 py-1 rounded border"
            :class="
              item.net_sales >= 0
                ? 'text-success bg-success/10 border-success/30'
                : 'text-danger bg-danger/10 border-danger/30'
            "
          >
            {{ formatCurrency(item.net_sales) }}
          </span>
        </template>
      </AppTable>
    </AppCard>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useReportStore } from '@/stores/reportStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { formatCurrency } from '@/utils/formatters'
import { ArrowPathIcon, XMarkIcon } from '@heroicons/vue/24/outline'

import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppCalendar from '@/components/ui/AppCalendar.vue'
import AppBadge from '@/components/ui/AppBadge.vue'
import SmartSearchGrid from '@/components/ui/SmartSearchGrid.vue'
import StoresDropdown from '@/components/forms/StoresDropdown.vue'
import CategoriesDropdown from '@/components/forms/CategoriesDropdown.vue'

const reportStore = useReportStore()
const authStore = useAuthStore()

const {
  itemSalesList,
  itemSalesSummary,
  salesReportItemSearchResults,
  salesReportItemSearchLoading,
  salesReportItemSearchError,
  loading,
} = storeToRefs(reportStore)

const getTodayLocalDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const itemSearchGridRef = ref(null)

const filters = ref({
  item_id: '',
  search: '',
  category_id: '',
  item_type: '',
  store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
  from_date: getTodayLocalDate(),
  to_date: getTodayLocalDate(),
})

const itemTypeOptions = [
  { label: 'منتج مخزني', value: 'product' },
  { label: 'صنف خدمي (مثل التوصيل)', value: 'service' },
]

const itemSearchColumns = [
  { key: 'name', label: 'اسم الصنف / الخدمة' },
  { key: 'item_type_lbl', label: 'النوع' },
  { key: 'category_name', label: 'التصنيف' },
]
const itemSearchKeys = ['name', 'category_name']

const tableHeaders = [
  { key: 'item_name', label: 'الصنف / الخدمة' },
  { key: 'item_type_lbl', label: 'النوع' },
  { key: 'sold_quantity', label: 'الكمية المباعة' },
  { key: 'sales_discount', label: 'الخصم' },
  { key: 'sales_total', label: 'إجمالي المبيعات' },
  { key: 'returned_quantity', label: 'الكمية المرتجعة' },
  { key: 'returns_total', label: 'قيمة المرتجعات (-)' },
  { key: 'net_quantity', label: 'صافي الكمية' },
  { key: 'net_sales', label: 'صافي المبيعات' },
]

const handleFetch = () => {
  reportStore.fetchItemSalesReport({
    ...filters.value,
    ...(authStore.isStoreLocked ? { store_id: authStore.userStoreId } : {}),
  })
}

const handleItemSearch = (search) => {
  reportStore.searchSalesReportItems(search)
}

const handleItemClear = () => {
  filters.value.item_id = ''
}

const handleItemSelect = (item) => {
  filters.value.item_id = item?.id ?? ''
}

const handleResetFilters = () => {
  const today = getTodayLocalDate()
  filters.value = {
    item_id: '',
    search: '',
    category_id: '',
    item_type: '',
    store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
    from_date: today,
    to_date: today,
  }
  if (itemSearchGridRef.value && typeof itemSearchGridRef.value.clear === 'function') {
    itemSearchGridRef.value.clear()
  }
  handleFetch()
}

// تحديث تلقائي عند تغيير القوائم المنسدلة أو التواريخ أو الصنف المحدد
watch(
  () => [
    filters.value.item_id,
    filters.value.category_id,
    filters.value.item_type,
    filters.value.store_id,
    filters.value.from_date,
    filters.value.to_date,
  ],
  () => {
    handleFetch()
  },
)

// تأخير ذكي (Debounce) عند الكتابة في حقل البحث بالبراند أو الاسم
let searchDebounceTimer = null
watch(
  () => filters.value.search,
  () => {
    clearTimeout(searchDebounceTimer)
    searchDebounceTimer = setTimeout(() => {
      handleFetch()
    }, 400)
  },
)

const formatNumber = (value) => {
  if (value === undefined || value === null || isNaN(Number(value))) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

onMounted(() => {
  window.getSelection()?.removeAllRanges()
  handleFetch()
})

onBeforeUnmount(() => {
  clearTimeout(searchDebounceTimer)
})
</script>

<style scoped>
.sales-report-item-search :deep(input[type='text']) {
  height: 2.5rem;
  min-height: 2.5rem;
}
</style>
