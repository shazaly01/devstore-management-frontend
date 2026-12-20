<!-- src/views/pricing/components/ForeignCostTable.vue -->
<template>
  <AppCard class="!p-0 overflow-hidden" dir="rtl">
    <!-- رأس الجدول والإحصائيات والبحث السريع -->
    <div class="p-4 border-b border-surface-border space-y-3 text-right">
      <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 class="text-lg font-bold text-text-primary">معاينة ومطابقة التكلفة بالعملة الأجنبية</h2>
          <p class="text-xs text-text-muted mt-0.5">
            راجع التكلفة الأجنبية المحسوبة وحدد الوحدات المطلوب تثبيتها. هذا الإجراء لا يغيّر أسعار
            البيع الحالية.
          </p>
        </div>

        <div class="flex items-center gap-3">
          <div
            class="text-xs bg-primary/10 text-primary px-3 py-1.5 rounded-lg border border-primary/25 font-bold"
          >
            محدد للتثبيت: {{ selectedCount }} / {{ editableItems.length }}
          </div>
        </div>
      </div>

      <div class="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div class="w-full sm:w-72">
          <AppInput
            id="fc-table-search"
            v-model="searchQuery"
            placeholder="بحث سريع باسم الصنف أو التصنيف..."
            input-class="!py-1.5 text-xs"
            @input="currentPage = 1"
          />
        </div>

        <label
          class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-ground border border-surface-border cursor-pointer select-none text-xs self-start sm:self-center"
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

    <!-- جدول المعاينة والتعديل -->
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

      <!-- بيانات الصنف والتصنيف -->
      <template #cell-item_info="{ item }">
        <div class="flex flex-col py-1 text-right">
          <span class="font-bold text-text-primary text-sm">{{ item.item_name }}</span>
          <span class="text-xs text-text-muted">{{ item.category_name || 'عام' }}</span>
        </div>
      </template>

      <!-- الوحدة ومعامل التحويل -->
      <template #cell-unit_name="{ item }">
        <div class="flex flex-col items-start gap-0.5 text-right">
          <span
            class="text-xs font-semibold px-2 py-0.5 rounded bg-surface-ground border border-surface-border text-text-secondary"
          >
            {{ item.unit_name }}
          </span>
          <span v-if="item.conversion_factor > 1" class="text-[10px] text-text-muted font-mono">
            معامل: {{ item.conversion_factor }}
          </span>
        </div>
      </template>

      <!-- التكلفة المحلية وسعر البيع الحالي -->
      <template #cell-local_prices="{ item }">
        <div class="flex flex-col text-xs font-mono text-right">
          <span class="font-bold text-text-primary">
            التكلفة: {{ formatNumber(item.current_cost) }}
          </span>
          <span class="text-text-secondary"> البيع: {{ formatNumber(item.current_price) }} </span>
        </div>
      </template>

      <!-- التكلفة الأجنبية السابقة مع نوع العملة -->
      <template #cell-current_foreign="{ item }">
        <div
          v-if="item.current_foreign_cost !== null"
          class="flex items-center gap-1.5 font-mono text-xs text-right"
        >
          <span class="text-text-primary font-bold">
            {{ formatNumber(item.current_foreign_cost) }}
          </span>
          <span
            v-if="item.purchase_currency_code"
            class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-ground border border-surface-border text-primary"
          >
            {{ item.purchase_currency_code }}
          </span>
        </div>
        <span v-else class="text-xs text-text-muted font-mono text-right block"> غير محددة </span>
      </template>

      <!-- التكلفة الأجنبية المقترحة (حقل إدخال فوري قابل للتعديل) -->
      <template #cell-suggested_foreign="{ item }">
        <div class="w-36">
          <AppCurrencyInput
            :id="`suggested-foreign-cost-${item.item_unit_id}`"
            v-model="item.suggested_foreign_cost"
            :precision="4"
            input-class="!py-1 text-xs font-bold font-mono text-primary"
          />
        </div>
      </template>

      <!-- التكلفة المعاد تقديرها بالعملة المحلية بناءً على الصرف المدخل -->
      <template #cell-calculated_cost="{ item }">
        <div class="flex flex-col text-xs font-mono text-right">
          <span class="font-bold text-success">
            {{ formatNumber(item.suggested_foreign_cost * (selectedExchangeRate || 1)) }}
          </span>
          <span class="text-[10px] text-text-muted">بسعر الصرف المعتمد</span>
        </div>
      </template>
    </AppTable>

    <!-- شريط الترقيم والتنقل بين الصفحات -->
    <div
      v-if="filteredItems.length > 0"
      class="px-4 py-3 border-t border-surface-border flex flex-col sm:flex-row justify-between items-center gap-3 bg-surface-card text-xs text-text-muted"
    >
      <div class="flex items-center gap-2">
        <span>عرض</span>
        <select
          v-model.number="perPage"
          @change="currentPage = 1"
          class="bg-surface-ground border border-surface-border rounded-lg text-xs font-bold py-1 px-2 text-text-primary outline-none focus:border-primary cursor-pointer"
        >
          <option :value="25" class="bg-surface-section text-text-primary">25</option>
          <option :value="50" class="bg-surface-section text-text-primary">50</option>
          <option :value="100" class="bg-surface-section text-text-primary">100</option>
          <option :value="filteredItems.length" class="bg-surface-section text-text-primary">
            الكل ({{ filteredItems.length }})
          </option>
        </select>
        <span>عنصر |</span>
        <span>
          عرض <strong class="text-text-primary">{{ startIndex + 1 }}</strong> -
          <strong class="text-text-primary">{{ endIndex }}</strong> من أصل
          <strong class="text-text-primary">{{ filteredItems.length }}</strong> وحدة
        </span>
      </div>

      <div class="flex items-center gap-2">
        <span class="font-medium">
          صفحة <strong class="text-text-primary">{{ currentPage }}</strong> من
          <strong class="text-text-primary">{{ totalPages }}</strong>
        </span>

        <div class="flex items-center gap-1">
          <AppButton
            type="button"
            variant="secondary"
            size="sm"
            :disabled="currentPage === 1"
            @click="currentPage--"
            class="!px-2.5 !py-1 !text-xs font-bold"
          >
            السابق
          </AppButton>
          <AppButton
            type="button"
            variant="secondary"
            size="sm"
            :disabled="currentPage >= totalPages"
            @click="currentPage++"
            class="!px-2.5 !py-1 !text-xs font-bold"
          >
            التالي
          </AppButton>
        </div>
      </div>
    </div>

    <!-- شريط تثبيت واعتماد التكلفة الأجنبية -->
    <div
      v-if="editableItems.length > 0"
      class="p-4 bg-surface-ground border-t border-surface-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
    >
      <div class="text-xs text-text-muted">
        سيتم تثبيت التكلفة بالعملة الأجنبية وربط العملة المرجعية للوحدات المحددة فقط دون تغيير أسعار
        البيع.
      </div>

      <div class="flex items-center gap-3 justify-end">
        <AppButton type="button" variant="secondary" @click="$emit('cancel')" :disabled="isSaving">
          إلغاء المعاينة
        </AppButton>

        <AppButton
          type="button"
          @click="openConfirmModal"
          :disabled="isSaving || selectedCount === 0"
        >
          <span v-if="isSaving">جاري التثبيت والحفظ...</span>
          <span v-else>مراجعة وتثبيت المحدد ({{ selectedCount }})</span>
        </AppButton>
      </div>
    </div>

    <!-- نافذة التأكيد قبل تثبيت التكلفة الأجنبية -->
    <div
      v-if="isConfirmOpen"
      class="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      @click.self="isConfirmOpen = false"
    >
      <div
        class="bg-surface-section rounded-2xl border border-surface-border shadow-2xl w-full max-w-md p-6 space-y-4 text-right font-sans"
        dir="rtl"
      >
        <div class="border-b border-surface-border pb-3">
          <h3 class="text-base font-bold text-text-primary">تأكيد تثبيت التكلفة الأجنبية</h3>
          <p class="text-xs text-text-muted mt-0.5">
            ملاحظة: هذه الخطوة لا تعدّل أسعار البيع أو التكلفة المحلية الحالية
          </p>
        </div>

        <div
          class="p-3.5 rounded-xl bg-surface-ground border border-surface-border space-y-2 text-xs"
        >
          <div class="flex justify-between">
            <span class="text-text-muted">العملة المرجعية الجديدة:</span>
            <span class="font-bold text-primary">{{ selectedCurrencyLabel }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-text-muted">سعر الصرف المستخدم في الحسبة:</span>
            <span class="font-mono font-bold text-text-primary">{{
              formatNumber(selectedExchangeRate)
            }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-text-muted">عدد الوحدات المحددة:</span>
            <span class="font-mono font-bold text-success">{{ selectedCount }} وحدة</span>
          </div>
          <div class="flex justify-between">
            <span class="text-text-muted">عدد الأصناف التي سيُربط بها هذه العملة:</span>
            <span class="font-mono font-bold text-text-primary">{{ selectedItemsCount }} صنف</span>
          </div>
        </div>

        <div
          v-if="overwritingCount > 0"
          class="p-3 rounded-xl bg-warning/10 border border-warning/40 text-warning text-xs"
        >
          <strong>انتبه:</strong> يوجد <strong>{{ overwritingCount }}</strong> وحدة لديها تكلفة أجنبية
          مسجلة مسبقاً وسيتم استبدالها بالقيمة الجديدة.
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
          <AppButton type="button" @click="confirmAndApply" :disabled="isSaving">
            <span v-if="isSaving">جاري التثبيت...</span>
            <span v-else>تأكيد التثبيت الآن</span>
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

const props = defineProps({
  previewData: { type: Array, default: () => [] },
  isLoading: { type: Boolean, default: false },
  isSaving: { type: Boolean, default: false },
  selectedCurrencyId: { type: [Number, String], default: null },
  selectedExchangeRate: { type: [Number, String], default: 1 },
  currencies: { type: Array, default: () => [] },
})

const emit = defineEmits(['apply', 'cancel'])

const editableItems = ref([])
const searchQuery = ref('')
const isConfirmOpen = ref(false)
const currentPage = ref(1)
const perPage = ref(25)

const tableHeaders = [
  { key: 'select', label: 'تحديد', class: 'w-14 text-center' },
  { key: 'item_info', label: 'بيانات الصنف' },
  { key: 'unit_name', label: 'الوحدة' },
  { key: 'local_prices', label: 'الأسعار المحلية الحالية' },
  { key: 'current_foreign', label: 'التكلفة الأجنبية السابقة' },
  { key: 'suggested_foreign', label: 'التكلفة الأجنبية المعتمدة', class: 'w-36' },
  { key: 'calculated_cost', label: 'المقابل المحلي بالصرف' },
]

watch(
  () => props.previewData,
  (newData) => {
    currentPage.value = 1
    searchQuery.value = ''
    editableItems.value = (newData || []).map((row) => ({
      ...row,
      selected: true,
      purchase_currency_code: row.purchase_currency_code || null,
      purchase_currency_name: row.purchase_currency_name || null,
      suggested_foreign_cost:
        row.suggested_foreign_cost !== undefined && row.suggested_foreign_cost !== null
          ? Number(row.suggested_foreign_cost)
          : 0,
      current_cost: Number(row.current_cost) || 0,
      current_price: Number(row.current_price) || 0,
      conversion_factor: Number(row.conversion_factor) || 1,
    }))
  },
  { immediate: true, deep: true },
)

const filteredItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return editableItems.value
  return editableItems.value.filter(
    (item) =>
      String(item.item_name || '').toLowerCase().includes(q) ||
      String(item.category_name || '').toLowerCase().includes(q),
  )
})

const selectedItems = computed(() => editableItems.value.filter((i) => i.selected))
const selectedCount = computed(() => selectedItems.value.length)
const selectedItemsCount = computed(
  () => new Set(selectedItems.value.map((i) => i.item_id)).size,
)
const overwritingCount = computed(
  () =>
    selectedItems.value.filter(
      (i) => i.current_foreign_cost !== null && Number(i.current_foreign_cost) > 0,
    ).length,
)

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
  if (!filteredItems.value.length || perPage.value >= filteredItems.value.length) return 1
  return Math.ceil(filteredItems.value.length / perPage.value)
})

const startIndex = computed(() => (currentPage.value - 1) * perPage.value)

const endIndex = computed(() => {
  const calculatedEnd = startIndex.value + perPage.value
  return calculatedEnd > filteredItems.value.length ? filteredItems.value.length : calculatedEnd
})

const paginatedItems = computed(() => {
  return filteredItems.value.slice(startIndex.value, endIndex.value)
})

const selectedCurrencyLabel = computed(() => {
  const found = props.currencies.find((c) => Number(c.id) === Number(props.selectedCurrencyId))
  return found ? `${found.name} (${found.code})` : '-'
})

const formatNumber = (val) => {
  if (val === null || val === undefined || isNaN(val)) return '0.00'
  return Number(val).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })
}

const openConfirmModal = () => {
  if (selectedCount.value === 0) return
  isConfirmOpen.value = true
}

const confirmAndApply = () => {
  isConfirmOpen.value = false
  const payload = {
    currency_id: Number(props.selectedCurrencyId),
    items: selectedItems.value.map((item) => ({
      item_unit_id: Number(item.item_unit_id),
      foreign_cost: Number(item.suggested_foreign_cost),
    })),
  }

  emit('apply', payload)
}
</script>
