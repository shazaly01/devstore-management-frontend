<!-- src/views/rep/RepSaleView.vue -->
<!-- طلب جديد لعميل (أو تعديل مسودة طلب): بحث الأصناف بسعر العميل ورصيد المخزن ← السلة ← مراجعة بأسعار الخادم ← إرسال لمسؤول المبيعات -->
<template>
  <div class="space-y-3">
    <!-- تحميل -->
    <div v-if="loading" class="space-y-3">
      <SkeletonCard class="h-16" />
      <SkeletonCard class="h-12" />
      <SkeletonCard class="h-40" />
    </div>

    <!-- خطأ تحميل -->
    <div
      v-else-if="loadError"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ loadError }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="load"
      >
        إعادة المحاولة
      </button>
    </div>

    <!-- تم الإرسال -->
    <section
      v-else-if="step === 'done'"
      class="rounded-xl border border-surface-border bg-surface-section p-6 text-center space-y-4"
    >
      <div
        class="mx-auto h-16 w-16 rounded-full bg-success/15 text-success flex items-center justify-center"
      >
        <CheckIcon class="h-9 w-9" />
      </div>
      <div>
        <p class="text-lg font-black">{{ doneMessage }}</p>
        <p class="text-2xl font-black text-primary mt-1">
          {{ formatCurrency(savedSale?.grand_total) }}
        </p>
        <p class="text-xs text-text-muted mt-1">
          {{ customer?.name }} · طلب {{ savedSale?.invoice_number }}
        </p>
        <AppBadge variant="warning" size="md" pill class="mt-3">
          بانتظار اعتماد مسؤول المبيعات
        </AppBadge>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <RouterLink
          :to="{ name: 'RepCustomerDetails', params: { id: customerId } }"
          class="py-3 rounded-xl border border-surface-border font-bold text-sm"
        >
          بطاقة العميل
        </RouterLink>
        <RouterLink
          :to="{ name: 'RepSales' }"
          class="py-3 rounded-xl bg-primary text-white font-bold text-sm"
        >
          طلباتي
        </RouterLink>
      </div>
    </section>

    <template v-else-if="customer">
      <!-- طلب سابق لم يُرسل لهذا العميل -->
      <div
        v-if="cartRestore"
        class="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-2"
      >
        <p class="text-sm font-bold">
          لديك طلب غير مرسل لهذا العميل ({{ cartRestore.lines.length }} صنف).
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            class="flex-1 py-2 rounded-lg bg-primary text-white text-sm font-bold"
            @click="restoreCart"
          >
            استكماله
          </button>
          <button
            type="button"
            class="flex-1 py-2 rounded-lg border border-surface-border text-sm font-bold"
            @click="discardCart"
          >
            طلب جديد
          </button>
        </div>
      </div>

      <!-- العميل -->
      <section
        class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
      >
        <div
          class="h-10 w-10 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black"
        >
          {{ customer.name.charAt(0) }}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-black truncate">{{ customer.name }}</p>
          <p class="text-[11px] text-text-muted">
            الرصيد {{ formatCurrency(customer.current_balance) }}
            <template v-if="customer.available_credit !== null">
              · المتاح من السقف {{ formatCurrency(customer.available_credit) }}</template
            >
          </p>
        </div>
        <span
          v-if="saleContext.store_name"
          class="shrink-0 text-[10px] font-bold text-text-muted border border-surface-border rounded-full px-2 py-0.5"
        >
          {{ saleContext.store_name }}
        </span>
      </section>

      <!-- لا يوجد مخزن لحساب المندوب -->
      <div
        v-if="!saleContext.enabled"
        class="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm font-bold text-danger"
      >
        {{ saleContext.message || 'لا يمكنك إرسال طلبات حالياً. تواصل مع مدير النظام.' }}
      </div>

      <template v-else>
        <!-- البحث عن الأصناف -->
        <section class="space-y-2">
          <div class="relative">
            <MagnifyingGlassIcon
              class="h-5 w-5 absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <input
              v-model="searchText"
              type="search"
              autocomplete="off"
              placeholder="ابحث باسم الصنف أو الباركود"
              class="w-full rounded-xl border border-surface-border bg-surface-section text-text-primary text-sm py-3 pr-10 pl-3 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div v-if="catalogLoading && catalog.length === 0" class="space-y-2">
            <SkeletonCard v-for="n in 3" :key="n" class="h-16" />
          </div>
          <p
            v-else-if="catalogError"
            class="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-bold text-danger"
          >
            {{ catalogError }}
          </p>
          <p
            v-else-if="catalog.length === 0"
            class="rounded-xl border border-surface-border bg-surface-section p-4 text-center text-sm text-text-muted"
          >
            لا توجد أصناف مطابقة
          </p>

          <ul v-else class="space-y-2">
            <li
              v-for="item in catalog"
              :key="item.id"
              class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
            >
              <div class="flex-1 min-w-0">
                <p class="text-sm font-bold truncate">{{ item.name }}</p>
                <p class="text-[11px] text-text-muted truncate">
                  <span
                    v-if="item.tracks_stock"
                    :class="item.sellable_stock > 0 ? 'text-success' : 'text-danger'"
                    class="font-bold"
                  >
                    {{ item.sellable_stock > 0 ? `متوفر ${item.stock_label}` : 'غير متوفر' }}
                  </span>
                  <template v-if="item.nearest_expiry"> · ينتهي {{ item.nearest_expiry }}</template>
                </p>
              </div>
              <div class="text-left shrink-0">
                <p class="text-sm font-black">{{ formatCurrency(catalogPrice(item)) }}</p>
                <p class="text-[10px] text-text-muted">{{ catalogUnitName(item) }}</p>
              </div>
              <button
                type="button"
                class="h-10 min-w-[2.5rem] px-2 shrink-0 rounded-xl font-black flex items-center justify-center"
                :class="
                  cartQtyFor(item.id) > 0
                    ? 'bg-primary/10 text-primary border border-primary/40'
                    : 'bg-primary text-white'
                "
                :aria-label="`إضافة ${item.name}`"
                @click="addItem(item)"
              >
                <template v-if="cartQtyFor(item.id) > 0">{{ cartQtyFor(item.id) }}+</template>
                <PlusIcon v-else class="h-5 w-5" />
              </button>
            </li>
          </ul>

          <button
            v-if="catalogHasMore"
            type="button"
            class="w-full py-2.5 rounded-xl border border-surface-border text-sm font-bold text-text-secondary flex items-center justify-center gap-2"
            :disabled="catalogLoading"
            @click="fetchCatalog({ append: true })"
          >
            <ArrowPathIcon v-if="catalogLoading" class="h-4 w-4 animate-spin" />
            عرض المزيد
          </button>
        </section>

        <!-- السلة -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3 space-y-3">
          <h2 class="text-xs font-black text-text-muted">
            الطلب
            <template v-if="lines.length">({{ lines.length }} صنف)</template>
          </h2>

          <p v-if="lines.length === 0" class="text-sm text-text-muted text-center py-3">
            أضف الأصناف من القائمة أعلاه
          </p>

          <div
            v-for="line in lines"
            :key="line.item_id"
            class="rounded-xl border bg-surface-ground p-2.5 space-y-2"
            :class="lineErrors[line.item_id] ? 'border-danger' : 'border-surface-border'"
          >
            <div class="flex items-start gap-2">
              <p class="flex-1 min-w-0 text-sm font-bold leading-snug">{{ line.item_name }}</p>
              <button
                type="button"
                class="p-1 rounded-lg text-text-muted hover:text-danger"
                :aria-label="`حذف ${line.item_name}`"
                @click="removeLine(line)"
              >
                <XMarkIcon class="h-5 w-5" />
              </button>
            </div>

            <div v-if="line.units.length > 1" class="flex gap-1.5 overflow-x-auto no-scrollbar">
              <button
                v-for="unit in line.units"
                :key="unit.id"
                type="button"
                class="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border"
                :class="
                  line.unit_id === unit.id
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface-card text-text-secondary border-surface-border'
                "
                @click="setLineUnit(line, unit.id)"
              >
                {{ unit.unit_name }} · {{ formatCurrency(unit.price) }}
              </button>
            </div>

            <div class="flex items-center gap-2">
              <div
                class="flex items-center rounded-xl border border-surface-border bg-surface-card"
              >
                <button
                  type="button"
                  class="h-9 w-9 flex items-center justify-center text-text-secondary"
                  aria-label="إنقاص"
                  @click="stepQty(line, -1)"
                >
                  <MinusIcon class="h-4 w-4" />
                </button>
                <input
                  v-model="line.qtyText"
                  type="text"
                  inputmode="decimal"
                  autocomplete="off"
                  class="w-14 h-9 bg-transparent text-center text-sm font-black text-text-primary focus:outline-none"
                  :aria-label="`كمية ${line.item_name}`"
                  @input="clearLineError(line)"
                />
                <button
                  type="button"
                  class="h-9 w-9 flex items-center justify-center text-text-secondary disabled:opacity-30"
                  aria-label="زيادة"
                  :disabled="!canIncrease(line)"
                  @click="stepQty(line, 1)"
                >
                  <PlusIcon class="h-4 w-4" />
                </button>
              </div>
              <span class="text-[11px] text-text-muted">{{ lineUnit(line)?.unit_name }}</span>
              <span class="mr-auto text-sm font-black">{{ formatCurrency(lineTotal(line)) }}</span>
            </div>

            <p v-if="lineErrors[line.item_id]" class="text-xs font-bold text-danger">
              {{ lineErrors[line.item_id] }}
            </p>
            <p v-else-if="lineShortage(line)" class="text-[11px] font-bold text-warning">
              الكمية أكبر من المتوفر ({{ lineAvailableText(line) }})
            </p>
          </div>
        </section>

        <!-- نوع الدفع -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3 space-y-2">
          <h2 class="text-xs font-black text-text-muted">نوع الدفع</h2>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="option in paymentOptions"
              :key="option.key"
              type="button"
              :disabled="!option.enabled"
              class="py-3 rounded-xl border-2 font-bold text-sm flex flex-col items-center gap-0.5 disabled:opacity-40"
              :class="
                form.payment_type === option.key
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-surface-border'
              "
              @click="form.payment_type = option.key"
            >
              <component :is="option.icon" class="h-5 w-5" />
              {{ option.label }}
              <span class="text-[10px] font-normal text-text-muted">{{ option.hint }}</span>
            </button>
          </div>
          <p v-if="errors.payment_type" class="text-xs font-bold text-danger">
            {{ errors.payment_type }}
          </p>
        </section>

        <!-- ملاحظة -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3">
          <label for="sale-notes" class="text-xs font-black text-text-muted"
            >ملاحظة لمسؤول المبيعات (اختياري)</label
          >
          <textarea
            id="sale-notes"
            v-model="form.notes"
            rows="2"
            maxlength="500"
            placeholder="مثال: التسليم صباحاً"
            class="mt-1 w-full rounded-xl border border-surface-border bg-surface-card text-text-primary text-sm p-2.5 focus:outline-none focus:ring-2 focus:ring-primary/40"
          ></textarea>
        </section>

        <p
          v-if="generalError"
          class="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-bold text-danger"
        >
          {{ generalError }}
        </p>

        <!-- شريط الإجمالي الثابت -->
        <div class="fixed inset-x-0 bottom-16 z-20 px-3 pb-[env(safe-area-inset-bottom)]">
          <div class="mx-auto max-w-md">
            <button
              type="button"
              class="w-full py-3.5 rounded-xl bg-primary text-white font-black text-base shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
              :disabled="previewing || submitting || lines.length === 0"
              @click="openReview"
            >
              <ArrowPathIcon v-if="previewing" class="h-5 w-5 animate-spin" />
              مراجعة الطلب
              <template v-if="lines.length"> · {{ formatCurrency(cartTotal) }}</template>
            </button>
          </div>
        </div>
        <div class="h-16"></div>
      </template>
    </template>

    <!-- نافذة المراجعة بأسعار الخادم قبل الإرسال -->
    <div
      v-if="step === 'review' && preview"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
      @click.self="step = 'form'"
    >
      <div
        class="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl bg-surface-section border-t border-surface-border p-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <p class="text-base font-black text-center">تأكيد الطلب</p>

        <ul class="rounded-xl bg-surface-ground p-3 space-y-2 text-sm">
          <li
            v-for="row in preview.lines"
            :key="`${row.item_id}-${row.item_unit_id}`"
            class="flex justify-between gap-2"
          >
            <span class="min-w-0">
              <span class="block font-bold truncate">{{ row.item_name }}</span>
              <span class="block text-[11px] text-text-muted">
                {{ row.quantity }} {{ row.unit_name }} × {{ formatCurrency(row.unit_price) }}
              </span>
            </span>
            <span class="font-black shrink-0">{{ formatCurrency(row.line_total) }}</span>
          </li>
          <li class="flex justify-between gap-2 border-t border-surface-border pt-2">
            <span class="text-text-muted">الإجمالي · {{ paymentLabel }}</span>
            <span class="text-lg font-black text-primary">{{
              formatCurrency(preview.grand_total)
            }}</span>
          </li>
        </ul>

        <div
          v-if="preview.warnings.length"
          class="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-1"
        >
          <p
            v-for="(warning, idx) in preview.warnings"
            :key="idx"
            class="text-xs font-bold flex gap-1.5"
          >
            <ExclamationTriangleIcon class="h-4 w-4 shrink-0 text-warning" />
            <span>{{ warning }}</span>
          </p>
        </div>

        <p class="text-[11px] text-text-muted text-center">
          يُرسل لمسؤول المبيعات كمسودة، ولا يُخصم من المخزن أو يُضاف لرصيد العميل إلا بعد اعتماده.
        </p>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            class="py-3 rounded-xl border border-surface-border font-bold"
            :disabled="submitting"
            @click="step = 'form'"
          >
            رجوع
          </button>
          <button
            type="button"
            class="py-3 rounded-xl bg-primary text-white font-black flex items-center justify-center gap-2 disabled:opacity-60"
            :disabled="submitting"
            @click="submit"
          >
            <ArrowPathIcon v-if="submitting" class="h-5 w-5 animate-spin" />
            {{ isEdit ? 'حفظ التعديل' : 'إرسال' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useRepPortalStore } from '@/stores/repPortalStore'
import repPortalService from '@/services/repPortalService'
import { formatCurrency } from '@/utils/formatters'
import { generateRequestId } from '@/utils/requestId'
import { parseDecimalInput } from '@/utils/numberInput'
import AppBadge from '@/components/ui/AppBadge.vue'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import {
  CheckIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  MinusIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  BanknotesIcon,
  ClockIcon,
} from '@heroicons/vue/24/outline'

const QTY_EPSILON = 0.0001
const route = useRoute()
const repStore = useRepPortalStore()

const isEdit = computed(() => Boolean(route.params.saleId))
const customerId = ref(route.params.id ? Number(route.params.id) : null)

const loading = ref(true)
const loadError = ref('')
const customer = ref(null)
const editingSale = ref(null)
const step = ref('form')
const previewing = ref(false)
const submitting = ref(false)
const preview = ref(null)
const savedSale = ref(null)
const doneMessage = ref('')
const generalError = ref('')
const cartRestore = ref(null)
const cartReady = ref(false)

const requestId = ref(generateRequestId())
const lines = ref([])
const form = reactive({ payment_type: 'credit', notes: '' })
const errors = reactive({ payment_type: '' })
const lineErrors = reactive({})

const saleContext = computed(() => repStore.saleContext)
const cartKey = computed(() => `rep_sale_cart_${customerId.value}`)

// --- الكتالوج ---
const searchText = ref('')
const catalog = ref([])
const catalogMeta = ref({ current_page: 1, last_page: 1 })
const catalogLoading = ref(false)
const catalogError = ref('')
let searchTimer = null
let catalogRequestSeq = 0

const catalogHasMore = computed(() => catalogMeta.value.current_page < catalogMeta.value.last_page)

const catalogDefaultUnit = (item) =>
  item.units.find((u) => u.id === item.default_unit_id) || item.units[0] || null
const catalogPrice = (item) => catalogDefaultUnit(item)?.price ?? 0
const catalogUnitName = (item) => catalogDefaultUnit(item)?.unit_name ?? ''

const fetchCatalog = async ({ append = false } = {}) => {
  if (!customerId.value) return
  const seq = ++catalogRequestSeq
  catalogLoading.value = true
  catalogError.value = ''
  const page = append ? catalogMeta.value.current_page + 1 : 1
  try {
    const response = await repPortalService.getItems({
      customer_id: customerId.value,
      search: searchText.value.trim() || undefined,
      page,
    })
    // تجاهل الردود القديمة عند الكتابة السريعة في البحث
    if (seq !== catalogRequestSeq) return
    const rows = response.data.data || []
    catalog.value = append ? [...catalog.value, ...rows] : rows
    catalogMeta.value = {
      current_page: response.data.meta?.current_page ?? page,
      last_page: response.data.meta?.last_page ?? page,
    }
  } catch (error) {
    if (seq !== catalogRequestSeq) return
    catalogError.value = error?.response?.data?.message || 'تعذر تحميل الأصناف. تحقق من الشبكة.'
  } finally {
    if (seq === catalogRequestSeq) catalogLoading.value = false
  }
}

watch(searchText, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => fetchCatalog(), 350)
})

// --- السلة ---
const lineUnit = (line) => line.units.find((u) => u.id === line.unit_id) || line.units[0] || null
const lineQty = (line) => parseDecimalInput(line.qtyText, 4)
const lineTotal = (line) =>
  Math.round(lineQty(line) * Number(lineUnit(line)?.price ?? 0) * 100) / 100
const lineFactor = (line) => Number(lineUnit(line)?.conversion_factor) || 1

const cartTotal = computed(
  () => Math.round(lines.value.reduce((sum, line) => sum + lineTotal(line), 0) * 100) / 100,
)

const cartQtyFor = (itemId) => {
  const line = lines.value.find((l) => l.item_id === itemId)
  return line ? lineQty(line) : 0
}

const lineShortage = (line) =>
  line.tracks_stock &&
  lineQty(line) * lineFactor(line) > Number(line.sellable_stock ?? 0) + QTY_EPSILON

const lineAvailableText = (line) => {
  const available = Number(lineUnit(line)?.available ?? 0)
  return `${available} ${lineUnit(line)?.unit_name ?? ''}`
}

// مع التحكم في المخزون لا يُسمح بتجاوز الرصيد من الجوال (والخادم يمنعه أيضاً)
const canIncrease = (line) => {
  if (!saleContext.value.stock_control || !line.tracks_stock) return true
  return (lineQty(line) + 1) * lineFactor(line) <= Number(line.sellable_stock ?? 0) + QTY_EPSILON
}

const formatQty = (value) => String(Math.round(value * 10000) / 10000)

const clearLineError = (line) => {
  if (lineErrors[line.item_id]) delete lineErrors[line.item_id]
}

const addItem = (item) => {
  const existing = lines.value.find((l) => l.item_id === item.id)
  if (existing) {
    // تحديث بيانات الوحدات والرصيد من الكتالوج (مهم لسطور المسودة المحمّلة للتعديل)
    existing.units = item.units
    existing.tracks_stock = item.tracks_stock
    existing.sellable_stock = item.sellable_stock
    if (!item.units.some((u) => u.id === existing.unit_id)) {
      existing.unit_id = catalogDefaultUnit(item)?.id ?? null
    }
    if (canIncrease(existing)) stepQty(existing, 1)
    return
  }

  const unit = catalogDefaultUnit(item)
  if (!unit) return
  const line = {
    item_id: item.id,
    item_name: item.name,
    units: item.units,
    unit_id: unit.id,
    qtyText: '1',
    tracks_stock: item.tracks_stock,
    sellable_stock: item.sellable_stock,
  }
  if (
    saleContext.value.stock_control &&
    line.tracks_stock &&
    !canIncrease({ ...line, qtyText: '0' })
  ) {
    generalError.value = `الصنف (${item.name}) غير متوفر في المخزن.`
    return
  }
  generalError.value = ''
  lines.value.push(line)
}

const stepQty = (line, delta) => {
  const next = Math.max(0, lineQty(line) + delta)
  if (next <= 0) {
    removeLine(line)
    return
  }
  line.qtyText = formatQty(next)
  clearLineError(line)
}

const setLineUnit = (line, unitId) => {
  line.unit_id = unitId
  clearLineError(line)
}

const removeLine = (line) => {
  lines.value = lines.value.filter((l) => l.item_id !== line.item_id)
  clearLineError(line)
}

// --- الدفع ---
const paymentOptions = computed(() => [
  { key: 'credit', label: 'آجل', hint: 'على حساب العميل', icon: ClockIcon, enabled: true },
  {
    key: 'cash',
    label: 'نقدي',
    hint: saleContext.value.cash ? 'استلمت المبلغ' : 'غير متاح',
    icon: BanknotesIcon,
    enabled: saleContext.value.cash,
  },
])
const paymentLabel = computed(() => (form.payment_type === 'cash' ? 'نقدي' : 'آجل'))

// --- الحفظ المحلي للسلة (يحمي الطلب من الخروج من الشاشة أو انقطاع الشبكة) ---
const snapshotCart = () => ({
  uuid: requestId.value,
  payment_type: form.payment_type,
  notes: form.notes,
  lines: lines.value.map((l) => ({ ...l })),
})

watch(
  [lines, () => form.payment_type, () => form.notes],
  () => {
    if (!cartReady.value || isEdit.value || step.value === 'done') return
    if (lines.value.length === 0) {
      localStorage.removeItem(cartKey.value)
    } else {
      localStorage.setItem(cartKey.value, JSON.stringify(snapshotCart()))
    }
  },
  { deep: true },
)

const restoreCart = () => {
  const stored = cartRestore.value
  requestId.value = stored.uuid || generateRequestId()
  form.payment_type = stored.payment_type || 'credit'
  form.notes = stored.notes || ''
  lines.value = stored.lines || []
  cartRestore.value = null
  cartReady.value = true
}

const discardCart = () => {
  localStorage.removeItem(cartKey.value)
  requestId.value = generateRequestId()
  cartRestore.value = null
  cartReady.value = true
}

// --- المراجعة والإرسال ---
const buildPayload = () => ({
  payment_type: form.payment_type,
  notes: form.notes?.trim() || null,
  items: lines.value.map((line) => ({
    item_id: line.item_id,
    item_unit_id: line.unit_id,
    quantity: lineQty(line),
  })),
})

const clearErrors = () => {
  errors.payment_type = ''
  generalError.value = ''
  Object.keys(lineErrors).forEach((key) => delete lineErrors[key])
}

const validate = () => {
  clearErrors()
  if (lines.value.length === 0) {
    generalError.value = 'أضف صنفاً واحداً على الأقل.'
    return false
  }
  lines.value.forEach((line) => {
    if (lineQty(line) <= 0) lineErrors[line.item_id] = 'أدخل الكمية.'
  })
  if (!form.payment_type) errors.payment_type = 'اختر نوع الدفع.'
  return Object.keys(lineErrors).length === 0 && !errors.payment_type
}

// ربط أخطاء الخادم (items.N.field) بسطورها في السلة
const applyServerErrors = (response, fallbackMessage) => {
  const fieldErrors = response.data?.errors || {}
  let mapped = false
  Object.entries(fieldErrors).forEach(([key, messages]) => {
    const match = key.match(/^items\.(\d+)\./)
    if (match && lines.value[Number(match[1])]) {
      lineErrors[lines.value[Number(match[1])].item_id] = messages[0]
      mapped = true
    } else if (key === 'payment_type') {
      errors.payment_type = messages[0]
      mapped = true
    }
  })
  if (!mapped) generalError.value = response.data?.message || fallbackMessage
}

const openReview = async () => {
  if (!validate()) return
  previewing.value = true
  try {
    const response = await repPortalService.previewSale({
      ...buildPayload(),
      customer_id: customerId.value,
    })
    preview.value = response.data.data
    step.value = 'review'
  } catch (error) {
    const response = error?.response
    if (response?.status === 422) {
      applyServerErrors(response, 'تعذر مراجعة الطلب.')
    } else {
      generalError.value =
        response?.data?.message || 'تعذر الاتصال بالخادم. الطلب محفوظ على جهازك، حاول مرة أخرى.'
    }
  } finally {
    previewing.value = false
  }
}

const submit = async () => {
  submitting.value = true
  generalError.value = ''
  try {
    const result = isEdit.value
      ? await repStore.saveSale(buildPayload(), editingSale.value.id)
      : await repStore.saveSale({
          ...buildPayload(),
          uuid: requestId.value,
          customer_id: customerId.value,
        })
    savedSale.value = result.data
    doneMessage.value = isEdit.value ? 'تم تعديل الطلب' : result.message || 'تم إرسال الطلب'
    localStorage.removeItem(cartKey.value)
    step.value = 'done'
  } catch (error) {
    step.value = 'form'
    const response = error?.response
    if (response?.status === 422) {
      applyServerErrors(response, 'تعذر حفظ الطلب.')
    } else if (response?.status === 403) {
      generalError.value = response.data?.message || 'لا يمكن تعديل هذا الطلب بعد اعتماده.'
    } else {
      generalError.value =
        'تعذر الاتصال بالخادم. الطلب محفوظ على جهازك، أعد الإرسال عند توفر الشبكة.'
    }
  } finally {
    submitting.value = false
  }
}

// --- التحميل ---
const linesFromSale = (sale) =>
  (sale.items || []).map((row) => ({
    item_id: row.item_id,
    item_name: row.item_name,
    // الوحدة المحفوظة فقط؛ تُحدَّث الوحدات والرصيد عند إضافة الصنف من الكتالوج
    units: [
      {
        id: row.item_unit_id,
        unit_name: row.unit_name,
        conversion_factor: 1,
        price: row.unit_price,
        available: null,
      },
    ],
    unit_id: row.item_unit_id,
    qtyText: formatQty(Number(row.quantity)),
    tracks_stock: false,
    sellable_stock: null,
  }))

const load = async () => {
  loading.value = true
  loadError.value = ''
  try {
    if (!repStore.summary) await repStore.fetchSummary()

    if (isEdit.value) {
      const response = await repPortalService.getSale(route.params.saleId)
      editingSale.value = response.data.data
      if (!editingSale.value.can_edit) {
        loadError.value = 'تم اعتماد هذا الطلب ولا يمكن تعديله من التطبيق.'
        return
      }
      customerId.value = editingSale.value.customer?.id
    }

    await repStore.fetchCustomer(customerId.value)
    customer.value = repStore.customerDetails?.customer || null
    if (!customer.value) {
      loadError.value = repStore.error || 'تعذر تحميل بيانات العميل.'
      return
    }

    if (isEdit.value) {
      form.payment_type = editingSale.value.payment_type === 'cash' ? 'cash' : 'credit'
      form.notes = editingSale.value.notes || ''
      lines.value = linesFromSale(editingSale.value)
      cartReady.value = true
    } else {
      const stored = localStorage.getItem(cartKey.value)
      const parsed = stored ? JSON.parse(stored) : null
      if (parsed?.lines?.length) {
        cartRestore.value = parsed
      } else {
        cartReady.value = true
      }
    }

    if (saleContext.value.enabled) fetchCatalog()
  } catch (error) {
    loadError.value = error?.response?.data?.message || 'تعذر تحميل البيانات. تحقق من الشبكة.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => clearTimeout(searchTimer))
</script>
