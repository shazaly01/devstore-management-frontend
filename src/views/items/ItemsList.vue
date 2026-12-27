<!--src/views/items/ItemsList.vue-->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">دليل الأصناف والاسعار</h1>
        <p class="text-xs text-text-muted mt-1">
          إدارة المنتجات المخزنية، الخدمات، المواد الخام، وربط الباركودات وفئات الأسعار اللانهائية
        </p>
      </div>

      <div class="flex items-center gap-3 flex-wrap">
        <!-- زر تفعيل وضع الجرد السريع -->
        <AppButton
          v-if="canUseQuickCount"
          :variant="quickCountActive ? 'secondary' : 'outline'"
          @click="toggleQuickCountMode"
        >
          <ClipboardDocumentCheckIcon class="h-4 w-4 ml-1.5" />
          {{ quickCountActive ? 'إيقاف الجرد السريع' : 'وضع الجرد السريع' }}
        </AppButton>

        <!-- زر فتح نافذة استيراد الإكسيل -->
        <AppButton
          v-if="authStore.can('item.create')"
          variant="outline"
          @click="isImportModalOpen = true"
        >
          <ArrowUpTrayIcon class="h-4 w-4 ml-1.5" />
          استيراد من إكسيل
        </AppButton>

        <!-- زر إضافة صنف جديد يدوياً -->
        <AppButton v-if="authStore.can('item.create')" @click="navigateToCreateForm">
          إضافة صنف جديد
        </AppButton>
      </div>
    </div>

    <!-- شريط التحكم في جلسة الجرد السريع -->
    <QuickCountBar
      v-if="quickCountActive"
      :mode="quickCountMode"
      :draft-number="activeDraftNumber"
      :counted-items-count="countedUniqueItemsCount"
      :scan-auto-add="scanAutoAdd"
      :uncounted-only="uncountedOnly"
      :is-blind-count="settingStore.isBlindCountEnabled"
      :loading-draft="loadingDraft"
      :can-opening-stock="canOpeningStockDraft"
      :can-stock-adjustment="canStockAdjustmentDraft"
      @update:mode="switchQuickCountMode"
      @update:scan-auto-add="scanAutoAdd = $event"
      @update:uncounted-only="toggleUncountedOnly"
      @open-review="openReviewModal"
      @exit="exitQuickCountMode"
    />

    <ItemsFilter
      ref="itemsFilterRef"
      :storeId="storeId"
      :searchQuery="searchQuery"
      :typeFilter="typeFilter"
      :statusFilter="statusFilter"
      @update:storeId="updateStoreId"
      @update:searchQuery="updateSearchQuery"
      @update:typeFilter="updateTypeFilter"
      @update:statusFilter="updateStatusFilter"
      @search-enter="handleSearchEnter"
    />

    <ItemsTable
      :items="items"
      :pagination="pagination"
      :loading="loading"
      :quick-count-active="quickCountActive"
      :quick-count-mode="quickCountMode"
      :counted-map="countedMap"
      :is-blind-count="settingStore.isBlindCountEnabled"
      @page-change="handlePageChange"
      @edit-item="navigateToEditForm"
      @delete-item="openDeleteDialog"
      @edit-reorder-level="openReorderLevelModal"
      @row-clicked="handleRowClicked"
    />

    <!-- نافذة الإدخال السريع للكميات (أول المدة / تسوية جردية) -->
    <QuickCountModal
      v-model="isQuickCountModalOpen"
      :item="selectedItemForCount"
      :mode="quickCountMode"
      :existing-lines="selectedItemExistingLines"
      :preferred-unit-id="preferredScanUnitId"
      :is-batches-enabled="settingStore.isBatchesEnabled"
      :is-blind-count="settingStore.isBlindCountEnabled"
      :has-next-item="hasNextStockableItem"
      :can-switch-to-adjustment="canStockAdjustmentDraft"
      :saving="savingQuickCountItem"
      @save="handleSaveQuickCountItem"
      @switch-mode="handleSwitchModeFromModal"
    />

    <!-- نافذة تعديل الأسعار السريع عند الضغط على سطر الصنف -->
    <QuickPriceModal
      v-model="isQuickPriceModalOpen"
      :item="selectedItemForPrice"
      :price-lists="priceListStore.priceLists"
      :used-unit-ids="usedPriceUnitIds"
      :has-next-item="hasNextPriceItem"
      :saving="savingQuickPrice"
      :server-error="quickPriceError"
      @save="handleSaveQuickPrice"
      @full-edit="navigateToEditForm"
    />

    <!-- نافذة مراجعة واعتماد جلسة الجرد السريع -->
    <QuickCountReviewModal
      v-model="isReviewModalOpen"
      :mode="quickCountMode"
      :draft="activeDraft"
      :review-data="reviewData"
      :loading-review="loadingReview"
      :confirming="confirmingDraft"
      :can-confirm="canConfirmActiveMode"
      @remove-line="handleRemoveDraftLine"
      @confirm="handleConfirmDraft"
    />

    <!-- نافذة استيراد الإكسيل الذكية والمطابقة التفاعلية للأصناف -->
    <ExcelImportModal
      v-model="isImportModalOpen"
      title="استيراد الأصناف ووحداتها وأسعارها من ملف إكسيل"
      :target-fields="itemImportFields"
      :submit-handler="handleImportSubmit"
      @success="handleImportSuccess"
    />

    <!-- نافذة حوارية منبثقة لإدخال وتعديل حد الطلب -->
    <div
      v-if="isReorderModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <div class="w-full max-w-md animate-fade-in">
        <AppCard>
          <div class="mb-4">
            <h3 class="text-lg font-bold text-text-primary">ضبط حد الطلب اللوجستي</h3>
            <p class="text-xs text-text-muted mt-1">
              تحديد الحد الأدنى المسموح به للصنف
              <span class="font-bold text-primary">"{{ selectedItemForReorder?.name }}"</span> داخل
              المخزن الحالي.
            </p>
          </div>

          <div class="space-y-4 my-2">
            <div>
              <label class="block text-xs font-bold text-text-secondary mb-1.5">
                <template v-if="selectedItemForReorder?.store_wholesale_only">
                  حد الطلب المقترح (بوحدة الجملة: {{ selectedItemForReorder?.display_unit_name }})
                </template>
                <template v-else>
                  حد الطلب المقترح (بالوحدة الصغرى: {{ selectedItemForReorder?.base_unit_name }})
                </template>
              </label>
              <AppInput
                type="number"
                v-model.number="reorderLevelForm.reorder_level"
                placeholder="مثال: 10"
                min="0"
                :error="itemStore.validationErrors?.reorder_level?.[0]"
              />
            </div>
          </div>

          <div class="flex justify-end items-center gap-2 mt-5 pt-3 border-t border-surface-border">
            <AppButton
              variant="secondary"
              size="sm"
              @click="closeReorderLevelModal"
              :disabled="modalSubmitting"
            >
              إلغاء الأمر
            </AppButton>
            <AppButton
              variant="primary"
              size="sm"
              @click="submitReorderLevel"
              :loading="modalSubmitting"
            >
              حفظ وتثبيت الحد
            </AppButton>
          </div>
        </AppCard>
      </div>
    </div>

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف واستبعاد الصنف"
      :message="`هل أنت متأكد من رغبتك في حذف الصنف '${itemToDelete?.name}' من النظام؟ سيترتب على هذا الإجراء تعطيل مصفوفة وحداته وأسعاره، ولا يمكن إتمامه نهائياً في حال وجود حركات مخزنية أو مالية معلقة عليه بالملفات المرتبطة.`"
      @confirmed="deleteSelectedItem"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, reactive, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useItemStore } from '@/stores/itemStore'
import { usePriceListStore } from '@/stores/priceListStore'
import { useStoreStore } from '@/stores/storeStore'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import { useOpeningStockStore } from '@/stores/openingStockStore'
import { useStockAdjustmentStore } from '@/stores/stockAdjustmentStore'
import itemService from '@/services/itemService'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { ArrowUpTrayIcon, ClipboardDocumentCheckIcon } from '@heroicons/vue/24/outline'

// استيراد مكونات موديول الأصناف والقطع المشتركة الموحدة للواجهة
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppCard from '@/components/ui/AppCard.vue'
import ItemsFilter from './ItemsFilter.vue'
import ItemsTable from './ItemsTable.vue'
import QuickCountBar from './components/QuickCountBar.vue'
import QuickCountModal from './components/QuickCountModal.vue'
import QuickCountReviewModal from './components/QuickCountReviewModal.vue'
import QuickPriceModal from './components/QuickPriceModal.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import ExcelImportModal from '@/components/ui/ExcelImportModal.vue'

const router = useRouter()
const itemStore = useItemStore()
const priceListStore = usePriceListStore()
const storeStore = useStoreStore()
const authStore = useAuthStore()
const settingStore = useSettingStore()
const openingStockStore = useOpeningStockStore()
const stockAdjustmentStore = useStockAdjustmentStore()
const toast = useToast()

// استخراج الحالات الحركية والمصفوفات من الستور
const { items, loading, pagination } = storeToRefs(itemStore)

const itemsFilterRef = ref(null)

// متغيرات التصفية والبحث المحلي والمخازن
const storeId = ref('')
const searchQuery = ref('')
const typeFilter = ref('')
const statusFilter = ref('')
let searchTimeout = null

// --- حالات وضع الجرد السريع وحفظها في المتصفح ---
const getQuickCountStorageKey = () => `devstore_quick_count_prefs_${authStore.user?.id || 'default'}`

const quickCountActive = ref(false)
const quickCountMode = ref('stock_adjustment') // 'opening_stock' | 'stock_adjustment'
const activeDraft = ref(null) // null = لم يُحفظ أي صنف بعد؛ المسودة تُفتح مع أول صنف
const draftReady = ref(false) // تأكدنا من الخادم من وجود جرد جارٍ للمخزن أو عدمه
const loadingDraft = ref(false)
let draftSession = 0 // يتغير مع كل تبديل مخزن أو وضع لتجاهل الردود المتأخرة
const scanAutoAdd = ref(false)
const uncountedOnly = ref(false)
const quickCountPrefsLoaded = ref(false)

const readQuickCountPrefs = () => {
  try {
    const raw = localStorage.getItem(getQuickCountStorageKey())
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const persistQuickCountPrefs = () => {
  if (!quickCountPrefsLoaded.value) return
  try {
    localStorage.setItem(
      getQuickCountStorageKey(),
      JSON.stringify({
        active: Boolean(quickCountActive.value),
        mode: quickCountMode.value,
        storeId: storeId.value || null,
        scanAutoAdd: Boolean(scanAutoAdd.value),
        uncountedOnly: Boolean(uncountedOnly.value),
      }),
    )
  } catch {
    // تجاهل أخطاء مساحة أو خصوصية المتصفح
  }
}

watch(
  [quickCountActive, quickCountMode, storeId, scanAutoAdd, uncountedOnly],
  () => {
    persistQuickCountPrefs()
  },
)

const isQuickCountModalOpen = ref(false)
const selectedItemForCount = ref(null)
const preferredScanUnitId = ref(null)
const savingQuickCountItem = ref(false)

const isReviewModalOpen = ref(false)
const reviewData = ref(null)
const loadingReview = ref(false)
const confirmingDraft = ref(false)

const canOpeningStockDraft = computed(
  () =>
    authStore.can('opening_stock.draft') ||
    authStore.can('opening_stock.create') ||
    authStore.can('opening_stock.confirm'),
)

const canStockAdjustmentDraft = computed(
  () =>
    authStore.can('stock_adjustment.draft') ||
    authStore.can('stock_adjustment.create') ||
    authStore.can('stock_adjustment.confirm'),
)

const canUseQuickCount = computed(
  () => canOpeningStockDraft.value || canStockAdjustmentDraft.value,
)

const canConfirmActiveMode = computed(() =>
  quickCountMode.value === 'opening_stock'
    ? authStore.can('opening_stock.confirm')
    : authStore.can('stock_adjustment.confirm'),
)

const activeDraftNumber = computed(
  () => activeDraft.value?.opening_number || activeDraft.value?.adjustment_number || '',
)

const countedMap = computed(() => {
  const map = {}
  const draftItems = activeDraft.value?.items || []
  for (const line of draftItems) {
    if (!map[line.item_id]) {
      map[line.item_id] = { lines: [], summaryParts: [] }
    }
    map[line.item_id].lines.push(line)
    const qty =
      quickCountMode.value === 'opening_stock'
        ? Number(line.quantity || 0)
        : Number(line.physical_quantity || 0)
    const fmt = Number.isInteger(qty) ? qty : Number(qty.toFixed(4))
    const batchTag = line.batch_number ? `[${line.batch_number}] ` : ''
    map[line.item_id].summaryParts.push(`${batchTag}${fmt} ${line.unit_name || ''}`.trim())
  }
  const result = {}
  for (const [id, entry] of Object.entries(map)) {
    result[id] = {
      lines: entry.lines,
      summary: entry.summaryParts.join(' + '),
    }
  }
  return result
})

const countedUniqueItemsCount = computed(() => Object.keys(countedMap.value).length)

const selectedItemExistingLines = computed(() => {
  if (!selectedItemForCount.value) return []
  return countedMap.value[selectedItemForCount.value.id]?.lines || []
})

const stockableItemsInPage = computed(() =>
  items.value.filter((i) => i.item_type !== 'service' && !i.is_composite),
)

const hasNextStockableItem = computed(() => {
  if (!selectedItemForCount.value) return false
  const list = stockableItemsInPage.value
  const idx = list.findIndex((i) => Number(i.id) === Number(selectedItemForCount.value.id))
  return idx >= 0 && idx < list.length - 1
})

const playScanBeep = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.09)
  } catch {
    // تجاهل أي تقييد صوتي من المتصفح
  }
}

const focusSearchBox = () => {
  nextTick(() => {
    itemsFilterRef.value?.focusSearch?.()
  })
}

const getDraftStore = () =>
  quickCountMode.value === 'opening_stock' ? openingStockStore : stockAdjustmentStore

const resetDraftSession = () => {
  draftSession += 1
  activeDraft.value = null
  draftReady.value = false
  loadingDraft.value = false
}

// قراءة الجرد الجاري للمخزن فقط، دون إنشاء أي مسودة
const loadActiveDraft = async () => {
  resetDraftSession()
  if (!storeId.value || !quickCountActive.value) return
  const session = draftSession
  loadingDraft.value = true
  try {
    const draft = await getDraftStore().fetchActiveDraft(storeId.value)
    if (session !== draftSession) return
    activeDraft.value = draft
    draftReady.value = true
  } catch {
    if (session !== draftSession) return
    toast.error('تعذر تحميل جلسة الجرد السريع للمخزن المحدد.')
  } finally {
    if (session === draftSession) loadingDraft.value = false
  }
}

// لا يبدأ العدّ قبل معرفة ما إذا كان للمخزن جرد جارٍ، مع إعادة المحاولة إن فشل التحميل سابقاً
const ensureDraftReady = async () => {
  if (loadingDraft.value) {
    toast.info('جاري تحميل جلسة الجرد، حاول بعد لحظة.')
    return false
  }
  if (!draftReady.value) await loadActiveDraft()
  return draftReady.value
}

// حفظ صنف في المسودة الجارية، أو فتح المسودة مع أول صنف
const saveItemToDraft = async (payload) => {
  const session = draftSession
  const draftStore = getDraftStore()
  const resp = activeDraft.value?.id
    ? await draftStore.upsertDraftItem(activeDraft.value.id, payload)
    : await draftStore.saveItemToActiveDraft(storeId.value, payload)
  if (session === draftSession) activeDraft.value = resp.draft
  return resp
}

// إذا اعتمد مستخدم آخر المسودة أو حذفها أثناء العدّ: حدّث الجلسة بدل تكرار الحفظ في مستند جديد
const recoverFromStaleDraft = async (err) => {
  const staleId = activeDraft.value?.id
  if (!staleId || ![403, 404, 422].includes(err?.response?.status)) return false

  const session = draftSession
  try {
    const draft = await getDraftStore().fetchActiveDraft(storeId.value)
    if (session !== draftSession || Number(draft?.id) === Number(staleId)) return false
    activeDraft.value = draft
  } catch {
    return false
  }

  isQuickCountModalOpen.value = false
  selectedItemForCount.value = null
  preferredScanUnitId.value = null
  isReviewModalOpen.value = false
  reviewData.value = null
  toast.warning(
    'اعتمد مستخدم آخر مسودة الجرد أو حذفها، ولم يُحفظ آخر إجراء. راجع رصيد الصنف قبل عدّه من جديد.',
  )
  handlePageChange(1)
  return true
}

const exitQuickCountMode = () => {
  quickCountActive.value = false
  resetDraftSession()
  uncountedOnly.value = false
  persistQuickCountPrefs()
  handlePageChange(1)
}

const toggleQuickCountMode = async () => {
  if (quickCountActive.value) {
    exitQuickCountMode()
    return
  }
  if (!storeId.value) {
    toast.warning('يرجى تحديد المخزن أولاً قبل تفعيل وضع الجرد السريع.')
    return
  }
  if (!canStockAdjustmentDraft.value && canOpeningStockDraft.value) {
    quickCountMode.value = 'opening_stock'
  }
  quickCountActive.value = true
  uncountedOnly.value = false
  await loadActiveDraft()
  handlePageChange(1)
  focusSearchBox()
}

const switchQuickCountMode = async (newMode) => {
  if (newMode === quickCountMode.value) return
  quickCountMode.value = newMode
  await loadActiveDraft()
  handlePageChange(1)
  focusSearchBox()
}

const toggleUncountedOnly = (val) => {
  uncountedOnly.value = val
  handlePageChange(1)
}

const handleSwitchModeFromModal = async (newMode) => {
  isQuickCountModalOpen.value = false
  await switchQuickCountMode(newMode)
  if (selectedItemForCount.value && draftReady.value) {
    isQuickCountModalOpen.value = true
  }
}

// متغيرات حالة نافذة حد الطلب المنبثقة اللحظية
const isReorderModalOpen = ref(false)
const selectedItemForReorder = ref(null)
const modalSubmitting = ref(false)
const reorderLevelForm = reactive({
  reorder_level: 0,
})

// تحديث الفلاتر المحلية وجلب البيانات الفورية بناءً على التغيير
const updateStoreId = async (val) => {
  storeId.value = val
  if (quickCountActive.value) {
    await loadActiveDraft()
  }
  handlePageChange(1)
}

const updateSearchQuery = (val) => {
  searchQuery.value = val
  onSearch()
}

const updateTypeFilter = (val) => {
  typeFilter.value = val
  handlePageChange(1)
}

const updateStatusFilter = (val) => {
  statusFilter.value = val
  handlePageChange(1)
}

// آلية البحث الذكي Debouncing لمنع تكرار طلبات السيرفر أثناء قراءة أو كتابة الباركود والاسم
const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 400)
}

// دالة جلب البيانات من الـ API وتحديث المؤشرات الشجرية بناءً على الفلاتر النظيفة
const handlePageChange = (page = 1) => {
  if (!storeId.value) return

  const filters = {
    store_id: storeId.value,
    search: searchQuery.value,
    item_type: typeFilter.value,
    is_active: statusFilter.value,
  }

  if (quickCountActive.value) {
    filters.stockable_only = 1
    if (uncountedOnly.value && activeDraft.value?.id) {
      filters.uncounted_only = 1
      filters.draft_type = quickCountMode.value
      filters.draft_id = activeDraft.value.id
    }
  }

  return itemStore.fetchItems(page, filters).catch(() => {
    toast.error(itemStore.error || 'حدث خطأ غير متوقع أثناء جلب دليل الأصناف.')
  })
}

const openQuickCountForItem = (item, unitId = null) => {
  if (!item) return
  if (item.item_type === 'service' || item.is_composite) {
    toast.warning(`الصنف "${item.name}" غير مخزني ولا يمكن جرده.`)
    return
  }
  selectedItemForCount.value = item
  preferredScanUnitId.value = unitId
  isQuickCountModalOpen.value = true
}

const handleRowClicked = async (item) => {
  if (quickCountActive.value) {
    if (!(await ensureDraftReady())) return
    openQuickCountForItem(item, null)
    return
  }
  await openQuickPriceModal(item)
}

// --- تعديل الأسعار السريع من القائمة ---
const isQuickPriceModalOpen = ref(false)
const selectedItemForPrice = ref(null)
const savingQuickPrice = ref(false)
const quickPriceError = ref('')

const usedPriceUnitIds = ref(null) // null = لم يصل الرد بعد، فلا يُفتح معامل التحويل للتعديل

const nextPriceItem = computed(() => {
  const index = items.value.findIndex((i) => i.id === selectedItemForPrice.value?.id)
  return index >= 0 ? items.value[index + 1] || null : null
})
const hasNextPricePage = computed(
  () => Number(pagination.value?.current_page) < Number(pagination.value?.last_page),
)
const hasNextPriceItem = computed(() => Boolean(nextPriceItem.value) || hasNextPricePage.value)

// معامل الوحدة المستخدمة في مستندات ثابت، والرد المتأخر لصنف سابق يُهمل
const loadUsedPriceUnits = async (itemId) => {
  usedPriceUnitIds.value = null
  try {
    const response = await itemService.find(itemId, { with_unit_usage: 1 })
    if (selectedItemForPrice.value?.id !== itemId) return
    usedPriceUnitIds.value = (response.data?.data?.units || [])
      .filter((unit) => unit.is_used)
      .map((unit) => unit.id)
  } catch {
    // يبقى المعامل للقراءة فقط، ولا يتأثر تعديل الأسعار
  }
}

const selectItemForPrice = (item) => {
  selectedItemForPrice.value = item
  loadUsedPriceUnits(item.id)
}

// الفئات تُجلب مرة واحدة عند أول فتح، وتعذر جلبها لا يمنع تعديل الأسعار المسجلة في الصنف
let priceListsRequest = null
const ensurePriceLists = () => {
  priceListsRequest ??= priceListStore.fetchPriceLists().catch(() => {
    priceListsRequest = null
  })
  return priceListsRequest
}

const openQuickPriceModal = async (item) => {
  if (!authStore.can('item.update')) {
    toast.error('ليست لديك الصلاحيات الإدارية الكافية لتعديل بيانات هذا الصنف ومصفوفته.')
    return
  }
  await ensurePriceLists()
  quickPriceError.value = ''
  selectItemForPrice(item)
  isQuickPriceModalOpen.value = true
}

// تحديث أسعار السطر في مكانه حتى تبقى القائمة على نفس الصفحة والموضع
const applySavedPrices = (savedItem) => {
  const row = items.value.find((i) => i.id === savedItem?.id)
  if (!row) return
  row.profit_margin = savedItem.profit_margin
  row.units = row.units.map((unit) => {
    const saved = (savedItem.units || []).find((u) => u.id === unit.id)
    if (!saved) return unit
    const { price, prices, cost, foreign_cost, conversion_factor, min_allowed_price } = saved
    return { ...unit, price, prices, cost, foreign_cost, conversion_factor, min_allowed_price }
  })
}

// "حفظ والتالي" عند آخر صنف في الصفحة يكمل من أول صنف في الصفحة التالية
const goToNextPriceItem = async () => {
  if (nextPriceItem.value) {
    selectItemForPrice(nextPriceItem.value)
    return true
  }
  if (!hasNextPricePage.value) return false
  await handlePageChange(Number(pagination.value.current_page) + 1)
  if (!items.value[0]) return false
  selectItemForPrice(items.value[0])
  return true
}

const handleSaveQuickPrice = async ({ item, payload, goNext }) => {
  quickPriceError.value = ''
  savingQuickPrice.value = true
  try {
    if (Object.keys(payload).length > 0) {
      const response = await itemService.updatePrices(item.id, payload)
      applySavedPrices(response.data?.data)
      toast.success(`تم تحديث أسعار "${item.name}".`)
    }
  } catch (err) {
    await handleQuickPriceError(err, item)
    savingQuickPrice.value = false
    return
  }

  const movedToNext = goNext && (await goToNextPriceItem())
  savingQuickPrice.value = false
  if (movedToNext) return
  isQuickPriceModalOpen.value = false
  if (searchQuery.value) focusSearchBox()
}

const handleQuickPriceError = async (err, item) => {
  const errors = err?.response?.data?.errors
  const message =
    (errors && Object.values(errors)[0]?.[0]) ||
    err?.response?.data?.message ||
    'تعذر حفظ الأسعار، تأكد من الاتصال وحاول مرة أخرى.'

  // تعارض مع مستخدم آخر: تُعرض الأسعار الحالية ليعيد المستخدم تعديله عليها
  if (errors?.prices || errors?.units) {
    try {
      const fresh = await itemService.find(item.id, { with_unit_usage: 1 })
      const freshItem = fresh.data?.data
      applySavedPrices(freshItem)
      usedPriceUnitIds.value = (freshItem?.units || []).filter((u) => u.is_used).map((u) => u.id)
      selectedItemForPrice.value = { ...(items.value.find((i) => i.id === item.id) || item) }
    } catch {
      // تبقى الأسعار المعروضة كما هي مع ظهور رسالة التعارض
    }
  }
  quickPriceError.value = message
}

const findBarcodeMatch = (itemList, rawCode) => {
  const code = String(rawCode || '').trim()
  if (!code) return null
  for (const item of itemList) {
    for (const u of item.units || []) {
      const barcodes = u.barcodes || []
      if (barcodes.some((b) => String(b).trim() === code)) {
        return { item, unit: u }
      }
    }
  }
  return null
}

const handleSearchEnter = async (rawValue) => {
  if (!quickCountActive.value || !storeId.value) return
  const query = String(rawValue || '').trim()
  if (!query) return
  if (!(await ensureDraftReady())) return
  clearTimeout(searchTimeout)

  try {
    const res = await itemService.get(1, {
      store_id: storeId.value,
      search: query,
      stockable_only: 1,
    })
    const results = res.data?.data || []
    if (results.length === 0) {
      toast.warning(`لم يتم العثور على صنف مخزني مطابق لـ "${query}".`)
      return
    }

    const barcodeMatch = findBarcodeMatch(results, query)
    if (barcodeMatch) {
      const { item, unit } = barcodeMatch
      const usesBatch =
        settingStore.isBatchesEnabled &&
        (item.uses_batch_tracking ?? (item.track_batches !== false && !item.is_composite))

      if (scanAutoAdd.value && !usesBatch) {
        const line =
          quickCountMode.value === 'opening_stock'
            ? {
                item_unit_id: Number(unit.id),
                quantity: 1,
                unit_cost: Number(unit.cost || 0),
              }
            : {
                item_unit_id: Number(unit.id),
                physical_quantity: 1,
                unit_cost: Number(unit.cost || 0),
              }

        savingQuickCountItem.value = true
        try {
          const resp = await saveItemToDraft({
            item_id: Number(item.id),
            mode: 'add',
            lines: [line],
          })
          if (resp.warnings?.length) toast.warning(resp.warnings[0])
          playScanBeep()
          toast.success(`+1 ${unit.unit_name} من "${item.name}"`)
          searchQuery.value = ''
          focusSearchBox()
          if (uncountedOnly.value) handlePageChange(1)
        } catch (err) {
          if (await recoverFromStaleDraft(err)) return
          toast.error('تعذر تنفيذ العدّ التلقائي لهذا الصنف.')
        } finally {
          savingQuickCountItem.value = false
        }
        return
      }

      openQuickCountForItem(item, unit.id)
      return
    }

    if (results.length === 1) {
      openQuickCountForItem(results[0], null)
    }
  } catch {
    toast.error('تعذر البحث عن الباركود.')
  }
}

const handleSaveQuickCountItem = async ({ payload, goNext }) => {
  if (!draftReady.value) return
  savingQuickCountItem.value = true
  try {
    const resp = await saveItemToDraft(payload)
    if (resp.warnings?.length) {
      toast.warning(resp.warnings[0])
    } else {
      toast.success(
        quickCountMode.value === 'opening_stock'
          ? 'تم حفظ رصيد أول المدة في المسودة.'
          : 'تم حفظ عدّ الصنف في مسودة الجرد.',
      )
    }

    if (goNext) {
      const list = stockableItemsInPage.value
      const idx = list.findIndex((i) => Number(i.id) === Number(payload.item_id))
      if (idx >= 0 && idx < list.length - 1) {
        selectedItemForCount.value = list[idx + 1]
        preferredScanUnitId.value = null
        return
      }
    }

    isQuickCountModalOpen.value = false
    selectedItemForCount.value = null
    preferredScanUnitId.value = null
    if (uncountedOnly.value) {
      handlePageChange(pagination.value?.current_page || 1)
    }
    searchQuery.value = ''
    focusSearchBox()
  } catch (err) {
    if (await recoverFromStaleDraft(err)) return
    const msg =
      err?.response?.data?.message ||
      (quickCountMode.value === 'opening_stock'
        ? openingStockStore.error
        : stockAdjustmentStore.error) ||
      'تعذر حفظ عدّ الصنف.'
    toast.error(msg)
  } finally {
    savingQuickCountItem.value = false
  }
}

const openReviewModal = async () => {
  if (!activeDraft.value?.id) return
  isReviewModalOpen.value = true
  reviewData.value = null

  if (quickCountMode.value === 'stock_adjustment') {
    loadingReview.value = true
    try {
      const data = await stockAdjustmentStore.fetchDraftReview(activeDraft.value.id)
      activeDraft.value = data.adjustment
      reviewData.value = data
    } catch (err) {
      if (await recoverFromStaleDraft(err)) return
      toast.error('تعذر تحميل تقرير مراجعة المسودة.')
    } finally {
      loadingReview.value = false
    }
  }
}

const handleRemoveDraftLine = async (lineId) => {
  if (!activeDraft.value?.id) return
  try {
    activeDraft.value = await getDraftStore().removeDraftItem(activeDraft.value.id, lineId)
    if (!activeDraft.value) {
      // حُذف آخر صنف فأُلغيت المسودة معه
      isReviewModalOpen.value = false
      reviewData.value = null
      toast.success('تم حذف آخر صنف وإلغاء المسودة الفارغة.')
    } else {
      if (quickCountMode.value === 'stock_adjustment') {
        reviewData.value = await stockAdjustmentStore.fetchDraftReview(activeDraft.value.id)
      }
      toast.success('تم حذف السطر من المسودة.')
    }
    if (uncountedOnly.value) handlePageChange(pagination.value?.current_page || 1)
  } catch (err) {
    if (await recoverFromStaleDraft(err)) return
    toast.error('تعذر حذف السطر من المسودة.')
  }
}

const handleConfirmDraft = async (options) => {
  if (!activeDraft.value?.id) return
  confirmingDraft.value = true
  try {
    if (quickCountMode.value === 'opening_stock') {
      const resp = await openingStockStore.confirmOpeningStock(activeDraft.value.id, {
        notes: options.notes,
      })
      toast.success(
        `تم اعتماد وترحيل بضاعة أول المدة (${resp.data?.opening_number || ''}) وتوليد القيد المحاسبي بنجاح.`,
      )
    } else {
      const resp = await stockAdjustmentStore.confirmStockAdjustment(activeDraft.value.id, {
        notes: options.notes,
        movement_resolution: options.movement_resolution,
        zero_uncounted: options.zero_uncounted,
      })
      toast.success(
        `تم اعتماد وترحيل التسوية الجردية (${resp.data?.adjustment_number || ''}) وتوليد القيد المحاسبي بنجاح.`,
      )
    }

    isReviewModalOpen.value = false
    reviewData.value = null
    uncountedOnly.value = false
    await loadActiveDraft()
    handlePageChange(1)
  } catch (err) {
    if (await recoverFromStaleDraft(err)) return
    const msg =
      err?.response?.data?.message ||
      (quickCountMode.value === 'opening_stock'
        ? openingStockStore.error
        : stockAdjustmentStore.error) ||
      'فشل اعتماد وترحيل مستند الجرد.'
    toast.error(msg)
  } finally {
    confirmingDraft.value = false
  }
}

// دورة حياة المكون الحصر التزامني: جلب المخازن أولاً -> اختيار الأول تلقائياً -> البحث عن الأصناف
onMounted(async () => {
  settingStore.fetchRuntimeSettings()

  if (storeStore.stores.length === 0) {
    try {
      await storeStore.fetchStores(1, { per_page: 1000 })
    } catch (err) {
      toast.error('حدث خطأ أثناء جلب قائمة المخازن المهيأة للنظام.')
      console.error(err)
    }
  }

  // استعادة تفضيلات وضع الجرد السريع والمخزن المحفوظة في المتصفح
  const savedPrefs = readQuickCountPrefs()

  if (storeStore.stores.length > 0) {
    if (authStore.isStoreLocked) {
      storeId.value = authStore.userStoreId
    } else if (
      savedPrefs?.storeId &&
      storeStore.stores.some((s) => Number(s.id) === Number(savedPrefs.storeId))
    ) {
      storeId.value = Number(savedPrefs.storeId)
    } else {
      storeId.value = storeStore.stores[0].id
    }
  }

  if (savedPrefs && canUseQuickCount.value) {
    scanAutoAdd.value = Boolean(savedPrefs.scanAutoAdd)
    uncountedOnly.value = Boolean(savedPrefs.uncountedOnly)

    const preferredMode =
      savedPrefs.mode === 'opening_stock' || savedPrefs.mode === 'stock_adjustment'
        ? savedPrefs.mode
        : 'stock_adjustment'

    if (preferredMode === 'opening_stock' && canOpeningStockDraft.value) {
      quickCountMode.value = 'opening_stock'
    } else if (preferredMode === 'stock_adjustment' && canStockAdjustmentDraft.value) {
      quickCountMode.value = 'stock_adjustment'
    } else if (canOpeningStockDraft.value) {
      quickCountMode.value = 'opening_stock'
    } else {
      quickCountMode.value = 'stock_adjustment'
    }

    if (savedPrefs.active && storeId.value) {
      quickCountActive.value = true
      await loadActiveDraft()
      focusSearchBox()
    }
  }

  quickCountPrefsLoaded.value = true
  persistQuickCountPrefs()

  // تنفيذ جلب الأصناف بناءً على الحالة المستعادة أو الافتراضية المستقرة للمخزن
  handlePageChange()
})

// --- إعدادات وخريطة حقول استيراد الأصناف من الإكسيل ---
const isImportModalOpen = ref(false)

const itemImportFields = [
  {
    key: 'name',
    label: 'اسم الصنف',
    required: true,
    aliases: ['اسم', 'الصنف', 'المنتج', 'اسم الصنف', 'name', 'item', 'product'],
    description: 'اسم الصنف أو المنتج التجاري',
  },
  {
    key: 'unit_name',
    label: 'وحدة القياس',
    required: false,
    aliases: ['وحدة', 'الوحدة', 'وحدة القياس', 'unit', 'uom'],
    description: 'الوحدة الأساسية (تُعتمد تلقائياً الوحدة رقم 1 المسجلة في النظام عند عدم التحديد)',
  },
  {
    key: 'cost',
    label: 'سعر التكلفة (الشراء)',
    required: false,
    defaultValue: 0,
    aliases: ['تكلفة', 'سعر الشراء', 'سعر التكلفة', 'شراء', 'cost', 'purchase_price', 'costprice'],
    description: 'تكلفة شراء الوحدة الواحدة (افتراضياً 0 في حال عدم التحديد)',
  },
  {
    key: 'price',
    label: 'سعر البيع الافتراضي',
    required: false,
    defaultValue: 0,
    aliases: ['سعر', 'سعر البيع', 'قطاعي', 'بيع', 'price', 'sale_price', 'saleprice'],
    description: 'سعر بيع الوحدة الأساسية (افتراضياً 0 في حال عدم التحديد)',
  },
  {
    key: 'barcode',
    label: 'الباركود',
    required: false,
    aliases: ['باركود', 'كود', 'الباركود', 'barcode', 'code'],
    description: 'رقم أو كود الباركود الدولي أو الداخلي للصنف',
  },
]

const handleImportSubmit = async (payload) => {
  return await itemStore.importItems(payload)
}

const handleImportSuccess = (response) => {
  const resultData = response.data || response
  if (resultData && resultData.created_count !== undefined) {
    toast.success(
      `تمت المعالجة بنجاح: تم إنشاء (${resultData.created_count}) صنف جديد، وتحديث أسعار (${resultData.updated_count}) صنف مسجل مسبقاً.`,
    )
  } else {
    toast.success(response.message || 'تم استيراد الأصناف ومصفوفة أسعارها بنجاح.')
  }
  handlePageChange(1)
}

// --- معالجات إدارة وحفظ نافذة حد الطلب المنبثقة اللحظية ---
const openReorderLevelModal = (item) => {
  selectedItemForReorder.value = item
  reorderLevelForm.reorder_level = item.store_wholesale_only
    ? (item.display_reorder_level ?? 0)
    : (item.reorder_level ?? 0)
  isReorderModalOpen.value = true
}

const closeReorderLevelModal = () => {
  isReorderModalOpen.value = false
  selectedItemForReorder.value = null
  itemStore.validationErrors = null
}

const submitReorderLevel = async () => {
  if (!selectedItemForReorder.value) return

  modalSubmitting.value = true
  try {
    await itemStore.updateItemReorderLevel(selectedItemForReorder.value.id, {
      store_id: Number(storeId.value),
      reorder_level: Number(reorderLevelForm.reorder_level),
    })

    toast.success(`تم تثبيت حد الطلب بنجاح للصنف "${selectedItemForReorder.value.name}".`)

    const targetItem = items.value.find((i) => i.id === selectedItemForReorder.value.id)
    if (targetItem) {
      if (targetItem.store_wholesale_only) {
        const factor = Number(targetItem.display_factor) > 0 ? Number(targetItem.display_factor) : 1
        targetItem.display_reorder_level = reorderLevelForm.reorder_level
        targetItem.reorder_level = Number((Number(reorderLevelForm.reorder_level) * factor).toFixed(4))
      } else {
        targetItem.reorder_level = reorderLevelForm.reorder_level
      }
    }

    closeReorderLevelModal()
  } catch {
    toast.error(itemStore.error || 'عفواً، فشل تحديث حد الطلب، يرجى مراجعة قيم المدخلات.')
  } finally {
    modalSubmitting.value = false
  }
}

// --- توجيه المسارات إلى الشاشات الكاملة (Full Page Form) ---
const navigateToCreateForm = () => {
  router.push('/app/items/create')
}

const navigateToEditForm = (item) => {
  if (!authStore.can('item.update')) {
    toast.error('ليست لديك الصلاحيات الإدارية الكافية لتعديل بيانات هذا الصنف ومصفوفته.')
    return
  }
  router.push(`/app/items/${item.id}/edit`)
}

// --- إدارة حوار نوافذ الحذف والأرشفة الآمنة للأصناف الاستراتيجية ---
const isDeleteDialogOpen = ref(false)
const itemToDelete = ref(null)

const openDeleteDialog = (item) => {
  itemToDelete.value = item
  isDeleteDialogOpen.value = true
}

const deleteSelectedItem = async () => {
  if (itemToDelete.value) {
    try {
      await itemStore.deleteItem(itemToDelete.value.id)
      toast.success(`تم استبعاد وحذف الصنف '${itemToDelete.value.name}' وكافة خلايا مصفوفته بنجاح.`)

      if (items.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch {
      const errorMessage =
        itemStore.error || 'فشلت عملية حذف الصنف لوجود ارتباطات وثيقة وسجلات مخزنية معلقة.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      itemToDelete.value = null
    }
  }
}
</script>
