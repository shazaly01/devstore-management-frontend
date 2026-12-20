// src/composables/useStockAdjustmentFormLogic.js
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStockAdjustmentStore } from '@/stores/stockAdjustmentStore'
import { useStoreStore } from '@/stores/storeStore'
import { useItemStore } from '@/stores/itemStore'
import { useSettingStore } from '@/stores/settingStore'
import { useAuthStore } from '@/stores/authStore'
import { useDynamicDetails } from '@/composables/useDynamicDetails'
import { useToast } from 'vue-toastification'

function getLocalTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function roundQty(value, decimals = 4) {
  const num = Number(value)
  return Number.isFinite(num) ? parseFloat(num.toFixed(decimals)) : 0
}

function normalizeBatchNumber(value) {
  if (value === null || value === undefined) return ''
  return String(value).trim().toUpperCase()
}

function buildValidatedIsoDate(year, month, day = null) {
  const y = Number(year)
  const m = Number(month)

  if (!Number.isInteger(y) || y < 2000 || y > 2199) {
    return { valid: false, isoDate: '' }
  }
  if (!Number.isInteger(m) || m < 1 || m > 12) {
    return { valid: false, isoDate: '' }
  }

  const maxDay = new Date(y, m, 0).getDate()
  const d = day === null ? maxDay : Number(day)

  if (!Number.isInteger(d) || d < 1 || d > maxDay) {
    return { valid: false, isoDate: '' }
  }

  return {
    valid: true,
    isoDate: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
  }
}

/**
 * تحليل ذكي لصيغ تاريخ الصلاحية الصيدلانية (MM/YY, MM/YYYY, MMYY, MMYYYY, DD/MM/YYYY, YYYY-MM-DD)
 * ويحوّل صيغة الشهر والسنة تلقائياً إلى آخر يوم في الشهر وفق المعيار الصيدلاني.
 */
function parseSmartExpiryInput(rawValue) {
  const text = String(rawValue ?? '').trim()
  if (!text) {
    return { valid: true, isoDate: '' }
  }

  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (isoMatch) {
    return buildValidatedIsoDate(isoMatch[1], isoMatch[2], isoMatch[3])
  }

  const dmyMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (dmyMatch) {
    return buildValidatedIsoDate(dmyMatch[3], dmyMatch[2], dmyMatch[1])
  }

  const myMatch = text.match(/^(\d{1,2})[-/](\d{2}|\d{4})$/)
  if (myMatch) {
    const year = myMatch[2].length === 2 ? 2000 + Number(myMatch[2]) : Number(myMatch[2])
    return buildValidatedIsoDate(year, myMatch[1], null)
  }

  const compactShortMatch = text.match(/^(\d{2})(\d{2})$/)
  if (compactShortMatch) {
    return buildValidatedIsoDate(2000 + Number(compactShortMatch[2]), compactShortMatch[1], null)
  }

  const compactLongMatch = text.match(/^(\d{2})(\d{4})$/)
  if (compactLongMatch) {
    return buildValidatedIsoDate(Number(compactLongMatch[2]), compactLongMatch[1], null)
  }

  return { valid: false, isoDate: '' }
}

function compareBatchesFefo(a, b) {
  const dateA = a?.expiry_date ? String(a.expiry_date).substring(0, 10) : '9999-12-31'
  const dateB = b?.expiry_date ? String(b.expiry_date).substring(0, 10) : '9999-12-31'
  if (dateA !== dateB) {
    return dateA.localeCompare(dateB)
  }
  return Number(a?.id || 0) - Number(b?.id || 0)
}

export function useStockAdjustmentFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const toast = useToast()

  const stockAdjustmentStore = useStockAdjustmentStore()
  const storeStore = useStoreStore()
  const itemStore = useItemStore()
  const settingStore = useSettingStore()
  const authStore = useAuthStore()

  const isEdit = computed(() => !!route.params.id)
  const isHydrating = ref(false)
  const isFormLoaded = ref(false)

  // إعدادات نظام التشغيلات (Batches) — تعود بـ false تلقائياً للعملاء القدامى
  const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
  const expiryWarningDays = computed(() => settingStore.expiryWarningDays)

  // حفظ صافي الفارق الأساسي لكل تشغيلة في المستند قيد التعديل لإعادة بناء الرصيد الدفتري التاريخي بدقة
  const originalAdjustmentBatchDiffs = ref({})
  const originalAdjustmentBatchMeta = ref({})

  const form = ref({
    store_id: '',
    adjustment_date: getLocalTodayDate(),
    notes: '',
  })

  const items = ref([])

  // =========================================================================
  // --- دوال تشغيلات الأصناف وحسابات الجرد الدقيق ---
  // =========================================================================

  const getExpiryStatus = (dateValue) => {
    if (!dateValue) return null
    const parsed = parseSmartExpiryInput(dateValue)
    if (!parsed.valid || !parsed.isoDate) return 'invalid'

    const todayStr = getLocalTodayDate()
    if (parsed.isoDate < todayStr) {
      return 'expired'
    }

    const [y, m, d] = parsed.isoDate.split('-').map(Number)
    const [ty, tm, td] = todayStr.split('-').map(Number)
    const targetUtc = Date.UTC(y, m - 1, d)
    const todayUtc = Date.UTC(ty, tm - 1, td)
    const diffDays = Math.floor((targetUtc - todayUtc) / 86400000)

    if (diffDays <= expiryWarningDays.value) {
      return 'expiring_soon'
    }

    return 'valid'
  }

  const resolveItemUsesBatchTracking = (item) => {
    if (!isBatchesEnabled.value || !item) return false
    if (typeof item.uses_batch_tracking === 'boolean') {
      return item.uses_batch_tracking
    }
    if (item.item_type === 'service' || item.is_composite) {
      return false
    }
    if (item.track_batches === false || item.track_batches === 0) {
      return false
    }
    return true
  }

  const getRowUsesBatchTracking = (row) => {
    if (!isBatchesEnabled.value || !row || !row.item_id) return false
    if (typeof row.uses_batch_tracking === 'boolean') {
      return row.uses_batch_tracking
    }
    const matchedItem = itemStore.items.find((i) => Number(i.id) === Number(row.item_id))
    return matchedItem ? resolveItemUsesBatchTracking(matchedItem) : false
  }

  const getRowUnitFactor = (row) => {
    const matchedUnit = row?.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) : 1
    return factor > 0 ? factor : 1
  }

  const getSelectedBatchForRow = (row) => {
    if (!row?.item_batch_id || !Array.isArray(row.available_batches)) return null
    return row.available_batches.find((b) => Number(b.id) === Number(row.item_batch_id)) || null
  }

  /**
   * الرصيد الدفتري بالوحدة الأساسية للتشغيلة قبل تطبيق المستند الحالي (مطابق لـ StockAdjustmentService)
   */
  const getBatchPreAdjustmentBaseQty = (batch) => {
    if (!batch) return 0
    const dbQty = parseFloat(batch.current_quantity) || 0

    if (!isEdit.value) {
      return roundQty(dbQty, 4)
    }

    const bId = Number(batch.id)
    const originalDiff = parseFloat(originalAdjustmentBatchDiffs.value[bId]) || 0
    return roundQty(Math.max(0, dbQty - originalDiff), 4)
  }

  /**
   * فرز التشغيلات لشاشة التسوية الجردية:
   * - التشغيلات ذات الرصيد المتاح (> 0) أولاً حسب الأقرب انتهاءً للصلاحية (FEFO)
   * - تليها التشغيلات ذات الرصيد الصفري (= 0) مرتبة من الأحدث صلاحية لتسهيل التسوية بالزيادة
   */
  const sortBatchesForAdjustment = (batches = []) => {
    if (!Array.isArray(batches)) return []
    return [...batches].sort((a, b) => {
      const qtyA = getBatchPreAdjustmentBaseQty(a)
      const qtyB = getBatchPreAdjustmentBaseQty(b)
      const hasStockA = qtyA > 0.0001 ? 1 : 0
      const hasStockB = qtyB > 0.0001 ? 1 : 0

      if (hasStockA !== hasStockB) {
        return hasStockB - hasStockA
      }

      if (hasStockA === 1) {
        return compareBatchesFefo(a, b)
      }

      const dateA = a?.expiry_date ? String(a.expiry_date).substring(0, 10) : '0000-01-01'
      const dateB = b?.expiry_date ? String(b.expiry_date).substring(0, 10) : '0000-01-01'
      if (dateA !== dateB) {
        return dateB.localeCompare(dateA)
      }
      return Number(b?.id || 0) - Number(a?.id || 0)
    })
  }

  /**
   * دمج تشغيلات المستودع (المتاحة والصفرية) مع أي تشغيلة محفوظة في المستند قيد التعديل
   */
  const buildMergedBatchesForItem = (itemId, rawStoreBatches = [], fallbackRow = null) => {
    const map = new Map()

    if (Array.isArray(rawStoreBatches)) {
      rawStoreBatches.forEach((b) => {
        const bId = Number(b.id)
        if (!bId) return
        map.set(bId, {
          ...b,
          id: bId,
          batch_number: normalizeBatchNumber(b.batch_number),
          expiry_date: b.expiry_date ? String(b.expiry_date).substring(0, 10) : null,
          current_quantity: parseFloat(b.current_quantity) || 0,
          is_active: b.is_active !== false,
        })
      })
    }

    Object.values(originalAdjustmentBatchMeta.value).forEach((meta) => {
      if (Number(meta.item_id) !== Number(itemId)) return
      const bId = Number(meta.id)
      if (!map.has(bId)) {
        map.set(bId, {
          id: bId,
          item_id: Number(itemId),
          batch_number: normalizeBatchNumber(meta.batch_number) || `#${bId}`,
          expiry_date: meta.expiry_date ? String(meta.expiry_date).substring(0, 10) : null,
          current_quantity: parseFloat(meta.current_quantity) || 0,
          is_active: true,
        })
      }
    })

    if (fallbackRow?.item_batch_id) {
      const bId = Number(fallbackRow.item_batch_id)
      if (!map.has(bId)) {
        map.set(bId, {
          id: bId,
          item_id: Number(itemId),
          batch_number: normalizeBatchNumber(fallbackRow.batch_number) || `#${bId}`,
          expiry_date: fallbackRow.expiry_date
            ? String(fallbackRow.expiry_date).substring(0, 10)
            : null,
          current_quantity: parseFloat(fallbackRow._saved_batch_current_qty) || 0,
          is_active: true,
        })
      }
    }

    return sortBatchesForAdjustment(Array.from(map.values()))
  }

  /**
   * احتساب الكمية الدفترية بوحدة الجرد:
   * - للعملاء القدامى أو الأصناف المستثناة: نفس الحساب الأصلي تماماً (base_stock / factor).
   * - لأصناف التشغيلات: رصيد التشغيلة المختارة فقط (أو 0 للتشغيلة الجديدة الفائضة).
   */
  const computeRowBookQty = (row) => {
    if (!row || !row.item_id) return 0
    const factor = getRowUnitFactor(row)

    if (!isBatchesEnabled.value || !getRowUsesBatchTracking(row)) {
      if (row.base_stock === null || row.base_stock === undefined) return 0
      return parseFloat((row.base_stock / factor).toFixed(2))
    }

    if (row.is_new_batch_mode || !row.item_batch_id) {
      return 0
    }

    const selectedBatch = getSelectedBatchForRow(row)
    if (!selectedBatch) {
      return roundQty((parseFloat(row.batch_base_book_qty) || 0) / factor, 4)
    }

    const preBase = getBatchPreAdjustmentBaseQty(selectedBatch)
    return roundQty(preBase / factor, 4)
  }

  const computeRowDifference = (row) => {
    const physical = parseFloat(row.physical_quantity) || 0
    const book = computeRowBookQty(row)
    const decimals = isBatchesEnabled.value && getRowUsesBatchTracking(row) ? 4 : 2
    return roundQty(physical - book, decimals)
  }

  const recalculateRowQuantities = (row) => {
    if (!row || !row.item_id) return

    if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
      if (row.is_new_batch_mode || !row.item_batch_id) {
        row.batch_base_book_qty = 0
      } else {
        const selected = getSelectedBatchForRow(row)
        if (selected) {
          row.batch_base_book_qty = getBatchPreAdjustmentBaseQty(selected)
        }
      }
    }

    row.book_quantity = computeRowBookQty(row)
    row.quantity_difference = computeRowDifference(row)
  }

  /**
   * اختيار أول تشغيلة ذات رصيد متاح (> 0) غير مستخدمة في أسطر أخرى لنفس الصنف
   * بينما تبقى التشغيلات الصفرية متاحة للاختيار اليدوي عند الرغبة في تسويتها بالزيادة
   */
  const pickNextUnusedBatchForItem = (itemId, availableBatches = [], excludeIndex = -1) => {
    if (!Array.isArray(availableBatches) || availableBatches.length === 0) return null

    const usedBatchIds = new Set()
    items.value.forEach((r, idx) => {
      if (idx === excludeIndex) return
      if (Number(r.item_id) === Number(itemId) && r.item_batch_id) {
        usedBatchIds.add(Number(r.item_batch_id))
      }
    })

    return (
      availableBatches.find(
        (b) => !usedBatchIds.has(Number(b.id)) && getBatchPreAdjustmentBaseQty(b) > 0.0001,
      ) || null
    )
  }

  /**
   * بصمة موحدة للتشغيلة (itemId|batch_number|expiry_date) بغض النظر عن وحدة الجرد
   * مطابقة تماماً لقواعد StoreStockAdjustmentRequest و UpdateStockAdjustmentRequest
   */
  const getRowBatchSignature = (row) => {
    if (!getRowUsesBatchTracking(row)) return null

    const itemId = Number(row.item_id)
    if (!itemId) return null

    if (!row.is_new_batch_mode && row.item_batch_id) {
      const selected = getSelectedBatchForRow(row)
      const batchNo = normalizeBatchNumber(selected?.batch_number ?? row.batch_number)
      const expiryRaw = selected?.expiry_date ?? row.expiry_date
      const parsedExpiry = parseSmartExpiryInput(expiryRaw)

      if (batchNo && parsedExpiry.valid && parsedExpiry.isoDate) {
        return `${itemId}|${batchNo}|${parsedExpiry.isoDate}`
      }
      return `id:${itemId}|${row.item_batch_id}`
    }

    const normalizedBatch = normalizeBatchNumber(row.batch_number)
    const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
    if (!normalizedBatch || !parsedExpiry.valid || !parsedExpiry.isoDate) {
      return null
    }

    return `${itemId}|${normalizedBatch}|${parsedExpiry.isoDate}`
  }

  const duplicateBatchRowIndexes = computed(() => {
    const duplicates = new Set()
    if (!isBatchesEnabled.value) return duplicates

    const firstIndexBySignature = new Map()
    items.value.forEach((row, index) => {
      const sig = getRowBatchSignature(row)
      if (!sig) return

      if (firstIndexBySignature.has(sig)) {
        duplicates.add(firstIndexBySignature.get(sig))
        duplicates.add(index)
      } else {
        firstIndexBySignature.set(sig, index)
      }
    })

    return duplicates
  })

  const isRowBatchDuplicate = (index) => duplicateBatchRowIndexes.value.has(index)

  const isRowBatchMissing = (row) => {
    if (!getRowUsesBatchTracking(row)) return false
    if (!row.is_new_batch_mode && row.item_batch_id) return false

    const batchNo = normalizeBatchNumber(row.batch_number)
    const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
    return !batchNo || !parsedExpiry.valid || !parsedExpiry.isoDate
  }

  const isRowPhysicalInvalid = (row) => {
    if (!row || !row.item_id) return false
    const val = parseFloat(row.physical_quantity)
    return isNaN(val) || val < 0
  }

  /**
   * معالجة تغيير قائمة التشغيلات (تشغيلة قائمة أو وضع إضافة تشغيلة جديدة كفائض)
   * مع ضبط الكمية الفعلية مبدئياً على دفتري التشغيلة المختارة لتفادي الفروقات الوهمية
   */
  const handleBatchSelectChange = (row, rawValue) => {
    if (!row) return

    if (rawValue === '__NEW__') {
      row.is_new_batch_mode = true
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row.batch_base_book_qty = 0
      row.physical_quantity = 0
      row._batchTouched = false
      row._expiryTouched = false
      recalculateRowQuantities(row)
      return
    }

    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      row.is_new_batch_mode = false
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      row.batch_base_book_qty = 0
      row.physical_quantity = 0
      recalculateRowQuantities(row)
      return
    }

    const batchId = Number(rawValue)
    row.is_new_batch_mode = false
    row.item_batch_id = batchId

    const matched = getSelectedBatchForRow(row)
    if (matched) {
      row.batch_number = normalizeBatchNumber(matched.batch_number)
      row.expiry_date = matched.expiry_date ? String(matched.expiry_date).substring(0, 10) : ''
      row.batch_base_book_qty = getBatchPreAdjustmentBaseQty(matched)
    }

    row.physical_quantity = computeRowBookQty(row)
    recalculateRowQuantities(row)
  }

  /**
   * ربط تلقائي ذكي: إذا أدخل المستخدم في وضع "تشغيلة جديدة" رقم تشغيلة وصلاحية تطابق تشغيلة قائمة بالمستودع
   * يتم ربطها تلقائياً بالتشغيلة القائمة لتحديث الكمية الدفترية وحساب الفارق الصحيح بدلاً من الازدواجية
   */
  const tryAutoLinkExistingBatch = (row) => {
    if (!row || !row.is_new_batch_mode || !Array.isArray(row.available_batches)) return false

    const normBatch = normalizeBatchNumber(row.batch_number)
    const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
    if (!normBatch || !parsedExpiry.valid || !parsedExpiry.isoDate) return false

    const matched = row.available_batches.find(
      (b) =>
        normalizeBatchNumber(b.batch_number) === normBatch &&
        String(b.expiry_date || '').substring(0, 10) === parsedExpiry.isoDate,
    )

    if (!matched) return false

    row.is_new_batch_mode = false
    row.item_batch_id = Number(matched.id)
    row.batch_number = normalizeBatchNumber(matched.batch_number)
    row.expiry_date = String(matched.expiry_date).substring(0, 10)
    row.batch_base_book_qty = getBatchPreAdjustmentBaseQty(matched)

    // إذا لم يكن المستخدم قد أدخل كمية فعلية بعد، تُضبط تلقائياً على الرصيد الدفتري لتجنب الإتلاف غير المقصود
    if (!(parseFloat(row.physical_quantity) > 0)) {
      row.physical_quantity = computeRowBookQty(row)
    }

    recalculateRowQuantities(row)

    toast.info(
      `التشغيلة [${matched.batch_number}] مسجلة بالفعل بالمستودع؛ تم ربطها وتحديث رصيدها الدفتري تلقائياً.`,
    )
    return true
  }

  /**
   * زيادة أو إنقاص الكمية الفعلية بخطوة محددة (+1 / -1) مع منع النزول تحت الصفر
   */
  const stepPhysicalQuantity = (row, delta = 1) => {
    if (!row || !row.item_id) return
    const current = parseFloat(row.physical_quantity)
    const safeCurrent = Number.isFinite(current) ? current : 0
    const decimals = isBatchesEnabled.value && getRowUsesBatchTracking(row) ? 4 : 2
    const next = roundQty(safeCurrent + Number(delta), decimals)
    row.physical_quantity = Math.max(0, next)
    recalculateRowQuantities(row)
  }

  /**
   * تطبيق فارق جردي مباشر (+ للزيادة / - للنقصان) وتحديث الكمية الفعلية تزامنياً دون حساب ذهني
   */
  const applyRowDifference = (row, diffValue) => {
    if (!row || !row.item_id) return { clamped: false, appliedDiff: 0 }
    const parsedDiff = parseFloat(diffValue)
    if (!Number.isFinite(parsedDiff)) {
      return { clamped: false, appliedDiff: parseFloat(row.quantity_difference) || 0 }
    }

    const bookQty = computeRowBookQty(row)
    const decimals = isBatchesEnabled.value && getRowUsesBatchTracking(row) ? 4 : 2
    const rawTargetPhysical = roundQty(bookQty + parsedDiff, decimals)
    const clamped = rawTargetPhysical < 0
    row.physical_quantity = clamped ? 0 : rawTargetPhysical
    recalculateRowQuantities(row)

    return {
      clamped,
      appliedDiff: row.quantity_difference,
    }
  }

  /**
   * مطابقة الكمية الفعلية مع الرصيد الدفتري بضغطة واحدة (تصفير الفارق)
   */
  const matchBookQuantityRow = (row) => {
    if (!row || !row.item_id) return
    row.physical_quantity = computeRowBookQty(row)
    recalculateRowQuantities(row)
  }

  /**
   * تصفير الكمية الفعلية بضغطة واحدة لتسريع عمليات إتلاف التشغيلات المنتهية الصلاحية أو تصفير الرصيد
   */
  const zeroOutBatchRow = (row) => {
    if (!row || !row.item_id) return
    row.physical_quantity = 0
    recalculateRowQuantities(row)
  }

  /**
   * نسخ بيانات سطر خاضع للتشغيلات في سطر جديد أسفله مباشرة مع اختيار تلقائي للتشغيلة التالية غير المضافة (Alt + B)
   */
  const duplicateRowForNewBatch = (index) => {
    if (!isBatchesEnabled.value) return -1
    const source = items.value[index]
    if (!source || !source.item_id || !getRowUsesBatchTracking(source)) return -1

    const availableBatches = Array.isArray(source.available_batches) ? source.available_batches : []
    const nextUnused = pickNextUnusedBatchForItem(source.item_id, availableBatches)

    const clonedRow = {
      ...createEmptyRow(),
      item_id_display: source.item_id_display,
      item_name: source.item_name,
      item_id: source.item_id,
      item_unit_id: source.item_unit_id,
      available_units: Array.isArray(source.available_units) ? source.available_units : [],
      base_stock: source.base_stock,
      unit_cost: parseFloat(source.unit_cost) || 0,
      uses_batch_tracking: true,
      available_batches: availableBatches,
      is_new_batch_mode: !nextUnused,
      item_batch_id: nextUnused ? Number(nextUnused.id) : null,
      batch_number: nextUnused ? normalizeBatchNumber(nextUnused.batch_number) : '',
      expiry_date: nextUnused?.expiry_date ? String(nextUnused.expiry_date).substring(0, 10) : '',
      batch_base_book_qty: nextUnused ? getBatchPreAdjustmentBaseQty(nextUnused) : 0,
      physical_quantity: 0,
      _batchTouched: false,
      _expiryTouched: false,
      _flashing: false,
      _popping: false,
    }

    if (nextUnused) {
      clonedRow.physical_quantity = computeRowBookQty(clonedRow)
    }

    recalculateRowQuantities(clonedRow)

    const insertIndex = index + 1
    items.value.splice(insertIndex, 0, clonedRow)
    return insertIndex
  }

  // =========================================================================
  // --- مخطط تفاصيل سطور الجرد ---
  // =========================================================================

  const detailSchema = [
    {
      key: 'item_id_display',
      label: 'رقم الصنف',
      widthClass: 'w-1/12',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => (item.id ? `PRD-${item.id}` : ''),
    },
    {
      key: 'item_name',
      label: 'اسم الصنف التجاري المعتمد',
      widthClass: 'w-1/4',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => item.name || '',
    },
    {
      key: 'item_id',
      extractFromItem: (item) => item.id,
    },
    {
      key: 'uses_batch_tracking',
      defaultValue: false,
      extractFromItem: (item) => resolveItemUsesBatchTracking(item),
    },
    {
      key: 'available_batches',
      defaultValue: [],
      extractFromItem: (item) => (Array.isArray(item.batches) ? item.batches : []),
    },
    {
      key: 'is_new_batch_mode',
      defaultValue: false,
      extractFromItem: () => false,
    },
    {
      key: 'item_batch_id',
      defaultValue: null,
      extractFromItem: () => null,
    },
    {
      key: 'batch_number',
      defaultValue: '',
      extractFromItem: () => '',
    },
    {
      key: 'expiry_date',
      defaultValue: '',
      extractFromItem: () => '',
    },
    {
      key: 'batch_base_book_qty',
      defaultValue: 0,
      extractFromItem: () => 0,
    },
    {
      key: 'available_units',
      defaultValue: [],
      extractFromItem: (item) => item.units || [],
    },
    {
      key: 'item_unit_id',
      label: 'وحدة الجرد',
      slot: 'cell-item_unit_id',
      widthClass: 'w-1/6',
      type: 'text',
      extractFromItem: (item) => item.units?.[0]?.id || '',
    },
    {
      key: 'base_stock',
      extractFromItem: (item) => parseFloat(item.current_stock) || 0,
    },
    {
      key: 'book_quantity',
      label: 'الكمية الدفترية',
      type: 'calculated',
      readonly: true,
      widthClass: 'w-1/12',
      formula: (row) => computeRowBookQty(row),
    },
    {
      key: 'physical_quantity',
      label: 'الكمية الفعلية الجردية',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-1/12',
    },
    {
      key: 'quantity_difference',
      label: 'الفارق الجردي الكمي',
      type: 'calculated',
      readonly: true,
      summary: false,
      slot: 'cell-quantity_difference',
      widthClass: 'w-1/6',
      formula: (row) => computeRowDifference(row),
    },
    {
      key: 'unit_cost',
      label: 'تكلفة الوحدة',
      type: 'number',
      readonly: true,
      widthClass: 'w-1/12',
      extractFromItem: (item) => item.units?.[0]?.cost || 0,
    },
  ]

  const visibleTableSchema = computed(() => detailSchema.filter((col) => col.label))

  const { createEmptyRow, handleItemSelected, removeRow } = useDynamicDetails(items, detailSchema, {
    uniqueKeys: ['item_id', 'item_unit_id'],
    mergeQtyKey: null,
  })

  const totalShortageValue = computed(() => {
    return items.value.reduce((sum, row) => {
      const diff = parseFloat(row.quantity_difference) || 0
      const cost = parseFloat(row.unit_cost) || 0
      return diff < 0 ? sum + Math.abs(diff * cost) : sum
    }, 0)
  })

  const totalSurplusValue = computed(() => {
    return items.value.reduce((sum, row) => {
      const diff = parseFloat(row.quantity_difference) || 0
      const cost = parseFloat(row.unit_cost) || 0
      return diff > 0 ? sum + diff * cost : sum
    }, 0)
  })

  // مراقبة تغير المستودع لتحديث الأصناف والأرصدة الدفترية والتشغيلات (المتاحة والمنتهية والصفرية)
  watch(
    () => form.value.store_id,
    async (newStoreId) => {
      if (isHydrating.value) return
      if (!newStoreId) {
        itemStore.items = []
        return
      }

      const fetchParams = { is_active: 1, store_id: newStoreId, all: true }
      if (isBatchesEnabled.value) {
        fetchParams.include_zero_batches = 1
      }

      await itemStore.fetchItems(1, fetchParams)

      const itemsById = new Map((itemStore.items || []).map((i) => [Number(i.id), i]))

      if (isBatchesEnabled.value) {
        items.value.forEach((row, index) => {
          if (!row.item_id) return
          const matchedItem = itemsById.get(Number(row.item_id))
          if (!matchedItem) return

          row.uses_batch_tracking = resolveItemUsesBatchTracking(matchedItem)
          row.base_stock = parseFloat(matchedItem.current_stock) || 0

          if (row.uses_batch_tracking) {
            row.available_batches = buildMergedBatchesForItem(
              row.item_id,
              matchedItem.batches || [],
              null,
            )

            // إذا لم تعد التشغيلة السابقة موجودة في المستودع الجديد نختار تشغيلة متاحة أو نفتح وضع الجديد
            if (row.item_batch_id) {
              const stillExists = row.available_batches.some(
                (b) => Number(b.id) === Number(row.item_batch_id),
              )
              if (!stillExists) {
                const nextUnused = pickNextUnusedBatchForItem(
                  row.item_id,
                  row.available_batches,
                  index,
                )
                if (nextUnused) {
                  row.is_new_batch_mode = false
                  row.item_batch_id = Number(nextUnused.id)
                  row.batch_number = normalizeBatchNumber(nextUnused.batch_number)
                  row.expiry_date = nextUnused.expiry_date
                    ? String(nextUnused.expiry_date).substring(0, 10)
                    : ''
                  row.batch_base_book_qty = getBatchPreAdjustmentBaseQty(nextUnused)
                  row.physical_quantity = computeRowBookQty(row)
                } else {
                  row.is_new_batch_mode = true
                  row.item_batch_id = null
                  row.batch_number = ''
                  row.expiry_date = ''
                  row.batch_base_book_qty = 0
                  row.physical_quantity = 0
                }
              }
            }

            recalculateRowQuantities(row)
          }
        })
      }

      // الحفاظ التام على مسار تحديث الرصيد للعملاء القدامى والأصناف غير الخاضعة للتشغيلات
      const nonBatchItemIds = items.value
        .filter((row) => row.item_id && (!isBatchesEnabled.value || !getRowUsesBatchTracking(row)))
        .map((row) => row.item_id)

      if (nonBatchItemIds.length > 0) {
        try {
          const stockMap = await itemStore.refreshItemsStock({
            store_id: parseInt(newStoreId, 10),
            item_ids: nonBatchItemIds,
          })

          items.value.forEach((row) => {
            if (!row.item_id) return
            if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) return
            if (stockMap[row.item_id] !== undefined) {
              row.base_stock = parseFloat(stockMap[row.item_id]) || 0
            } else {
              row.base_stock = 0
            }
            recalculateRowQuantities(row)
          })
        } catch (err) {
          console.error('فشل في إعادة توازن الأرصدة الدفترية اللحظية للمستودع الجديد:', err)
        }
      }
    },
  )

  const handleGlobalItemSelect = (selectedItem) => {
    if (!selectedItem) return
    if (!form.value.store_id) {
      toast.warning('عفواً، يجب تحديد مستودع الجرد والتسوية أولاً لشحن الأرصدة الدفترية.')
      return
    }

    if (resolveItemUsesBatchTracking(selectedItem)) {
      const candidate = createEmptyRow(selectedItem)
      const availableBatches = buildMergedBatchesForItem(
        selectedItem.id,
        selectedItem.batches || [],
        null,
      )
      const nextUnused = pickNextUnusedBatchForItem(selectedItem.id, availableBatches)

      candidate.uses_batch_tracking = true
      candidate.available_batches = availableBatches
      if (nextUnused) {
        candidate.is_new_batch_mode = false
        candidate.item_batch_id = Number(nextUnused.id)
        candidate.batch_number = normalizeBatchNumber(nextUnused.batch_number)
        candidate.expiry_date = nextUnused.expiry_date
          ? String(nextUnused.expiry_date).substring(0, 10)
          : ''
        candidate.batch_base_book_qty = getBatchPreAdjustmentBaseQty(nextUnused)
        candidate.physical_quantity = computeRowBookQty(candidate)
      } else {
        candidate.is_new_batch_mode = true
        candidate.item_batch_id = null
        candidate.physical_quantity = 0
      }
      recalculateRowQuantities(candidate)

      const lastRow = items.value[items.value.length - 1]
      if (lastRow && !lastRow.item_id) {
        items.value[items.value.length - 1] = candidate
      } else {
        items.value.push(candidate)
      }
      return
    }

    handleItemSelected(selectedItem)
  }

  const triggerAddNewEmptyLine = () => {
    items.value.push(createEmptyRow())
  }

  const syncUnitCostAndFields = (row) => {
    const wasMatchedBeforeUnitChange =
      isBatchesEnabled.value &&
      getRowUsesBatchTracking(row) &&
      !row.is_new_batch_mode &&
      Boolean(row.item_batch_id) &&
      Math.abs((parseFloat(row.physical_quantity) || 0) - (parseFloat(row.book_quantity) || 0)) <
        0.0001

    const matchedUnit = row.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    if (matchedUnit) {
      row.unit_cost = matchedUnit.cost || 0
    }

    recalculateRowQuantities(row)

    // عند تغيير وحدة الجرد لسطر مطابق (فارق 0)، تتزامن الكمية الفعلية مع الدفتري الجديد لمنع الفوارق الوهمية
    if (wasMatchedBeforeUnitChange) {
      row.physical_quantity = row.book_quantity
      recalculateRowQuantities(row)
    }
  }

  const getValidationError = (path) => {
    return stockAdjustmentStore.validationErrors?.[path]?.[0] || null
  }

  onMounted(async () => {
    stockAdjustmentStore.error = null
    stockAdjustmentStore.validationErrors = null

    // ضمان تحميل إعدادات التشغيل العامة قبل تهيئة النموذج والسطور
    await settingStore.fetchRuntimeSettings()

    if (isEdit.value) {
      isHydrating.value = true
      await stockAdjustmentStore.fetchStockAdjustment(route.params.id)
      if (stockAdjustmentStore.currentStockAdjustment) {
        const cur = stockAdjustmentStore.currentStockAdjustment

        // حساب صافي الفروقات المسجلة مسبقاً لكل تشغيلة لإعادة بناء الرصيد الدفتري التاريخي بدقة
        const diffsMap = {}
        const metaMap = {}

        if (isBatchesEnabled.value) {
          ;(cur.items || []).forEach((it) => {
            if (!it.item_batch_id) return
            const bId = Number(it.item_batch_id)
            const matchedUnit = (it.available_units || []).find(
              (u) => String(u.id) === String(it.item_unit_id),
            )
            const unitFactor =
              matchedUnit && parseFloat(matchedUnit.conversion_factor) > 0
                ? parseFloat(matchedUnit.conversion_factor)
                : 1

            const baseDiff = roundQty((parseFloat(it.quantity_difference) || 0) * unitFactor, 4)
            diffsMap[bId] = roundQty((diffsMap[bId] || 0) + baseDiff, 4)

            const fallbackCurrentQty =
              it.batch_current_quantity !== null && it.batch_current_quantity !== undefined
                ? parseFloat(it.batch_current_quantity)
                : roundQty(
                    ((parseFloat(it.book_quantity) || 0) +
                      (parseFloat(it.quantity_difference) || 0)) *
                      unitFactor,
                    4,
                  )

            metaMap[bId] = {
              id: bId,
              item_id: Number(it.item_id),
              batch_number: normalizeBatchNumber(it.batch_number),
              expiry_date: it.expiry_date ? String(it.expiry_date).substring(0, 10) : null,
              current_quantity: fallbackCurrentQty,
            }
          })
        }

        originalAdjustmentBatchDiffs.value = diffsMap
        originalAdjustmentBatchMeta.value = metaMap

        form.value = {
          store_id: authStore.isStoreLocked ? authStore.userStoreId : cur.store_id,
          adjustment_date: cur.adjustment_date.substr(0, 10),
          notes: cur.notes || '',
        }

        items.value = (cur.items || []).map((it) => {
          const usesBatch = Boolean(
            isBatchesEnabled.value &&
              (it.uses_batch_tracking ?? Boolean(it.item_batch_id || it.batch_number)),
          )
          const matchedUnit = (it.available_units || []).find(
            (u) => String(u.id) === String(it.item_unit_id),
          )
          const unitFactor =
            matchedUnit && parseFloat(matchedUnit.conversion_factor) > 0
              ? parseFloat(matchedUnit.conversion_factor)
              : 1

          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            uses_batch_tracking: usesBatch,
            available_batches: [],
            is_new_batch_mode: usesBatch && !it.item_batch_id,
            item_batch_id: usesBatch && it.item_batch_id ? Number(it.item_batch_id) : null,
            batch_number: usesBatch ? normalizeBatchNumber(it.batch_number) : '',
            expiry_date: usesBatch && it.expiry_date ? String(it.expiry_date).substring(0, 10) : '',
            batch_base_book_qty: roundQty((parseFloat(it.book_quantity) || 0) * unitFactor, 4),
            _saved_batch_current_qty:
              it.batch_current_quantity !== null && it.batch_current_quantity !== undefined
                ? parseFloat(it.batch_current_quantity)
                : 0,
            book_quantity: parseFloat(it.book_quantity) || 0,
            physical_quantity: parseFloat(it.physical_quantity) || 0,
            quantity_difference: parseFloat(it.quantity_difference) || 0,
            unit_cost: parseFloat(it.unit_cost) || 0,
            available_units: it.available_units || [],
            base_stock: parseFloat(it.current_stock) || 0,
            available_stock: 0,
            _flashing: false,
            _popping: false,
          }
        })

        if (cur.store_id) {
          const fetchParams = { is_active: 1, store_id: cur.store_id, all: true }
          if (isBatchesEnabled.value) {
            fetchParams.include_zero_batches = 1
          }
          await itemStore.fetchItems(1, fetchParams)

          if (isBatchesEnabled.value) {
            const itemsById = new Map((itemStore.items || []).map((i) => [Number(i.id), i]))
            items.value.forEach((row) => {
              const matchedItem = itemsById.get(Number(row.item_id))
              if (matchedItem) {
                row.uses_batch_tracking = resolveItemUsesBatchTracking(matchedItem)
              }
              if (row.uses_batch_tracking) {
                row.available_batches = buildMergedBatchesForItem(
                  row.item_id,
                  matchedItem?.batches || [],
                  row,
                )
                recalculateRowQuantities(row)
              }
            })
          }
        }
      }
      isHydrating.value = false
    } else {
      if (authStore.isStoreLocked) {
        form.value.store_id = authStore.userStoreId
      }
      if (items.value.length === 0) {
        triggerAddNewEmptyLine()
      }
    }

    isFormLoaded.value = true
  })

  const validateRowsBeforeSubmit = () => {
    if (!form.value.store_id) {
      toast.warning('يرجى تحديد المستودع الجاري جرده أولاً.')
      return false
    }

    const filledIndices = []
    items.value.forEach((row, index) => {
      if (row.item_id) filledIndices.push(index)
    })

    if (filledIndices.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل قبل ترحيل مستند التسوية.')
      return false
    }

    let hasAnyDifference = false

    for (let i = 0; i < filledIndices.length; i++) {
      const idx = filledIndices[i]
      const row = items.value[idx]
      const label = row.item_name || `السطر رقم (${idx + 1})`

      if (!row.item_unit_id) {
        toast.error(`الصنف [${label}]: يرجى اختيار وحدة الجرد.`)
        return false
      }

      if (isRowPhysicalInvalid(row)) {
        toast.error(`الصنف [${label}]: الكمية الفعلية الجردية لا يمكن أن تكون سالبة.`)
        return false
      }

      if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
        if (!row.is_new_batch_mode && row.item_batch_id) {
          // تشغيلة قائمة محددة
        } else {
          row.batch_number = normalizeBatchNumber(row.batch_number)
          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)

          if (!row.batch_number) {
            toast.error(`الصنف [${label}]: يرجى اختيار تشغيلة قائمة أو إدخال رقم التشغيلة الجديدة.`)
            return false
          }

          if (!parsedExpiry.valid || !parsedExpiry.isoDate) {
            toast.error(
              `الصنف [${label}]: يرجى إدخال تاريخ صلاحية صحيح للتشغيلة الجديدة (مثل 08/28 أو 2028-08-31).`,
            )
            return false
          }

          if ((parseFloat(row.physical_quantity) || 0) <= 0.0001) {
            toast.error(
              `الصنف [${label}]: التشغيلة الجديدة تُضاف كفائض جردي؛ يجب أن تكون الكمية الفعلية أكبر من صفر.`,
            )
            return false
          }

          row.expiry_date = parsedExpiry.isoDate
        }

        if (isRowBatchDuplicate(idx)) {
          toast.error(
            `الصنف [${label}]: تم تكرار نفس التشغيلة في أكثر من سطر داخل مستند التسوية الجردية؛ يرجى دمجها في سطر واحد.`,
          )
          return false
        }
      }

      if (Math.abs(parseFloat(row.quantity_difference) || 0) >= 0.0001) {
        hasAnyDifference = true
      }
    }

    if (!hasAnyDifference) {
      toast.warning(
        'لا توجد أي فروقات جردية (زيادة أو نقصان) لترحيلها؛ يرجى تعديل الكمية الفعلية أو الفارق الجردي لصنف واحد على الأقل.',
      )
      return false
    }

    return true
  }

  const handleSubmit = async () => {
    if (!validateRowsBeforeSubmit()) {
      return
    }

    const dynamicItemsPayload = items.value
      .filter((row) => row.item_id && row.item_unit_id)
      .map((row) => {
        const basePayload = {
          item_id: row.item_id,
          item_unit_id: row.item_unit_id,
          book_quantity: parseFloat(row.book_quantity) || 0,
          physical_quantity: parseFloat(row.physical_quantity) || 0,
          quantity_difference: parseFloat(row.quantity_difference) || 0,
          unit_cost: parseFloat(row.unit_cost) || 0,
        }

        // عزل تام: لا تُرسل أي حقول تشغيلات للعملاء القدامى أو الأصناف المستثناة
        if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
          if (!row.is_new_batch_mode && row.item_batch_id) {
            basePayload.item_batch_id = Number(row.item_batch_id)
            basePayload.batch_number = normalizeBatchNumber(row.batch_number) || null
            basePayload.expiry_date = row.expiry_date || null
          } else {
            const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
            basePayload.item_batch_id = null
            basePayload.batch_number = normalizeBatchNumber(row.batch_number) || null
            basePayload.expiry_date = parsedExpiry.isoDate || null
          }
        }

        return basePayload
      })

    const finalPayload = {
      ...form.value,
      store_id: authStore.isStoreLocked ? authStore.userStoreId : form.value.store_id,
      items: dynamicItemsPayload,
    }

    try {
      if (isEdit.value) {
        await stockAdjustmentStore.updateStockAdjustment(route.params.id, finalPayload)
        toast.success('تم تحديث ومزامنة الفروقات والمستند الجردي بنجاح.')
      } else {
        await stockAdjustmentStore.createStockAdjustment(finalPayload)
        toast.success('تم ترحيل مستند التسوية الجردية وتحديث أرصدة الحسابات بنجاح.')
      }
      router.push('/app/stock-adjustments')
    } catch {
      toast.error(
        stockAdjustmentStore.error || 'فشلت عملية ترحيل التسوية، يرجى مراجعة قيم بنود الفحص.',
      )
    }
  }

  const handleCancel = () => {
    router.push('/app/stock-adjustments')
  }

  return {
    isEdit,
    isHydrating,
    isFormLoaded,
    isBatchesEnabled,
    expiryWarningDays,
    form,
    items,
    detailSchema,
    visibleTableSchema,
    totalShortageValue,
    totalSurplusValue,
    getValidationError,
    normalizeBatchNumber,
    parseSmartExpiryInput,
    getExpiryStatus,
    resolveItemUsesBatchTracking,
    getRowUsesBatchTracking,
    getRowUnitFactor,
    getSelectedBatchForRow,
    getBatchPreAdjustmentBaseQty,
    buildMergedBatchesForItem,
    computeRowBookQty,
    recalculateRowQuantities,
    pickNextUnusedBatchForItem,
    isRowBatchDuplicate,
    isRowBatchMissing,
    isRowPhysicalInvalid,
    handleBatchSelectChange,
    tryAutoLinkExistingBatch,
    stepPhysicalQuantity,
    applyRowDifference,
    matchBookQuantityRow,
    zeroOutBatchRow,
    duplicateRowForNewBatch,
    handleSubmit,
    handleCancel,
    removeRow,
    triggerAddNewEmptyLine,
    handleGlobalItemSelect,
    syncUnitCostAndFields,
    stockAdjustmentStore,
    storeStore,
    itemStore,
    settingStore,
  }
}
