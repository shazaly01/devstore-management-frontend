// src/composables/useSaleFormLogic.js
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSaleStore } from '@/stores/saleStore'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import { useLookupStore } from '@/stores/lookupStore'
import { useDynamicDetails } from '@/composables/useDynamicDetails'
import { useReturnToList } from '@/composables/useListQueryState'
import { useToast } from 'vue-toastification'
import {
  getAllowedUnitsForStore,
  getDefaultUnitForStore,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

const EPSILON = 0.0001

function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function roundQty(value) {
  const num = Number(value)
  return Number.isFinite(num) ? parseFloat(num.toFixed(4)) : 0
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

export function useSaleFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const returnToList = useReturnToList('/app/sales', [
    'SalesList',
    'RepSaleDraftsList',
    'InstallmentsList',
  ])
  const toast = useToast()

  const saleStore = useSaleStore()
  const authStore = useAuthStore()
  const settingStore = useSettingStore()
  const lookupStore = useLookupStore()

  // إعدادات نظام التشغيلات (Batches & FEFO) — تعود بـ false تلقائياً للعملاء القدامى
  const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
  const expiryWarningDays = computed(() => settingStore.expiryWarningDays)
  const blockExpiredSale = computed(() => settingStore.blockExpiredSale)

  // إعدادات نظام جدولة الأقساط — تعود بـ false تلقائياً للعملاء القدامى
  const isInstallmentsEnabled = computed(() => settingStore.isInstallmentsEnabled)
  const installmentDefaultIntervalDays = computed(() => settingStore.installmentDefaultIntervalDays)

  // صلاحية منح الخصم في المبيعات
  const canApplyDiscount = computed(() => authStore.can('sale.discount'))

  // مفتاح تخزين تفضيل المعاينة التلقائية في ذاكرة المتصفح
  const STORAGE_KEY_AUTO_PREVIEW = 'panda_pos_auto_preview'
  // مفاتيح تخزين تفضيل الطباعة التلقائية لإيصال الرول الحراري ومقاسه في المتصفح
  const STORAGE_KEY_AUTO_PRINT_RECEIPT = 'panda_pos_auto_print_receipt'
  const STORAGE_KEY_RECEIPT_WIDTH = 'panda_pos_receipt_width'

  // خيار المعاينة التلقائية بعد الترحيل (يُقرأ افتراضياً من المتصفح، وافتراضياً مفعل true)
  const autoPreviewAfterSave = ref(
    localStorage.getItem(STORAGE_KEY_AUTO_PREVIEW) !== null
      ? localStorage.getItem(STORAGE_KEY_AUTO_PREVIEW) === 'true'
      : true,
  )

  watch(autoPreviewAfterSave, (newVal) => {
    localStorage.setItem(STORAGE_KEY_AUTO_PREVIEW, String(newVal))
  })

  // خيار الطباعة التلقائية لفاتورة الرول الحرارية بعد البيع (يُحفظ في المتصفح، وافتراضياً مفعل true)
  const autoPrintReceipt = ref(
    localStorage.getItem(STORAGE_KEY_AUTO_PRINT_RECEIPT) !== null
      ? localStorage.getItem(STORAGE_KEY_AUTO_PRINT_RECEIPT) === 'true'
      : true,
  )

  watch(autoPrintReceipt, (newVal) => {
    localStorage.setItem(STORAGE_KEY_AUTO_PRINT_RECEIPT, String(newVal))
  })

  const normalizeReceiptWidth = (val) => {
    const clean = String(val ?? '').replace(/[^0-9]/g, '')
    return clean === '58' || clean === '57' ? '58mm' : '80mm'
  }

  const savedReceiptWidth = localStorage.getItem(STORAGE_KEY_RECEIPT_WIDTH)
  const receiptWidth = ref(
    savedReceiptWidth ? normalizeReceiptWidth(savedReceiptWidth) : '80mm',
  )

  watch(receiptWidth, (newVal) => {
    const normalized = normalizeReceiptWidth(newVal)
    if (normalized !== newVal) {
      receiptWidth.value = normalized
      return
    }
    localStorage.setItem(STORAGE_KEY_RECEIPT_WIDTH, normalized)
  })

  // حالة الإيصال الجاري طباعته حرارياً بشكل فوري بدون حظر نوافذ منبثقة
  const thermalPrintSale = ref(null)
  const THERMAL_PRINT_STYLE_ID = 'panda-pos-thermal-print-style'

  const cleanupThermalPrint = () => {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('panda-printing-thermal')
      const styleEl = document.getElementById(THERMAL_PRINT_STYLE_ID)
      if (styleEl) {
        styleEl.remove()
      }
    }
    thermalPrintSale.value = null
  }

  const triggerThermalPrint = async (salePayload) => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || !salePayload) {
      return
    }

    cleanupThermalPrint()
    thermalPrintSale.value = salePayload

    const isNarrow = receiptWidth.value === '58mm'
    const pageRule = isNarrow
      ? '@page { size: 58mm 297mm; margin: 1.5mm; }'
      : '@page { size: 80mm 297mm; margin: 2mm; }'

    const styleEl = document.createElement('style')
    styleEl.id = THERMAL_PRINT_STYLE_ID
    styleEl.textContent = `
      ${pageRule}
      @media print {
        html, body {
          background: #ffffff !important;
          margin: 0 !important;
          padding: 0 !important;
          min-height: auto !important;
        }
        body.panda-printing-thermal > *:not(.panda-thermal-print-host) {
          display: none !important;
        }
        body.panda-printing-thermal > .panda-thermal-print-host {
          display: block !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
        }
      }
    `
    document.head.appendChild(styleEl)
    document.body.classList.add('panda-printing-thermal')

    await nextTick()

    // انتظار اكتمال تحميل الشعار (بحد أقصى 400ms) قبل إطلاق نافذة الطباعة
    const hostEl = document.querySelector('.panda-thermal-print-host')
    const logoImg = hostEl?.querySelector('img')
    if (logoImg && !logoImg.complete) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 400)
        logoImg.addEventListener(
          'load',
          () => {
            clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
        logoImg.addEventListener(
          'error',
          () => {
            clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
      })
    }

    await new Promise((resolve) => {
      let finished = false
      let fallbackTimer = null

      const finish = () => {
        if (finished) return
        finished = true
        if (fallbackTimer) clearTimeout(fallbackTimer)
        window.removeEventListener('afterprint', onAfterPrint)
        cleanupThermalPrint()
        resolve()
      }

      const onAfterPrint = () => {
        finish()
      }

      window.addEventListener('afterprint', onAfterPrint)
      fallbackTimer = setTimeout(finish, 3000)

      try {
        window.print()
      } catch (err) {
        console.warn('تعذر تشغيل الطباعة التلقائية للفاتورة:', err)
        finish()
      }
    })
  }

  // مفاتيح تخزين تفضيلات وضع البيع السريع (شبيه شاشة المطعم) في المتصفح
  const STORAGE_KEY_QUICK_SALE = 'panda_pos_quick_sale_mode'
  const STORAGE_KEY_QUICK_SALE_PINNED = 'panda_pos_quick_sale_pinned'

  const quickSaleMode = ref(localStorage.getItem(STORAGE_KEY_QUICK_SALE) === 'true')
  const quickSalePinned = ref(localStorage.getItem(STORAGE_KEY_QUICK_SALE_PINNED) === 'true')

  watch(quickSaleMode, (newVal) => {
    localStorage.setItem(STORAGE_KEY_QUICK_SALE, String(newVal))
  })

  watch(quickSalePinned, (newVal) => {
    localStorage.setItem(STORAGE_KEY_QUICK_SALE_PINNED, String(newVal))
  })

  const isQuickSaleActive = computed(
    () => quickSaleMode.value && form.value.invoice_type !== 'return',
  )

  const toggleQuickSaleMode = () => {
    quickSaleMode.value = !quickSaleMode.value
  }

  const toggleQuickSalePinned = () => {
    quickSalePinned.value = !quickSalePinned.value
  }

  // حالات التحكم بنافذة المعاينة المنبثقة
  const isPreviewModalOpen = ref(false)
  const previewSaleData = ref(null)
  const lastSavedSale = ref(null)

  // تمييز وضع الكاشير ونقطة البيع المستقلة
  const isPos = computed(() => route.path === '/pos' || !!route.meta.isPos)

  // تمييز ما إذا كانت الشاشة مفتوحة في وضع التعديل
  const isEdit = computed(() => !isPos.value && !!route.params.id)

  // حالة الفاتورة ومصدرها وصلاحيات سير العمل (مسودة / مؤكدة)
  const submittingMode = ref(null)
  const currentSaleStatus = computed(() => saleStore.currentSale?.status || 'confirmed')
  const isDraftInvoice = computed(() => isEdit.value && currentSaleStatus.value === 'draft')
  const isConfirmedInvoice = computed(() => isEdit.value && currentSaleStatus.value === 'confirmed')
  const isWhatsAppSource = computed(
    () => isEdit.value && saleStore.currentSale?.source === 'whatsapp',
  )
  const isRepAppSource = computed(() => isEdit.value && saleStore.currentSale?.source === 'rep_app')

  const canDraft = computed(() => {
    if (authStore.isReadOnly) return false
    return (
      authStore.can('sale.draft') ||
      authStore.can('sale.create') ||
      authStore.can('sale.confirm')
    )
  })

  const canConfirmDirect = computed(() => {
    if (authStore.isReadOnly) return false
    return authStore.can('sale.create') || authStore.can('sale.confirm')
  })

  const canConfirmDraft = computed(() => {
    if (authStore.isReadOnly) return false
    return authStore.can('sale.confirm')
  })

  const canUpdateConfirmed = computed(() => {
    if (authStore.isReadOnly) return false
    return authStore.can('sale.update')
  })

  const showPosDraftButton = computed(() => {
    if (authStore.isReadOnly) return false
    return authStore.can('sale.draft') || !canConfirmDirect.value
  })

  const isReadOnly = computed(() => {
    if (authStore.isReadOnly) return true
    if (!isEdit.value) {
      return !canDraft.value && !canConfirmDirect.value
    }
    if (isDraftInvoice.value) {
      return !canDraft.value && !canConfirmDraft.value && !canUpdateConfirmed.value
    }
    return !canUpdateConfirmed.value
  })

  // تحديد ما إذا كانت الشاشة مفتوحة لإنشاء مردود من فاتورة مباعة
  const isReturnFromInvoice = computed(() => !isPos.value && !!route.query.return_from)

  // بوابات التحكم الهندسية لحالة التهيئة وجلب الفاتورة الأصلية
  const isFormLoaded = ref(false)
  const isHydrating = ref(false)
  const loadingParentItems = ref(false)

  // سجل الكميات والتشغيلات المستهلكة سابقاً في الفاتورة قيد التعديل (يطابق $reusableBatchCaps بالخادم)
  const originalSaleBatchCaps = ref({})
  const originalSaleBatchMeta = ref({})

  // إدارة وضع ملء الشاشة البرمجي للمتصفح (Fullscreen API)
  const isFullscreen = ref(false)

  // إنشاء قناة بث حية للمتصفح لمزامنة التحديثات اللحظية مع شاشة القائمة في الخلفية
  const posChannel =
    typeof window !== 'undefined' && 'BroadcastChannel' in window
      ? new BroadcastChannel('panda_pos_sales_channel')
      : null

  const form = ref({
    invoice_type: 'sale',
    parent_id: null,
    store_id: '',
    cost_center_id: null,
    treasury_id: '',
    bank_id: '',
    cash_amount: 0,
    bank_amount: 0,
    payment_mode: 'bank',
    customer_id: '',
    sales_representative_id: null,
    collection_representative_id: null,
    collector_follows_sales_rep: true,
    invoice_date: getTodayDateString(),
    payment_type: 'card',
    discount_amount: 0,
    tax_amount: 0,
    customer_name_text: null,
    print_item_codes: false,
    notes: '',
  })

  const items = ref([])
  const installments = ref([])

  // تثبيت المخزن ومركز التكلفة والخزينة والبنك المعيّنة للمستخدم حسب قناة الدفع النشطة
  const applyUserFinancialLocks = (target = form.value, { isPayload = false } = {}) => {
    if (!target) return target

    if (authStore.isStoreLocked) {
      target.store_id = authStore.userStoreId
    }

    if (authStore.isBranchLocked) {
      target.cost_center_id = authStore.userCostCenterId
    }

    const isReturn = target.invoice_type === 'return'
    const needsTreasury = isReturn
      ? target.payment_type === 'cash'
      : Number(target.cash_amount ?? 0) > 0 || (!isPayload && target.payment_mode === 'cash')
    const needsBank = isReturn
      ? target.payment_type === 'card'
      : Number(target.bank_amount ?? 0) > 0 || (!isPayload && target.payment_mode === 'bank')

    if (needsTreasury) {
      if (authStore.isTreasuryLocked) target.treasury_id = authStore.userTreasuryId
    } else {
      target.treasury_id = ''
    }

    if (needsBank) {
      if (authStore.isBankLocked) target.bank_id = authStore.userBankId
    } else {
      target.bank_id = ''
    }

    return target
  }

  // =========================================================================
  // --- دوال تشغيلات الأصناف وتواريخ الصلاحية (تعمل فقط عند تفعيل النظام) ---
  // =========================================================================

  const getExpiryStatus = (dateValue) => {
    if (!dateValue) return null
    const parsed = parseSmartExpiryInput(dateValue)
    if (!parsed.valid || !parsed.isoDate) return 'invalid'

    const todayStr = getTodayDateString()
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
    const matchedItem = lookupStore.items.find((i) => Number(i.id) === Number(row.item_id))
    return matchedItem ? resolveItemUsesBatchTracking(matchedItem) : false
  }

  const getRowUnitFactor = (row) => {
    const matchedUnit = row?.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) : 1
    return factor > 0 ? factor : 1
  }

  /**
   * استخراج خارطة التشغيلات المصروفة في الفاتورة الأم (لتقييد واختيار تشغيلات المرتجع بدقة)
   */
  const extractParentReturnBatchesMap = (parentSale) => {
    const byItem = new Map()
    const hasAllocationsByItem = new Map()

    if (!parentSale || !Array.isArray(parentSale.items)) {
      return { byItem, hasAllocationsByItem }
    }

    parentSale.items.forEach((pItem) => {
      const itemId = Number(pItem.item_id)
      const allocations = Array.isArray(pItem.batch_allocations) ? pItem.batch_allocations : []

      if (allocations.length === 0) return

      hasAllocationsByItem.set(itemId, true)
      if (!byItem.has(itemId)) {
        byItem.set(itemId, new Map())
      }

      const itemMap = byItem.get(itemId)
      allocations.forEach((alloc) => {
        const bId = Number(alloc.item_batch_id)
        if (!bId) return

        const existing = itemMap.get(bId)
        const baseQty = parseFloat(alloc.base_quantity) || 0
        if (existing) {
          existing.sold_base_quantity = roundQty(existing.sold_base_quantity + baseQty)
        } else {
          itemMap.set(bId, {
            id: bId,
            batch_number: normalizeBatchNumber(alloc.batch_number) || `#${bId}`,
            expiry_date: alloc.expiry_date ? String(alloc.expiry_date).substring(0, 10) : null,
            sold_base_quantity: roundQty(baseQty),
            current_quantity: roundQty(baseQty),
            is_active: true,
          })
        }
      })
    })

    const resultMap = new Map()
    byItem.forEach((batchMap, itemId) => {
      const list = Array.from(batchMap.values()).sort(compareBatchesFefo)
      resultMap.set(itemId, list)
    })

    return { byItem: resultMap, hasAllocationsByItem }
  }

  /**
   * دمج التشغيلات النشطة بالمستودع مع أي تشغيلة سبق صرفها في نفس الفاتورة قيد التعديل (حتى لو نفد رصيدها أو انتهت)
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

    // حقن التشغيلات المستهلكة سابقاً بنفس الفاتورة في وضع التعديل
    Object.values(originalSaleBatchMeta.value).forEach((meta) => {
      if (Number(meta.item_id) !== Number(itemId)) return
      const bId = Number(meta.id)
      if (!map.has(bId)) {
        map.set(bId, {
          id: bId,
          item_id: Number(itemId),
          batch_number: normalizeBatchNumber(meta.batch_number) || `#${bId}`,
          expiry_date: meta.expiry_date ? String(meta.expiry_date).substring(0, 10) : null,
          current_quantity: 0,
          is_active: true,
          _from_original_sale: true,
        })
      }
    })

    // ضمان وجود التشغيلة المحددة حالياً بالسطر ضمن القائمة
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
          current_quantity: 0,
          is_active: true,
          _from_original_sale: true,
        })
      }
    }

    return Array.from(map.values()).sort(compareBatchesFefo)
  }

  /**
   * احتساب الرصيد القابل للاستخدام بالوحدة الأساسية لتشغيلة معينة (مطابق تماماً لـ BatchStockService)
   */
  const getBatchUsableBaseQty = (batch) => {
    if (!batch) return 0
    const bId = Number(batch.id)
    const reusableCap =
      isEdit.value && form.value.invoice_type === 'sale'
        ? parseFloat(originalSaleBatchCaps.value[bId]) || 0
        : 0

    if (batch.is_active === false) {
      return 0
    }

    const dbQty = parseFloat(batch.current_quantity) || 0
    const restoredQty = roundQty(dbQty + reusableCap)
    const isExpired = getExpiryStatus(batch.expiry_date) === 'expired'

    if (blockExpiredSale.value && isExpired) {
      return roundQty(Math.min(restoredQty, reusableCap))
    }

    return restoredQty
  }

  /**
   * مزامنة بيانات التشغيلات والرصيد الصالح لسطر معين من بيانات الصنف المحدثة بالمستودع
   */
  const hydrateRowBatchesFromStore = (row, storeItem, resetInvalidBatch = false) => {
    if (!row || !row.item_id) return

    if (!isBatchesEnabled.value) {
      row.uses_batch_tracking = false
      row.available_batches = []
      return
    }

    const usesBatch = storeItem
      ? resolveItemUsesBatchTracking(storeItem)
      : getRowUsesBatchTracking(row)

    row.uses_batch_tracking = usesBatch

    if (!usesBatch) {
      row.available_batches = []
      row.item_batch_id = null
      row.batch_number = ''
      row.expiry_date = ''
      return
    }

    const mergedBatches = buildMergedBatchesForItem(row.item_id, storeItem?.batches || [], row)
    row.available_batches = mergedBatches

    const sellable =
      storeItem?.sellable_stock !== undefined && storeItem?.sellable_stock !== null
        ? parseFloat(storeItem.sellable_stock)
        : mergedBatches.reduce((sum, b) => sum + getBatchUsableBaseQty(b), 0)

    row.sellable_stock = roundQty(sellable)
    row.expired_stock = parseFloat(storeItem?.expired_stock) || 0
    row.base_stock = parseFloat(storeItem?.current_stock ?? row.base_stock ?? 0) || 0

    if (resetInvalidBatch && row.item_batch_id) {
      const targetList =
        form.value.invoice_type === 'return' && row.parent_has_batch_allocations
          ? row.parent_return_batches || []
          : mergedBatches

      const stillExists = targetList.some((b) => Number(b.id) === Number(row.item_batch_id))
      if (!stillExists) {
        row.item_batch_id = null
        row.batch_number = ''
        row.expiry_date = ''
      }
    }
  }

  /**
   * محرك المحاكاة الحي والتسلسلي لصرف التشغيلات (FEFO + الاختيار اليدوي)
   * يطابق منطق SaleService و BatchStockService لتنبيه الكاشير قبل الحفظ ومنع أخطاء 422
   */
  const rowBatchSimulations = computed(() => {
    if (!isBatchesEnabled.value || form.value.invoice_type !== 'sale') {
      return []
    }

    // بناء خزان التشغيلات الصالحة لكل صنف مرة واحدة قبل المسح التسلسلي للسطور
    const poolsByItem = new Map()
    const itemsStoreMap = new Map((lookupStore.items || []).map((it) => [Number(it.id), it]))

    items.value.forEach((row) => {
      if (!row?.item_id || !getRowUsesBatchTracking(row)) return
      const itemId = Number(row.item_id)
      if (poolsByItem.has(itemId)) return

      const storeItem = itemsStoreMap.get(itemId)
      const sourceBatches =
        Array.isArray(row.available_batches) && row.available_batches.length > 0
          ? row.available_batches
          : buildMergedBatchesForItem(itemId, storeItem?.batches || [], row)

      const pool = sourceBatches
        .map((b) => {
          const bId = Number(b.id)
          const reusableCap = isEdit.value ? parseFloat(originalSaleBatchCaps.value[bId]) || 0 : 0
          const isExpired = getExpiryStatus(b.expiry_date) === 'expired'
          const usableBase = getBatchUsableBaseQty(b)

          return {
            id: bId,
            batch_number: normalizeBatchNumber(b.batch_number),
            expiry_date: b.expiry_date ? String(b.expiry_date).substring(0, 10) : null,
            is_active: b.is_active !== false,
            is_expired: isExpired,
            reusable_cap: reusableCap,
            remaining_base: usableBase,
            initial_usable_base: usableBase,
          }
        })
        .sort(compareBatchesFefo)

      poolsByItem.set(itemId, pool)
    })

    // تنفيذ المحاكاة التسلسلية سطراً بسطر تماماً كالخادم
    return items.value.map((row) => {
      if (!row?.item_id || !getRowUsesBatchTracking(row)) {
        return null
      }

      const itemId = Number(row.item_id)
      const pool = poolsByItem.get(itemId) || []
      const factor = getRowUnitFactor(row)
      const qty = parseFloat(row.quantity) || 0
      const reqBase = roundQty(Math.max(0, qty) * factor)

      const totalPoolRemainingBefore = roundQty(
        pool.reduce((sum, b) => sum + Math.max(0, b.remaining_base), 0),
      )

      // 1. حالة الاختيار اليدوي لتشغيلة محددة
      if (row.item_batch_id) {
        const batchId = Number(row.item_batch_id)
        const target = pool.find((b) => b.id === batchId)

        if (!target) {
          return {
            mode: 'manual',
            allocations: [],
            nextBatch: null,
            availableBase: 0,
            availableInUnit: 0,
            totalItemAvailableInUnit: roundQty(totalPoolRemainingBefore / factor),
            shortageBase: reqBase,
            isInsufficient: reqBase > EPSILON,
            isExpiredBlocked: false,
            isInactiveBlocked: false,
            errorMessage: 'التشغيلة المختارة غير متوفرة في هذا المستودع.',
          }
        }

        const isInactiveBlocked = !target.is_active
        const isExpiredBlocked =
          blockExpiredSale.value && target.is_expired && reqBase - target.reusable_cap > EPSILON

        const availableBaseBefore = roundQty(Math.max(0, target.remaining_base))
        const take =
          !isInactiveBlocked && !isExpiredBlocked
            ? roundQty(Math.min(reqBase, availableBaseBefore))
            : 0

        if (take > EPSILON) {
          target.remaining_base = roundQty(Math.max(0, target.remaining_base - take))
        }

        const shortageBase = roundQty(Math.max(0, reqBase - take))
        const isInsufficient = !isInactiveBlocked && !isExpiredBlocked && shortageBase > EPSILON

        let errorMessage = null
        if (isInactiveBlocked) {
          errorMessage = `التشغيلة [${target.batch_number}] موقوفة وغير متاحة للبيع.`
        } else if (isExpiredBlocked) {
          errorMessage = `التشغيلة [${target.batch_number}] منتهية الصلاحية (${target.expiry_date || ''}).`
        } else if (isInsufficient) {
          errorMessage = `تتجاوز متاح التشغيلة (${roundQty(availableBaseBefore / factor)})`
        }

        return {
          mode: 'manual',
          allocations:
            take > EPSILON
              ? [
                  {
                    item_batch_id: target.id,
                    batch_number: target.batch_number,
                    expiry_date: target.expiry_date,
                    base_quantity: take,
                    unit_quantity: roundQty(take / factor),
                  },
                ]
              : [],
          nextBatch: {
            item_batch_id: target.id,
            batch_number: target.batch_number,
            expiry_date: target.expiry_date,
          },
          availableBase: availableBaseBefore,
          availableInUnit: roundQty(availableBaseBefore / factor),
          totalItemAvailableInUnit: roundQty(totalPoolRemainingBefore / factor),
          shortageBase,
          isInsufficient,
          isExpiredBlocked,
          isInactiveBlocked,
          errorMessage,
        }
      }

      // 2. حالة الصرف التلقائي حسب الأقرب انتهاءً للصلاحية (FEFO)
      const nextAvailableBatch = pool.find((b) => b.remaining_base > EPSILON) || null
      let remaining = reqBase
      const allocations = []

      for (const batch of pool) {
        if (remaining <= EPSILON) break
        if (batch.remaining_base <= EPSILON) continue

        const take = roundQty(Math.min(remaining, batch.remaining_base))
        if (take <= EPSILON) continue

        allocations.push({
          item_batch_id: batch.id,
          batch_number: batch.batch_number,
          expiry_date: batch.expiry_date,
          base_quantity: take,
          unit_quantity: roundQty(take / factor),
        })

        batch.remaining_base = roundQty(Math.max(0, batch.remaining_base - take))
        remaining = roundQty(Math.max(0, remaining - take))
      }

      const shortageBase = remaining > EPSILON ? remaining : 0
      const isInsufficient = reqBase > EPSILON && shortageBase > EPSILON
      const availableInUnit = roundQty(totalPoolRemainingBefore / factor)

      let errorMessage = null
      if (totalPoolRemainingBefore <= EPSILON) {
        errorMessage = 'لا يوجد رصيد صالح متاح في التشغيلات'
      } else if (isInsufficient) {
        errorMessage = `المتاح الصالح بالتشغيلات (${availableInUnit}) أقل من المطلوب`
      }

      return {
        mode: 'auto',
        allocations,
        nextBatch: nextAvailableBatch
          ? {
              item_batch_id: nextAvailableBatch.id,
              batch_number: nextAvailableBatch.batch_number,
              expiry_date: nextAvailableBatch.expiry_date,
            }
          : null,
        availableBase: totalPoolRemainingBefore,
        availableInUnit,
        totalItemAvailableInUnit: availableInUnit,
        shortageBase,
        isInsufficient,
        isExpiredBlocked: false,
        isInactiveBlocked: false,
        errorMessage,
      }
    })
  })

  const getRowBatchSimulation = (index) => {
    return rowBatchSimulations.value[index] || null
  }

  /**
   * جلب قائمة التشغيلات القابلة للاختيار لسطر معين وفق وضع الفاتورة (بيع / مرتجع)
   */
  const getRowSelectableBatches = (row) => {
    if (!isBatchesEnabled.value || !row || !getRowUsesBatchTracking(row)) {
      return []
    }

    if (form.value.invoice_type === 'return') {
      if (row.parent_has_batch_allocations) {
        return Array.isArray(row.parent_return_batches) ? row.parent_return_batches : []
      }
      return Array.isArray(row.available_batches) ? row.available_batches : []
    }

    const list = Array.isArray(row.available_batches) ? row.available_batches : []
    return list
      .map((b) => ({
        ...b,
        effective_base_quantity: getBatchUsableBaseQty(b),
      }))
      .filter(
        (b) =>
          b.effective_base_quantity > EPSILON ||
          (row.item_batch_id && Number(b.id) === Number(row.item_batch_id)),
      )
      .sort(compareBatchesFefo)
  }

  /**
   * الرصيد المعروض في عمود المخزون للسطر بوحدة البيع المختارة
   * - للعملاء القدامى أو الأصناف المستثناة: نفس الحساب القديم تماماً.
   * - لعملاء الباتش: المتاح الصالح أو متاح التشغيلة المختارة (وفي المرتجع: المباع من التشغيلة).
   */
  const getRowEffectiveStock = (row, index) => {
    if (!row || !row.item_id) return 0

    const factor = getRowUnitFactor(row)

    if (!isBatchesEnabled.value || !getRowUsesBatchTracking(row)) {
      if (row.base_stock === null || row.base_stock === undefined) return 0
      return parseFloat((row.base_stock / factor).toFixed(2))
    }

    if (form.value.invoice_type === 'sale') {
      const sim = getRowBatchSimulation(index)
      if (sim) {
        return parseFloat((sim.availableInUnit || 0).toFixed(2))
      }
      const sellable =
        row.sellable_stock !== null && row.sellable_stock !== undefined
          ? parseFloat(row.sellable_stock)
          : parseFloat(row.base_stock) || 0
      return parseFloat((sellable / factor).toFixed(2))
    }

    // وضع المرتجع
    if (row.parent_has_batch_allocations && row.item_batch_id) {
      const matched = (row.parent_return_batches || []).find(
        (b) => Number(b.id) === Number(row.item_batch_id),
      )
      if (matched) {
        return parseFloat(((parseFloat(matched.sold_base_quantity) || 0) / factor).toFixed(2))
      }
    }

    const baseVal =
      row.sellable_stock !== null && row.sellable_stock !== undefined
        ? parseFloat(row.sellable_stock)
        : parseFloat(row.base_stock) || 0
    return parseFloat((baseVal / factor).toFixed(2))
  }

  const isRowBatchShortage = (row, index) => {
    if (!isBatchesEnabled.value || form.value.invoice_type !== 'sale') return false
    if (!row?.item_id || !getRowUsesBatchTracking(row)) return false

    const sim = getRowBatchSimulation(index)
    if (!sim) return false
    return Boolean(sim.isInsufficient || sim.isExpiredBlocked || sim.isInactiveBlocked)
  }

  /**
   * التحقق من عدم تجاوز الكمية المرتجعة للكمية المباعة من نفس التشغيلة في الفاتورة الأصلية
   */
  const isRowReturnQtyExceedingParentBatch = (row) => {
    if (!isBatchesEnabled.value || form.value.invoice_type !== 'return') return false
    if (!row?.item_id || !getRowUsesBatchTracking(row)) return false
    if (!row.parent_has_batch_allocations || !row.item_batch_id) return false

    const matched = (row.parent_return_batches || []).find(
      (b) => Number(b.id) === Number(row.item_batch_id),
    )
    if (!matched) return false

    const itemId = Number(row.item_id)
    const batchId = Number(row.item_batch_id)

    const totalRequestedBase = items.value.reduce((sum, r) => {
      if (Number(r.item_id) === itemId && Number(r.item_batch_id) === batchId) {
        return sum + (parseFloat(r.quantity) || 0) * getRowUnitFactor(r)
      }
      return sum
    }, 0)

    const maxSoldBase = parseFloat(matched.sold_base_quantity) || 0
    return totalRequestedBase - maxSoldBase > EPSILON
  }

  /**
   * التحقق من اكتمال بيانات التشغيلة اليدوية لمرتجع فاتورة قديمة (صدرت قبل تفعيل نظام الباتش)
   */
  const isRowReturnBatchInvalid = (row) => {
    if (!isBatchesEnabled.value || form.value.invoice_type !== 'return') return false
    if (!row?.item_id || !getRowUsesBatchTracking(row)) return false
    if (row.parent_has_batch_allocations) return false
    if (row.item_batch_id) return false

    const batchNo = normalizeBatchNumber(row.batch_number)
    const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
    return !batchNo || !parsedExpiry.valid || !parsedExpiry.isoDate
  }

  const handleBatchSelectionChange = (row) => {
    if (!row) return

    if (!row.item_batch_id) {
      if (form.value.invoice_type === 'sale' || row.parent_has_batch_allocations) {
        row.batch_number = ''
        row.expiry_date = ''
      }
      return
    }

    const selectable = getRowSelectableBatches(row)
    const matched = selectable.find((b) => Number(b.id) === Number(row.item_batch_id))
    if (matched) {
      row.batch_number = normalizeBatchNumber(matched.batch_number)
      row.expiry_date = matched.expiry_date ? String(matched.expiry_date).substring(0, 10) : ''
    }
  }

  /**
   * نسخ بيانات سطر خاضع للتشغيلات في سطر جديد أسفله مباشرة لتقسيم البيع أو المرتجع على تشغيلة أخرى (Alt + B)
   */
  const duplicateRowForNewBatch = (index) => {
    if (!isBatchesEnabled.value) return -1
    const source = items.value[index]
    if (!source || !source.item_id || !getRowUsesBatchTracking(source)) return -1

    const price = parseFloat(source.unit_price) || 0
    const clonedRow = {
      ...createEmptyRow(),
      item_id_display: source.item_id_display,
      item_name: source.item_name,
      item_id: source.item_id,
      item_unit_id: source.item_unit_id,
      available_units: Array.isArray(source.available_units) ? source.available_units : [],
      base_stock: source.base_stock,
      sellable_stock: source.sellable_stock,
      expired_stock: source.expired_stock,
      uses_batch_tracking: true,
      available_batches: Array.isArray(source.available_batches) ? source.available_batches : [],
      parent_return_batches: Array.isArray(source.parent_return_batches)
        ? source.parent_return_batches
        : [],
      parent_has_batch_allocations: Boolean(source.parent_has_batch_allocations),
      item_batch_id: null,
      batch_number: '',
      expiry_date: '',
      _original_allocations: [],
      _batchTouched: false,
      _expiryTouched: false,
      is_price_overridden: Boolean(source.is_price_overridden),
      quantity: 1,
      unit_price: price,
      grand_total: roundQty(1 * price),
      _flashing: false,
      _popping: false,
    }

    const insertIndex = index + 1
    items.value.splice(insertIndex, 0, clonedRow)
    return insertIndex
  }

  // =========================================================================
  // --- دوال ملخص اليوم والعميل الافتراضي وقنوات الدفع ---
  // =========================================================================

  // تحديث ملخص مبيعات المستخدم الحالي لليوم
  const refreshDailySummary = () => {
    return saleStore.fetchDailySummary()
  }

  // دالة تحديد العميل الافتراضي (عام / مباشر)
  const resolveDefaultCustomer = () => {
    const defaultCust = lookupStore.customers?.find((c) => {
      const name = (c.name || c.display_label || '').trim()
      return name.includes('عميل عام') || name.includes('عميل مباشر')
    })
    return defaultCust ? defaultCust.id : ''
  }

  // التحقق مما إذا كان العميل المختار حالياً هو العميل الافتراضي (عام / مباشر)
  const isDefaultCustomer = (customerId) => {
    if (!customerId) return false
    const defaultId = resolveDefaultCustomer()
    if (defaultId && Number(customerId) === Number(defaultId)) return true

    const cust = lookupStore.customers?.find((c) => Number(c.id) === Number(customerId))
    if (!cust) return false

    const name = (cust.name || cust.display_label || '').trim()
    return name.includes('عميل عام') || name.includes('عميل مباشر')
  }

  // تفريغ العميل الافتراضي عند وجود دفع آجل، وإعادته عند الرجوع للدفع الفوري إذا ظل الحقل فارغاً
  const syncCustomerWithCreditState = (hasCreditBalance) => {
    if (hasCreditBalance) {
      if (isDefaultCustomer(form.value.customer_id)) {
        form.value.customer_id = ''
      }
    } else if (!form.value.customer_id) {
      form.value.customer_id = resolveDefaultCustomer()
    }
  }

  // تفريغ جدول الأقساط تلقائياً إذا تحوّل نوع الفاتورة إلى مرتجع مبيعات
  watch(
    () => form.value.invoice_type,
    (newInvoiceType) => {
      if (isHydrating.value) return
      if (newInvoiceType !== 'sale') {
        installments.value = []
      }
    },
  )

  // طريقة الدفع القديمة تبقى مؤثرة في المرتجعات فقط.
  watch(
    () => form.value.payment_type,
    (newType) => {
      if (isHydrating.value || form.value.invoice_type !== 'return') return

      if (newType === 'cash') {
        form.value.bank_id = ''
        form.value.treasury_id = authStore.isTreasuryLocked
          ? authStore.userTreasuryId
          : isEdit.value && saleStore.currentSale?.treasury_id
            ? saleStore.currentSale.treasury_id
            : authStore.user?.treasury_id || ''
      } else if (newType === 'card') {
        form.value.treasury_id = ''
        form.value.bank_id = authStore.isBankLocked
          ? authStore.userBankId
          : isEdit.value && saleStore.currentSale?.bank_id
            ? saleStore.currentSale.bank_id
            : authStore.user?.bank_id || ''
      } else if (newType === 'credit') {
        form.value.treasury_id = ''
        form.value.bank_id = ''
      }

      if (isFormLoaded.value && !form.value.parent_id) {
        syncCustomerWithCreditState(newType === 'credit')
      }
    },
  )

  // ضبط الحسابات الفرعية بما يتوافق مع أزرار الدفع الكامل.
  watch(
    () => form.value.payment_mode,
    (mode) => {
      if (isHydrating.value || form.value.invoice_type !== 'sale') return

      if (mode === 'cash') {
        form.value.bank_id = ''
        if (authStore.isTreasuryLocked) {
          form.value.treasury_id = authStore.userTreasuryId
        } else if (!form.value.treasury_id) {
          form.value.treasury_id = authStore.user?.treasury_id || ''
        }
      } else if (mode === 'bank') {
        form.value.treasury_id = ''
        if (authStore.isBankLocked) {
          form.value.bank_id = authStore.userBankId
        } else if (!form.value.bank_id) {
          form.value.bank_id = authStore.user?.bank_id || ''
        }
      } else if (mode === 'credit') {
        form.value.treasury_id = ''
        form.value.bank_id = ''
      }
    },
  )

  // اختيار الخزينة أو البنك تلقائياً عند إدخال مبلغ في القناة المقابلة.
  watch(
    () => form.value.cash_amount,
    (amount) => {
      if (isHydrating.value || form.value.invoice_type !== 'sale') return

      if (Number(amount) > 0) {
        if (authStore.isTreasuryLocked) {
          form.value.treasury_id = authStore.userTreasuryId
        } else if (!form.value.treasury_id) {
          form.value.treasury_id = authStore.user?.treasury_id || ''
        }
      } else {
        form.value.treasury_id = ''
      }
    },
  )

  watch(
    () => form.value.bank_amount,
    (amount) => {
      if (isHydrating.value || form.value.invoice_type !== 'sale') return

      if (Number(amount) > 0) {
        if (authStore.isBankLocked) {
          form.value.bank_id = authStore.userBankId
        } else if (!form.value.bank_id) {
          form.value.bank_id = authStore.user?.bank_id || ''
        }
      } else {
        form.value.bank_id = ''
      }
    },
  )

  // في وضع التقسيم يُحفظ payment_type القديم كقناة رئيسية للتوافق فقط.
  watch(
    () => [form.value.cash_amount, form.value.bank_amount, form.value.payment_mode],
    ([cashAmount, bankAmount, mode]) => {
      if (isHydrating.value || form.value.invoice_type !== 'sale' || mode !== 'split') return

      if (Number(bankAmount) > 0) {
        form.value.payment_type = 'card'
      } else if (Number(cashAmount) > 0) {
        form.value.payment_type = 'cash'
      } else {
        form.value.payment_type = 'credit'
      }
    },
  )

  // =========================================================================
  // --- مخطط تفاصيل سطور المبيعات ---
  // =========================================================================

  const detailSchema = [
    {
      key: 'item_id',
      extractFromItem: (item) => item.id,
    },
    {
      key: 'available_units',
      defaultValue: [],
      extractFromItem: (item) => item.units || [],
    },
    {
      key: 'base_stock',
      extractFromItem: (item) => parseFloat(item.current_stock) || 0,
    },
    {
      key: 'sellable_stock',
      defaultValue: null,
      extractFromItem: (item) =>
        item.sellable_stock !== undefined && item.sellable_stock !== null
          ? parseFloat(item.sellable_stock)
          : parseFloat(item.current_stock) || 0,
    },
    {
      key: 'expired_stock',
      defaultValue: 0,
      extractFromItem: (item) => parseFloat(item.expired_stock) || 0,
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
      key: 'parent_return_batches',
      defaultValue: [],
      extractFromItem: () => [],
    },
    {
      key: 'parent_has_batch_allocations',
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
      key: '_original_allocations',
      defaultValue: [],
      extractFromItem: () => [],
    },

    // أعمدة مرئية بالترتيب المعتمد لنظام مبيعات التجزئة
    {
      key: 'item_id_display',
      label: 'رقم الصنف',
      widthClass: 'w-[15%]',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => (item.id ? `PRD-${item.id}` : ''),
    },
    {
      key: 'item_name',
      label: 'اسم الصنف التجاري المعتمد',
      widthClass: 'w-[30%]',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => item.name || '',
    },
    {
      key: 'item_unit_id',
      label: 'وحدة البيع',
      slot: 'cell-item_unit_id',
      widthClass: 'w-[15%]',
      type: 'text',
      extractFromItem: (item) => item.units?.[0]?.id || '',
    },
    {
      key: 'quantity',
      label: 'الكمية المباعة',
      type: 'number',
      defaultValue: 1,
      widthClass: 'w-[12%]',
      slot: 'cell-quantity',
    },
    {
      key: 'unit_price',
      label: 'سعر الوحدة',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-[13%]',
      extractFromItem: (item) => {
        const matchedUnit = item.units?.[0]
        if (!matchedUnit) return 0

        const currentCustomer = lookupStore.customers?.find(
          (c) => c.id === form.value.customer_id,
        )
        const priceListId = currentCustomer ? currentCustomer.price_list_id : null

        const matchedPriceEntry =
          priceListId && matchedUnit.prices
            ? matchedUnit.prices.find((p) => p.price_list_id === priceListId)
            : null

        if (
          matchedPriceEntry &&
          matchedPriceEntry.price !== null &&
          matchedPriceEntry.price !== undefined
        ) {
          return matchedPriceEntry.price
        }

        return matchedUnit.price || 0
      },
      slot: 'cell-unit_price',
    },
    {
      key: 'grand_total',
      label: 'الإجمالي',
      type: 'calculated',
      readonly: true,
      summary: true,
      widthClass: 'w-[15%]',
      formula: (row) => {
        const q = parseFloat(row.quantity) || 0
        const p = parseFloat(row.unit_price) || 0
        return parseFloat((q * p).toFixed(4))
      },
      slot: 'cell-grand_total',
    },
    {
      key: 'available_stock',
      label: 'المخزون المتاح',
      type: 'calculated',
      readonly: true,
      widthClass: 'w-[10%]',
      formula: (row) => {
        if (row.base_stock === null || row.base_stock === undefined) return 0
        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) || 1 : 1
        return parseFloat((row.base_stock / factor).toFixed(2))
      },
    },
  ]

  const visibleTableSchema = computed(() => detailSchema.filter((col) => col.label))

  // ربط useDynamicDetails بالـ ref الأصلي
  const { createEmptyRow, handleItemSelected, removeRow } = useDynamicDetails(items, detailSchema, {
    uniqueKeys: ['item_id', 'item_unit_id'],
    mergeQtyKey: 'quantity',
  })

  const triggerAddNewEmptyLine = () => {
    items.value.push(createEmptyRow())
  }

  const handleGlobalItemSelect = (selectedItem) => {
    if (!selectedItem) return
    handleItemSelected(selectedItem)
  }

  // حساب سعر الوحدة لصنف معين وفق فئة أسعار العميل المختار حالياً
  const isCurrentSaleStoreWholesale = () => {
    const matched = resolveStoreById(lookupStore.stores, form.value.store_id)
    if (matched) return Boolean(matched.wholesale_only)
    if (authStore.isStoreLocked) return Boolean(authStore.userStore?.wholesale_only)
    return false
  }

  // وحدة البيع السريع الافتراضية بنفس قاعدة جدول الفاتورة
  const getQuickItemUnit = (product) => {
    const store =
      resolveStoreById(lookupStore.stores, form.value.store_id) ||
      (authStore.isStoreLocked ? authStore.userStore : null)
    return getDefaultUnitForStore(
      product,
      isCurrentSaleStoreWholesale(),
      storePrefersLargestUnit(store),
    )
  }

  // علامة الفاتورة بالباركود: تظهر للمخازن المفعّلة، أو لفاتورة محفوظة بها مسبقاً
  const showPrintItemCodesOption = computed(() => {
    if (form.value.print_item_codes) return true
    const store =
      resolveStoreById(lookupStore.stores, form.value.store_id) ||
      (authStore.isStoreLocked ? authStore.userStore : null)
    return Boolean(store?.barcode_invoice_enabled)
  })

  // أصناف الفاتورة التي لم يُسجل لها أي باركود، لتنبيه البائع قبل الطباعة
  const itemsWithoutPrintCode = computed(() => {
    if (!form.value.print_item_codes) return []
    const names = items.value
      .filter((row) => row.item_id && row.available_units?.[0]?.item_has_barcode === false)
      .map((row) => row.item_name)
    return [...new Set(names)]
  })

  const getQuickItemPrice = (product) => {
    const matchedUnit = getQuickItemUnit(product)
    if (!matchedUnit) return 0

    const currentCustomer = lookupStore.customers?.find(
      (c) => Number(c.id) === Number(form.value.customer_id),
    )
    const priceListId = currentCustomer ? currentCustomer.price_list_id : null

    const matchedPriceEntry =
      priceListId && matchedUnit.prices
        ? matchedUnit.prices.find((p) => Number(p.price_list_id) === Number(priceListId))
        : null

    if (
      matchedPriceEntry &&
      matchedPriceEntry.price !== null &&
      matchedPriceEntry.price !== undefined
    ) {
      return Number(matchedPriceEntry.price) || 0
    }

    return Number(matchedUnit.price) || 0
  }

  // خريطة إجمالي الكميات المضافة في الفاتورة لكل صنف لعرض الشارة وأزرار +/- على البطاقات
  const quickItemQtyMap = computed(() => {
    const map = {}
    items.value.forEach((row) => {
      if (!row?.item_id) return
      const id = Number(row.item_id)
      map[id] = roundQty((map[id] || 0) + (parseFloat(row.quantity) || 0))
    })
    return map
  })

  const triggerQuickRowFeedback = (targetRow, withFlash = true) => {
    if (!targetRow) return
    if (withFlash) {
      targetRow._flashing = false
      nextTick(() => {
        targetRow._flashing = true
      })
      setTimeout(() => {
        if (targetRow) targetRow._flashing = false
      }, 800)
    }

    targetRow._popping = false
    nextTick(() => {
      targetRow._popping = true
    })
    setTimeout(() => {
      if (targetRow) targetRow._popping = false
    }, 400)
  }

  // إضافة صنف من الكتالوج السريع أو زيادة كميته (+1) في السطر المطابق
  const addOrIncrementQuickItem = (product) => {
    if (!product || form.value.invoice_type === 'return') return

    const isWholesale = isCurrentSaleStoreWholesale()
    const allowedUnits = getAllowedUnitsForStore(product, isWholesale)
    const defaultUnit = getQuickItemUnit(product)
    const defaultUnitId = defaultUnit?.id || ''
    const itemUsesBatch = isBatchesEnabled.value && resolveItemUsesBatchTracking(product)

    const existingIndex = items.value.findIndex((it) => {
      if (!it.item_id) return false
      if (Number(it.item_id) !== Number(product.id)) return false
      if (String(it.item_unit_id || '') !== String(defaultUnitId || '')) return false
      if (itemUsesBatch && it.item_batch_id) return false
      return true
    })

    if (existingIndex !== -1) {
      const existingRow = items.value[existingIndex]
      const nextQty = roundQty((parseFloat(existingRow.quantity) || 0) + 1)
      existingRow.quantity = nextQty
      existingRow.grand_total = parseFloat(
        (nextQty * (parseFloat(existingRow.unit_price) || 0)).toFixed(4),
      )
      triggerQuickRowFeedback(existingRow, true)
      return
    }

    const rawBaseStock = parseFloat(
      product.current_stock !== undefined
        ? product.current_stock
        : product.stock !== undefined
          ? product.stock
          : 0,
    )
    const unitPrice = getQuickItemPrice(product)

    const populatedFields = {
      item_id: product.id,
      item_id_display: `PRD-${product.id}`,
      item_name: product.name || '',
      available_units: allowedUnits,
      item_unit_id: defaultUnitId,
      base_stock: rawBaseStock,
      sellable_stock:
        product.sellable_stock !== undefined && product.sellable_stock !== null
          ? parseFloat(product.sellable_stock)
          : rawBaseStock,
      expired_stock: parseFloat(product.expired_stock) || 0,
      uses_batch_tracking: itemUsesBatch,
      available_batches: itemUsesBatch && Array.isArray(product.batches) ? product.batches : [],
      parent_return_batches: [],
      parent_has_batch_allocations: false,
      item_batch_id: null,
      batch_number: '',
      expiry_date: '',
      _original_allocations: [],
      _batchTouched: false,
      _expiryTouched: false,
      is_price_overridden: false,
      unit_price: unitPrice,
      quantity: 1,
      grand_total: parseFloat(unitPrice.toFixed(4)),
    }

    const emptyIndex = items.value.findIndex((row) => !row.item_id)
    if (emptyIndex !== -1) {
      Object.assign(items.value[emptyIndex], populatedFields)
      triggerQuickRowFeedback(items.value[emptyIndex], false)
    } else {
      const newRow = createEmptyRow()
      Object.assign(newRow, populatedFields)
      items.value.push(newRow)
      triggerQuickRowFeedback(newRow, false)
    }

    // إبقاء سطر فارغ في نهاية الجدول جاهزاً لمسح الباركود في أي وقت
    if (!items.value.some((row) => !row.item_id)) {
      triggerAddNewEmptyLine()
    }
  }

  // إنقاص كمية الصنف (-1) من الفاتورة أو حذف سطره عند الوصول للصفر
  const decrementQuickItem = (product) => {
    if (!product || form.value.invoice_type === 'return') return

    const defaultUnit = getQuickItemUnit(product)
    const defaultUnitId = defaultUnit?.id || ''
    let targetIndex = items.value.findIndex((it) => {
      if (!it.item_id) return false
      if (Number(it.item_id) !== Number(product.id)) return false
      if (String(it.item_unit_id || '') !== String(defaultUnitId || '')) return false
      return true
    })

    if (targetIndex === -1) {
      for (let i = items.value.length - 1; i >= 0; i--) {
        if (Number(items.value[i]?.item_id) === Number(product.id)) {
          targetIndex = i
          break
        }
      }
    }

    if (targetIndex === -1) return

    const targetRow = items.value[targetIndex]
    const currentQty = parseFloat(targetRow.quantity) || 0

    if (currentQty > 1) {
      const nextQty = roundQty(currentQty - 1)
      targetRow.quantity = nextQty
      targetRow.grand_total = parseFloat(
        (nextQty * (parseFloat(targetRow.unit_price) || 0)).toFixed(4),
      )
      triggerQuickRowFeedback(targetRow, false)
    } else {
      removeRow(targetIndex)
      if (!items.value.some((row) => !row.item_id)) {
        triggerAddNewEmptyLine()
      }
    }
  }

  const headerSubtotal = computed(() => {
    return items.value.reduce((sum, row) => sum + (parseFloat(row.grand_total) || 0), 0)
  })

  const headerGrandTotal = computed(() => {
    const sub = headerSubtotal.value
    const disc = parseFloat(form.value.discount_amount) || 0
    const tax = parseFloat(form.value.tax_amount) || 0
    return parseFloat(Math.max(0, sub - disc + tax).toFixed(4))
  })

  const roundCurrency = (value) => {
    const amount = Number(value)
    return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0
  }

  // مراقبة وجود رصيد آجل على الفاتورة لتفريغ العميل الافتراضي تلقائياً وإلزام اختيار عميل
  watch(
    () => [
      form.value.invoice_type,
      form.value.payment_mode,
      form.value.cash_amount,
      form.value.bank_amount,
      headerGrandTotal.value,
    ],
    ([invoiceType, paymentMode, cashAmount, bankAmount, grandTotal]) => {
      if (!isFormLoaded.value || isHydrating.value || invoiceType !== 'sale') return

      const total = roundCurrency(grandTotal)
      const paid = roundCurrency(roundCurrency(cashAmount) + roundCurrency(bankAmount))
      const hasCreditBalance =
        paymentMode === 'credit' || (paymentMode === 'split' && roundCurrency(total - paid) > 0)

      syncCustomerWithCreditState(hasCreditBalance)
    },
  )

  const resolveExistingPayment = (sale) => {
    const total = roundCurrency(sale.grand_total)
    const hasStoredAmounts =
      (sale.cash_amount !== null && sale.cash_amount !== undefined) ||
      (sale.bank_amount !== null && sale.bank_amount !== undefined)

    let cashAmount
    let bankAmount

    if (hasStoredAmounts) {
      cashAmount = roundCurrency(sale.cash_amount)
      bankAmount = roundCurrency(sale.bank_amount)
    } else {
      cashAmount = sale.payment_type === 'cash' ? total : 0
      bankAmount = sale.payment_type === 'card' ? total : 0
    }

    let paymentMode
    if (total === 0 && cashAmount === 0 && bankAmount === 0) {
      paymentMode =
        sale.payment_type === 'cash' ? 'cash' : sale.payment_type === 'card' ? 'bank' : 'credit'
    } else if (cashAmount === total && bankAmount === 0 && cashAmount > 0) {
      paymentMode = 'cash'
    } else if (bankAmount === total && cashAmount === 0 && bankAmount > 0) {
      paymentMode = 'bank'
    } else if (cashAmount === 0 && bankAmount === 0) {
      paymentMode = 'credit'
    } else {
      paymentMode = 'split'
    }

    return { cashAmount, bankAmount, paymentMode }
  }

  // في الدفع الكامل يبقى كامل الإجمالي على القناة المختارة عند تغيّر تفاصيل الفاتورة.
  watch(headerGrandTotal, (newTotal) => {
    if (isHydrating.value || form.value.invoice_type !== 'sale') return

    const total = roundCurrency(newTotal)
    if (form.value.payment_mode === 'bank') {
      form.value.cash_amount = 0
      form.value.bank_amount = total
    } else if (form.value.payment_mode === 'cash') {
      form.value.cash_amount = total
      form.value.bank_amount = 0
    } else if (form.value.payment_mode === 'credit') {
      form.value.cash_amount = 0
      form.value.bank_amount = 0
    }
  })

  const getValidationError = (path) => {
    return saleStore.validationErrors?.[path]?.[0] || null
  }

  /**
   * تعبئة جدول المرتجع من فاتورة مبيعات مرجعية (سواء عبر ?return_from=ID أو بالاختيار اليدوي من SaleHeader)
   */
  const hydrateReturnFromParentSale = async (parentSale) => {
    if (!parentSale) return

    const { byItem: parentBatchesMap, hasAllocationsByItem } =
      extractParentReturnBatchesMap(parentSale)

    installments.value = []

    form.value = {
      invoice_type: 'return',
      parent_id: parentSale.id,
      store_id: parentSale.store_id || '',
      cost_center_id: authStore.isBranchLocked
        ? authStore.userCostCenterId
        : parentSale.cost_center_id
          ? Number(parentSale.cost_center_id)
          : null,
      treasury_id: parentSale.treasury_id || '',
      bank_id: parentSale.bank_id || '',
      cash_amount: null,
      bank_amount: null,
      payment_mode:
        parentSale.payment_type === 'cash'
          ? 'cash'
          : parentSale.payment_type === 'card'
            ? 'bank'
            : 'credit',
      customer_id: parentSale.customer_id,
      sales_representative_id: parentSale.sales_representative_id || null,
      collection_representative_id: parentSale.collection_representative_id || null,
      collector_follows_sales_rep: parentSale.collection_representative_id
        ? Number(parentSale.collection_representative_id) ===
          Number(parentSale.sales_representative_id)
        : false,
      invoice_date: getTodayDateString(),
      payment_type: parentSale.payment_type,
      discount_amount: 0,
      tax_amount: 0,
      customer_name_text: parentSale.customer_name_text || null,
      print_item_codes: Boolean(parentSale.print_item_codes),
      notes: `مردود مبيعات تلقائي ناتج عن الفاتورة المرجعية رقم: ${parentSale.invoice_number || parentSale.id}`,
    }
    applyUserFinancialLocks()

    items.value = (parentSale.items || []).map((it) => {
      const itemId = Number(it.item_id)
      const parentBatches = parentBatchesMap.get(itemId) || []
      const hasParentAllocations = Boolean(hasAllocationsByItem.get(itemId))
      const usesBatch = Boolean(
        isBatchesEnabled.value &&
          (it.uses_batch_tracking ?? (hasParentAllocations || Boolean(it.item_batch_id))),
      )

      const resolvedBatchId = usesBatch && it.item_batch_id ? Number(it.item_batch_id) : null
      const matchedParentBatch = resolvedBatchId
        ? parentBatches.find((b) => Number(b.id) === resolvedBatchId)
        : null

      return {
        item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
        item_name: it.item_name || '',
        item_id: it.item_id,
        item_unit_id: it.item_unit_id,
        quantity: it.quantity,
        unit_price: it.unit_price,
        grand_total: it.grand_total,
        available_units: it.available_units || [],
        base_stock: parseFloat(it.current_stock) || 0,
        sellable_stock: parseFloat(it.current_stock) || 0,
        expired_stock: 0,
        uses_batch_tracking: usesBatch,
        available_batches: [],
        parent_return_batches: parentBatches,
        parent_has_batch_allocations: hasParentAllocations,
        item_batch_id: resolvedBatchId,
        batch_number: matchedParentBatch
          ? normalizeBatchNumber(matchedParentBatch.batch_number)
          : resolvedBatchId
            ? normalizeBatchNumber(it.batch_number)
            : '',
        expiry_date: matchedParentBatch?.expiry_date
          ? String(matchedParentBatch.expiry_date).substring(0, 10)
          : resolvedBatchId && it.expiry_date
            ? String(it.expiry_date).substring(0, 10)
            : '',
        _original_allocations: Array.isArray(it.batch_allocations) ? it.batch_allocations : [],
        _flashing: false,
        _popping: false,
      }
    })

    const targetStoreId = form.value.store_id || parentSale.store_id
    if (targetStoreId) {
      await lookupStore.fetchItems({
        is_active: 1,
        store_id: targetStoreId,
        all: true,
        for_sale: 0,
      })

      const itemsById = new Map((lookupStore.items || []).map((i) => [Number(i.id), i]))
      items.value.forEach((row) => {
        const matchedStoreItem = itemsById.get(Number(row.item_id))
        if (matchedStoreItem) {
          row.available_units = matchedStoreItem.units || row.available_units || []
        }
        hydrateRowBatchesFromStore(row, matchedStoreItem, false)
      })
    }
  }

  /**
   * جلب أصناف وتشغيلات الفاتورة الأصلية بضغطة واحدة عند التحويل اليدوي لمردودات مبيعات
   */
  const loadItemsFromParentSale = async () => {
    if (form.value.invoice_type !== 'return' || !form.value.parent_id) {
      return
    }

    loadingParentItems.value = true
    isHydrating.value = true
    try {
      const parentSale = await saleStore.fetchSaleById(form.value.parent_id)
      if (!parentSale || !Array.isArray(parentSale.items) || parentSale.items.length === 0) {
        toast.warning('لا توجد أصناف متاحة في الفاتورة الأصلية المحددة.')
        return
      }

      await hydrateReturnFromParentSale(parentSale)
      toast.success(
        `تم جلب (${items.value.length}) صنفاً من الفاتورة ${parentSale.invoice_number || `#${parentSale.id}`} بنجاح؛ يمكنك تعديل الكميات المرتجعة الآن.`,
      )
    } catch (err) {
      console.error('فشل جلب أصناف الفاتورة الأصلية للمردود:', err)
      toast.error('فشل في جلب أصناف الفاتورة الأصلية.')
    } finally {
      isHydrating.value = false
      loadingParentItems.value = false
    }
  }

  // إعادة تعيين وتصفير الفاتورة تلقائياً للبدء الفوري بالفاتورة التالية في وضع الـ POS
  const resetFormForNextSale = async () => {
    items.value = []
    installments.value = []
    originalSaleBatchCaps.value = {}
    originalSaleBatchMeta.value = {}

    form.value.invoice_type = 'sale'
    form.value.parent_id = null
    form.value.store_id = authStore.user?.store_id || form.value.store_id || ''
    form.value.cost_center_id = authStore.isBranchLocked ? authStore.userCostCenterId : null
    form.value.treasury_id = authStore.user?.treasury_id || ''
    form.value.bank_id = authStore.user?.bank_id || ''
    form.value.cash_amount = 0
    form.value.bank_amount = 0
    form.value.payment_mode = 'bank'
    form.value.payment_type = 'card'
    form.value.discount_amount = 0
    form.value.tax_amount = 0
    form.value.customer_name_text = null
    form.value.print_item_codes = false
    form.value.notes = ''
    form.value.invoice_date = getTodayDateString()
    applyUserFinancialLocks()

    form.value.customer_id = resolveDefaultCustomer()
    form.value.collector_follows_sales_rep = true
    if (settingStore.isRepresentativesEnabled && form.value.customer_id) {
      const defCust = lookupStore.customers?.find(
        (c) => Number(c.id) === Number(form.value.customer_id),
      )
      form.value.sales_representative_id = defCust?.sales_representative_id || null
      form.value.collection_representative_id = form.value.sales_representative_id
    } else {
      form.value.sales_representative_id = null
      form.value.collection_representative_id = null
    }

    if (form.value.store_id) {
      await lookupStore.fetchItems({
        is_active: 1,
        store_id: form.value.store_id,
        all: true,
        for_sale: 1,
      })
    }

    // ضمان جاهزية سطر فارغ فوري للباركود بعد التصفير
    if (items.value.length === 0) {
      triggerAddNewEmptyLine()
    }

    await nextTick()
    window.dispatchEvent(new CustomEvent('pos:focus-barcode'))
  }

  // التعامل مع أجهزة وشاشات العرض كاملة (Fullscreen API)
  const checkFullscreen = () => {
    isFullscreen.value = !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    )
  }

  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen.value) {
        const root = document.documentElement
        if (root.requestFullscreen) {
          await root.requestFullscreen()
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen()
        } else if (root.msRequestFullscreen) {
          await root.msRequestFullscreen()
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen()
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen()
        }
      }
    } catch (err) {
      console.warn('تعذر تبديل وضع ملء الشاشة برمجياً:', err)
    }
  }

  // خروج آمن من شاشة الكاشير والرجوع للنظام العادي
  const exitPosTerminal = async () => {
    if (isFullscreen.value) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        }
      } catch (e) {
        console.warn(e)
      }
    }

    if (window.opener) {
      window.close()
    } else {
      router.push('/app/sales')
    }
  }

  // فتح معاينة مسودة الفاتورة الحالية من واقع المدخلات المعروضة على الشاشة
  const openDraftPreview = () => {
    const validItems = items.value.filter((row) => row.item_id && row.item_unit_id)
    if (validItems.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل لمعاينة الفاتورة.')
      return
    }

    const currentCustomer = lookupStore.customers?.find((c) => c.id === form.value.customer_id)

    const previewInstallments =
      isInstallmentsEnabled.value &&
      form.value.invoice_type === 'sale' &&
      Array.isArray(installments.value) &&
      installments.value.length > 0
        ? installments.value.map((inst, idx) => ({
            installment_number: idx + 1,
            label: (inst.label && String(inst.label).trim()) || `Pay ${idx + 1}`,
            due_date: String(inst.due_date || '').substring(0, 10),
            amount: roundCurrency(inst.amount),
            notes: inst.notes || '',
          }))
        : []

    previewSaleData.value = {
      ...form.value,
      id: isEdit.value ? route.params.id : null,
      invoice_number: isEdit.value
        ? saleStore.currentSale?.invoice_number || `#${route.params.id}`
        : 'مسودة جديدة (قيد الإدخال)',
      customer_name: currentCustomer?.name || form.value.customer_name_text || 'غير محدد',
      customer_phone: currentCustomer?.phone || '',
      subtotal: headerSubtotal.value,
      grand_total: headerGrandTotal.value,
      installments: previewInstallments,
      items: validItems.map((row) => {
        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        return {
          item_id: row.item_id,
          item_name: row.item_name,
          item_unit_id: row.item_unit_id,
          unit_name: matchedUnit?.unit_name || matchedUnit?.name || '',
          quantity: parseFloat(row.quantity) || 0,
          unit_price: parseFloat(row.unit_price) || 0,
          grand_total: parseFloat(row.grand_total) || 0,
        }
      }),
    }

    isPreviewModalOpen.value = true
  }

  // فتح معاينة آخر فاتورة تم حفظها بنجاح
  const openLastSavedPreview = () => {
    if (lastSavedSale.value) {
      previewSaleData.value = lastSavedSale.value
      isPreviewModalOpen.value = true
    } else {
      toast.info('لا توجد فاتورة مرحلة سابقة في هذه الجلسة لمعاينتها.')
    }
  }

  onMounted(async () => {
    saleStore.error = null
    saleStore.validationErrors = null

    document.addEventListener('fullscreenchange', checkFullscreen)
    document.addEventListener('webkitfullscreenchange', checkFullscreen)

    // جلب ملخص مبيعات اليوم للمستخدم الحالي بالتوازي مع تحميل إعدادات التشغيل والعملاء
    refreshDailySummary()

    await Promise.all([
      settingStore.fetchRuntimeSettings(),
      lookupStore.fetchCustomers(),
      lookupStore.categories.length === 0
        ? lookupStore.fetchCategories().catch(() => [])
        : Promise.resolve(),
    ])

    // تطبيق عرض الرول الافتراضي من إعدادات النظام فقط إذا لم يحدده المستخدم مسبقاً في المتصفح
    if (localStorage.getItem(STORAGE_KEY_RECEIPT_WIDTH) === null) {
      receiptWidth.value = settingStore.printReceiptWidth === 58 ? '58mm' : '80mm'
    }

    if (isEdit.value) {
      isHydrating.value = true
      await saleStore.fetchSale(route.params.id)
      if (saleStore.currentSale) {
        const cur = saleStore.currentSale
        const existingPayment = resolveExistingPayment(cur)

        // تسجيل حدود التشغيلات القابلة لإعادة الاستخدام في وضع تعديل فاتورة البيع
        const caps = {}
        const meta = {}
        if (isBatchesEnabled.value && cur.invoice_type === 'sale') {
          ;(cur.items || []).forEach((it) => {
            ;(it.batch_allocations || []).forEach((alloc) => {
              const bId = Number(alloc.item_batch_id)
              if (!bId) return
              caps[bId] = roundQty((caps[bId] || 0) + (parseFloat(alloc.base_quantity) || 0))
              if (!meta[bId]) {
                meta[bId] = {
                  id: bId,
                  item_id: Number(it.item_id),
                  batch_number: normalizeBatchNumber(alloc.batch_number),
                  expiry_date: alloc.expiry_date
                    ? String(alloc.expiry_date).substring(0, 10)
                    : null,
                }
              }
            })
          })
        }
        originalSaleBatchCaps.value = caps
        originalSaleBatchMeta.value = meta

        // إذا كان المستند قيد التعديل مرتجع مبيعات مع تفعيل الباتش، نجلب الفاتورة الأم لمعرفة تشغيلاتها
        let parentBatchesMap = new Map()
        let hasAllocationsByItem = new Map()
        if (isBatchesEnabled.value && cur.invoice_type === 'return' && cur.parent_id) {
          try {
            const parentSale = await saleStore.fetchSaleById(cur.parent_id)
            const extracted = extractParentReturnBatchesMap(parentSale)
            parentBatchesMap = extracted.byItem
            hasAllocationsByItem = extracted.hasAllocationsByItem
          } catch (err) {
            console.error('فشل جلب تشغيلات الفاتورة الأم أثناء تعديل المرتجع:', err)
          }
        }

        form.value = {
          invoice_type: cur.invoice_type,
          parent_id: cur.parent_id,
          store_id: cur.store_id || '',
          cost_center_id: authStore.isBranchLocked
            ? authStore.userCostCenterId
            : cur.cost_center_id
              ? Number(cur.cost_center_id)
              : null,
          treasury_id: cur.treasury_id || '',
          bank_id: cur.bank_id || '',
          cash_amount: existingPayment.cashAmount,
          bank_amount: existingPayment.bankAmount,
          payment_mode: existingPayment.paymentMode,
          customer_id: cur.customer_id,
          sales_representative_id: cur.sales_representative_id || null,
          collection_representative_id: cur.collection_representative_id || null,
          collector_follows_sales_rep: cur.collection_representative_id
            ? Number(cur.collection_representative_id) === Number(cur.sales_representative_id)
            : existingPayment.cashAmount + existingPayment.bankAmount <= 0,
          invoice_date: cur.invoice_date.substr(0, 10),
          payment_type: cur.payment_type,
          discount_amount: cur.discount_amount || 0,
          tax_amount: cur.tax_amount || 0,
          customer_name_text: cur.customer_name_text || null,
          print_item_codes: Boolean(cur.print_item_codes),
          notes: cur.notes || '',
        }
        applyUserFinancialLocks()

        // تحميل جدول الأقساط الحالي للفاتورة عند تفعيل النظام
        if (
          isInstallmentsEnabled.value &&
          cur.invoice_type === 'sale' &&
          Array.isArray(cur.installments)
        ) {
          installments.value = cur.installments.map((inst, idx) => ({
            installment_number: Number(inst.installment_number) || idx + 1,
            label: inst.label || `Pay ${idx + 1}`,
            due_date: inst.due_date ? String(inst.due_date).substring(0, 10) : '',
            amount: roundCurrency(inst.amount),
            notes: inst.notes || '',
          }))
        } else {
          installments.value = []
        }

        items.value = (cur.items || []).map((it) => {
          const itemId = Number(it.item_id)
          const allocations = Array.isArray(it.batch_allocations) ? it.batch_allocations : []
          const usesBatch = Boolean(
            isBatchesEnabled.value &&
              (it.uses_batch_tracking ?? (allocations.length > 0 || Boolean(it.item_batch_id))),
          )

          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            quantity: it.quantity,
            unit_price: it.unit_price,
            grand_total: it.grand_total,
            available_units: it.available_units || [],
            base_stock: parseFloat(it.current_stock) || 0,
            sellable_stock: parseFloat(it.current_stock) || 0,
            expired_stock: 0,
            uses_batch_tracking: usesBatch,
            available_batches: [],
            parent_return_batches: parentBatchesMap.get(itemId) || [],
            parent_has_batch_allocations: Boolean(hasAllocationsByItem.get(itemId)),
            item_batch_id: usesBatch && it.item_batch_id ? Number(it.item_batch_id) : null,
            batch_number: usesBatch ? normalizeBatchNumber(it.batch_number) : '',
            expiry_date: usesBatch && it.expiry_date ? String(it.expiry_date).substring(0, 10) : '',
            _original_allocations: allocations,
            _flashing: false,
            _popping: false,
          }
        })

        const targetStoreId = form.value.store_id || cur.store_id
        if (targetStoreId) {
          await lookupStore.fetchItems({
            is_active: 1,
            store_id: targetStoreId,
            all: true,
            for_sale: cur.invoice_type === 'sale' ? 1 : 0,
          })

          const itemsById = new Map((lookupStore.items || []).map((it) => [Number(it.id), it]))

          // حقن مصفوفة الوحدات والأسعار والتشغيلات المحدثة لكل صنف تم تحميله تاريخياً
          items.value.forEach((row) => {
            const matchedStoreItem = itemsById.get(Number(row.item_id))
            if (matchedStoreItem) {
              row.available_units = matchedStoreItem.units || []
            }
            hydrateRowBatchesFromStore(row, matchedStoreItem, false)
          })
        }
      }
      isHydrating.value = false
    } else if (route.query.return_from) {
      isHydrating.value = true
      await saleStore.fetchSale(route.query.return_from)
      if (saleStore.currentSale) {
        await hydrateReturnFromParentSale(saleStore.currentSale)
      }
      isHydrating.value = false
    } else {
      installments.value = []

      if (authStore.user) {
        form.value.store_id = authStore.user.store_id || ''
        form.value.cost_center_id = authStore.isBranchLocked ? authStore.userCostCenterId : null
        form.value.treasury_id = authStore.user.treasury_id || ''
        form.value.bank_id = authStore.user.bank_id || ''
        form.value.customer_name_text = null
      }

      lookupStore.fetchLeafCostCenters().catch(() => [])

      form.value.invoice_date = getTodayDateString()
      form.value.payment_type = 'card'
      form.value.payment_mode = 'bank'
      form.value.cash_amount = 0
      form.value.bank_amount = roundCurrency(headerGrandTotal.value)
      if (authStore.user?.bank_id) {
        form.value.bank_id = authStore.user.bank_id
      }
      applyUserFinancialLocks()

      form.value.customer_id = resolveDefaultCustomer()
      form.value.collector_follows_sales_rep = true
      if (settingStore.isRepresentativesEnabled && form.value.customer_id) {
        const defCust = lookupStore.customers?.find(
          (c) => Number(c.id) === Number(form.value.customer_id),
        )
        form.value.sales_representative_id = defCust?.sales_representative_id || null
        form.value.collection_representative_id = form.value.sales_representative_id
      } else {
        form.value.sales_representative_id = null
        form.value.collection_representative_id = null
      }
    }

    isFormLoaded.value = true
  })

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', checkFullscreen)
    document.removeEventListener('webkitfullscreenchange', checkFullscreen)
    cleanupThermalPrint()
    if (posChannel) {
      posChannel.close()
    }
  })

  const validateBatchRowsBeforeSubmit = () => {
    if (!isBatchesEnabled.value) return true

    for (let i = 0; i < items.value.length; i++) {
      const row = items.value[i]
      if (!row.item_id || !row.item_unit_id) continue
      if (!getRowUsesBatchTracking(row)) continue

      const itemLabel = row.item_name || `السطر رقم (${i + 1})`
      const qty = parseFloat(row.quantity) || 0
      if (qty <= 0) {
        toast.error(`الصنف [${itemLabel}]: يجب أن تكون الكمية أكبر من الصفر.`)
        return false
      }

      if (form.value.invoice_type === 'sale') {
        const sim = getRowBatchSimulation(i)
        if (sim && (sim.isInactiveBlocked || sim.isExpiredBlocked || sim.isInsufficient)) {
          toast.error(
            `الصنف [${itemLabel}]: ${sim.errorMessage || 'لا يتوفر رصيد صالح كافٍ في التشغيلات.'}`,
          )
          return false
        }
      } else {
        // وضع المرتجع
        if (row.parent_has_batch_allocations) {
          if (isRowReturnQtyExceedingParentBatch(row)) {
            toast.error(
              `الصنف [${itemLabel}]: الكمية المرتجعة للتشغيلة المحددة تتجاوز الكمية المباعة منها في الفاتورة الأصلية.`,
            )
            return false
          }
        } else if (!row.item_batch_id) {
          row.batch_number = normalizeBatchNumber(row.batch_number)
          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
          if (!row.batch_number || !parsedExpiry.valid || !parsedExpiry.isoDate) {
            toast.error(
              `الصنف [${itemLabel}]: الفاتورة الأصلية لا تحتوي تشغيلات مسجلة؛ يرجى اختيار تشغيلة من المستودع أو إدخال رقم التشغيلة وتاريخ الصلاحية (مثل 08/28).`,
            )
            return false
          }
          row.expiry_date = parsedExpiry.isoDate
        }
      }
    }

    return true
  }

  /**
   * التحقق من سلامة جدول الأقساط وتطابقه مع المبلغ المتبقي الآجل للفاتورة (يعمل فقط عند تفعيل الميزة)
   */
  const validateInstallmentsBeforeSubmit = () => {
    if (!isInstallmentsEnabled.value || form.value.invoice_type !== 'sale') {
      return true
    }

    if (!Array.isArray(installments.value) || installments.value.length === 0) {
      return true
    }

    const total = roundCurrency(headerGrandTotal.value)
    const paid = roundCurrency(
      roundCurrency(form.value.cash_amount) + roundCurrency(form.value.bank_amount),
    )
    const remaining = roundCurrency(Math.max(0, total - paid))

    if (remaining <= 0) {
      toast.warning('لا يوجد مبلغ متبقٍ آجل على الفاتورة لتقسيمه إلى أقساط.')
      return false
    }

    let sum = 0
    for (let i = 0; i < installments.value.length; i++) {
      const row = installments.value[i]
      const seqLabel = row.label || `Pay ${i + 1}`
      const dueDate = String(row.due_date || '').trim()
      const amt = roundCurrency(row.amount)

      if (!dueDate) {
        toast.error(`يرجى تحديد تاريخ الاستحقاق للدفعة [${seqLabel}].`)
        return false
      }

      if (amt <= 0) {
        toast.error(`يجب أن يكون مبلغ الدفعة [${seqLabel}] أكبر من الصفر.`)
        return false
      }

      sum = roundCurrency(sum + amt)
    }

    if (Math.abs(sum - remaining) > 0.01) {
      toast.error(
        `مجموع الأقساط (${formatNumber(sum)}) يجب أن يساوي المبلغ المتبقي الآجل للفاتورة (${formatNumber(remaining)}).`,
      )
      return false
    }

    return true
  }

  const handleSubmit = async (targetStatus = null) => {
    if (isReadOnly.value) {
      toast.warning('لا تملك صلاحية تعديل أو حفظ هذا المستند.')
      return
    }

    const resolvedStatus =
      targetStatus === 'draft' || targetStatus === 'confirmed'
        ? targetStatus
        : isEdit.value
          ? currentSaleStatus.value
          : canConfirmDirect.value
            ? 'confirmed'
            : 'draft'

    const isSavingDraft = resolvedStatus === 'draft'

    // ضمان إرسال تاريخ اليوم الفعلي في الفواتير الجديدة
    if (!isEdit.value) {
      form.value.invoice_date = getTodayDateString()
    }

    // التحقق من اختيار العميل (خاصة في الفواتير الآجلة التي يتم فيها تفريغ العميل الافتراضي)
    if (!form.value.customer_id) {
      toast.warning('يرجى اختيار العميل أولاً قبل ترحيل الفاتورة.')
      return
    }

    // التحقق من اختيار مركز التكلفة للمدير عند وجود مراكز نشطة
    if (
      !authStore.isBranchLocked &&
      lookupStore.hasActiveLeafCenters &&
      !form.value.cost_center_id &&
      form.value.invoice_type === 'sale'
    ) {
      toast.warning('يرجى اختيار مركز التكلفة أولاً قبل ترحيل الفاتورة.')
      return
    }

    // التحقق من تحديد الفاتورة الأصلية في وضع المردودات
    if (form.value.invoice_type === 'return' && !form.value.parent_id) {
      toast.warning('يرجى تحديد فاتورة المبيعات الأصلية المرجعية قبل حفظ المردود.')
      return
    }

    // ضمان عدم تمرير خصم غير مصرح به من الواجهة
    if (!canApplyDiscount.value) {
      form.value.discount_amount = isEdit.value
        ? parseFloat(saleStore.currentSale?.discount_amount) || 0
        : 0
    }

    // 1. الفحص الذكي لسقف السعر الأدنى (قاعدة المستويات الثلاثة) لفواتير البيع فقط:
    //    - أقل من التكلفة (عند التكلفة > 0): منع صارم دائماً.
    //    - تعديل يدوي من الكاشير تحت الحد الأدنى: منع صارم.
    //    - سعر البطاقة المقرب أو فئة سعر معتمدة دون تعديل يدوي: يُسمح مع تنبيه أصفر في الجدول.
    if (form.value.invoice_type === 'sale') {
      for (let i = 0; i < items.value.length; i++) {
        const row = items.value[i]
        if (!row.item_id || !row.item_unit_id) continue

        const matchedUnit = row.available_units?.find(
          (u) => Number(u.id) === Number(row.item_unit_id),
        )
        const unitCost = matchedUnit ? Number(matchedUnit.cost) || 0 : 0
        const minPrice =
          matchedUnit && matchedUnit.min_allowed_price !== undefined
            ? Number(matchedUnit.min_allowed_price) || 0
            : 0

        const currentUnitPrice = parseFloat(row.unit_price) || 0
        const itemName = row.item_name || `الصنف في السطر (${i + 1})`
        const unitName = matchedUnit?.unit_name || 'الوحدة المختارة'

        if (unitCost > 0 && currentUnitPrice + 0.009 < unitCost) {
          toast.error(
            `لا يمكن حفظ الفاتورة: سعر الصنف [${itemName}] لوحدة [${unitName}] (${formatNumber(currentUnitPrice)}) أقل من التكلفة (${formatNumber(unitCost)}).`,
          )
          return
        }

        if (row.is_price_overridden && minPrice > 0 && currentUnitPrice + 0.009 < minPrice) {
          toast.error(
            `لا يمكن حفظ الفاتورة: سعر الصنف [${itemName}] لوحدة [${unitName}] (${formatNumber(currentUnitPrice)}) أقل من السعر الأدنى المسموح به (${formatNumber(minPrice)}).`,
          )
          return
        }
      }
    }

    // 2. فحص قواعد التشغيلات عند تفعيل النظام فقط وللفواتير المؤكدة (المسودة لا تخصم مخزوناً بعد)
    if (!isSavingDraft && !validateBatchRowsBeforeSubmit()) {
      return
    }

    // 3. فحص تطابق جدول الأقساط مع المبلغ المتبقي الآجل عند تفعيل النظام فقط
    if (!isSavingDraft && !validateInstallmentsBeforeSubmit()) {
      return
    }

    const filledRows = items.value.filter((row) => row.item_id && row.item_unit_id)

    if (filledRows.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل لإصدار الفاتورة.')
      return
    }

    const dynamicItemsPayload = filledRows.map((row) => {
      const baseItemPayload = {
        item_id: row.item_id,
        item_unit_id: row.item_unit_id,
        quantity: parseFloat(row.quantity) || 0,
        unit_price: parseFloat(row.unit_price) || 0,
        subtotal: parseFloat(row.grand_total) || 0,
        discount_amount: 0,
        grand_total: parseFloat(row.grand_total) || 0,
      }

      // عزل تام: لا تُضاف أي حقول باتش لطلبات العملاء القدامى أو الأصناف المستثناة
      if (isBatchesEnabled.value && getRowUsesBatchTracking(row)) {
        baseItemPayload.item_batch_id = row.item_batch_id ? Number(row.item_batch_id) : null

        if (
          form.value.invoice_type === 'return' &&
          !row.parent_has_batch_allocations &&
          !row.item_batch_id
        ) {
          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
          baseItemPayload.batch_number = normalizeBatchNumber(row.batch_number) || null
          baseItemPayload.expiry_date = parsedExpiry.isoDate || null
        }
      }

      return baseItemPayload
    })

    const finalPayload = {
      ...form.value,
      status: resolvedStatus,
      cost_center_id: authStore.isBranchLocked
        ? authStore.userCostCenterId
        : form.value.cost_center_id
          ? Number(form.value.cost_center_id)
          : null,
      subtotal: headerSubtotal.value,
      grand_total: headerGrandTotal.value,
      cash_amount: roundCurrency(form.value.cash_amount),
      bank_amount: roundCurrency(form.value.bank_amount),
      items: dynamicItemsPayload,
    }
    applyUserFinancialLocks(finalPayload, { isPayload: true })

    // عزل تام: إرفاق جدول الأقساط فقط عند تفعيل ميزة الأقساط في الإعدادات
    const normalizedInstallments =
      isInstallmentsEnabled.value &&
      form.value.invoice_type === 'sale' &&
      Array.isArray(installments.value) &&
      installments.value.length > 0
        ? installments.value.map((inst, idx) => ({
            installment_number: idx + 1,
            label: (inst.label && String(inst.label).trim()) || `Pay ${idx + 1}`,
            due_date: String(inst.due_date || '').substring(0, 10),
            amount: roundCurrency(inst.amount),
            notes: inst.notes ? String(inst.notes).trim() : null,
          }))
        : []

    if (isInstallmentsEnabled.value && form.value.invoice_type === 'sale') {
      finalPayload.installments = normalizedInstallments
    }

    // تجهيز لقطة بنود الفاتورة بالأسماء والوحدات لعرضها في المعاينة حتى بعد تصفير الشاشة
    const previewSnapshotItems = filledRows.map((row) => {
      const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
      return {
        item_id: row.item_id,
        item_name: row.item_name,
        item_unit_id: row.item_unit_id,
        unit_name: matchedUnit?.unit_name || matchedUnit?.name || '',
        quantity: parseFloat(row.quantity) || 0,
        unit_price: parseFloat(row.unit_price) || 0,
        grand_total: parseFloat(row.grand_total) || 0,
      }
    })

    const currentCustomer = lookupStore.customers?.find((c) => c.id === form.value.customer_id)

    // payment_mode و collector_follows_sales_rep حالات واجهة فقط، ولا تُرسل إلى الخادم.
    delete finalPayload.payment_mode
    delete finalPayload.collector_follows_sales_rep

    // عزل تام: لا تُرسل حقول المناديب إذا كان نظام المناديب معطلاً
    if (!settingStore.isRepresentativesEnabled) {
      delete finalPayload.sales_representative_id
      delete finalPayload.collection_representative_id
    } else {
      const hasImmediateCollection =
        finalPayload.invoice_type === 'return'
          ? ['cash', 'card'].includes(finalPayload.payment_type)
          : roundCurrency(finalPayload.cash_amount) + roundCurrency(finalPayload.bank_amount) > 0

      finalPayload.collection_representative_id = hasImmediateCollection
        ? form.value.collection_representative_id
          ? Number(form.value.collection_representative_id)
          : null
        : null
    }

    // لا تُرسل حقول الدفع الجديدة في المرتجعات، للحفاظ على مسارها الحالي.
    if (finalPayload.invoice_type === 'return') {
      delete finalPayload.cash_amount
      delete finalPayload.bank_amount
    }

    submittingMode.value = resolvedStatus

    try {
      if (isEdit.value) {
        const wasDraft = isDraftInvoice.value
        await saleStore.updateSale(route.params.id, finalPayload)
        if (!isSavingDraft) {
          await refreshDailySummary()
        }
        toast.success(
          wasDraft && !isSavingDraft
            ? 'تم اعتماد وترحيل فاتورة المبيعات وخصم المخزون بنجاح.'
            : isSavingDraft
              ? 'تم حفظ تعديلات مسودة المبيعات بنجاح.'
              : 'تم تحديث ومزامنة مستند المبيعات بنجاح.',
        )
        returnToList()
      } else {
        const response = await saleStore.createSale(finalPayload)
        const savedSaleObj = response?.data || response

        // دمج توزيعات التشغيلات الفعلية العائدة من الخادم (FEFO) في لقطة الفاتورة المحفوظة
        const serverItems = Array.isArray(savedSaleObj?.items) ? savedSaleObj.items : []
        const completedItems = previewSnapshotItems.map((snap, idx) => {
          const srv = serverItems[idx]
          if (!srv) return snap
          return {
            ...snap,
            print_code: srv.print_code ?? null,
            item_batch_id: srv.item_batch_id ?? null,
            batch_number: srv.batch_number ?? null,
            expiry_date: srv.expiry_date ?? null,
            batch_allocations: Array.isArray(srv.batch_allocations) ? srv.batch_allocations : [],
          }
        })

        const completedSavedSale = {
          ...finalPayload,
          id: savedSaleObj?.id || null,
          invoice_number:
            savedSaleObj?.invoice_number || (savedSaleObj?.id ? `#${savedSaleObj.id}` : null),
          customer_name: currentCustomer?.name || 'عميل عام / مباشر',
          customer_phone: currentCustomer?.phone || '',
          user_name: savedSaleObj?.user_name || authStore.user?.name || '',
          pdf_url: savedSaleObj?.pdf_url || null,
          store_thermal_header_enabled: savedSaleObj?.store_thermal_header_enabled,
          created_at: savedSaleObj?.created_at || new Date().toISOString(),
          installments:
            Array.isArray(savedSaleObj?.installments) && savedSaleObj.installments.length > 0
              ? savedSaleObj.installments
              : normalizedInstallments,
          items: completedItems,
        }

        lastSavedSale.value = completedSavedSale

        // تحديث ملخص مبيعات اليوم للمستخدم الحالي فوراً بعد حفظ الفاتورة المؤكدة
        if (!isSavingDraft) {
          refreshDailySummary()
        }

        toast.success(
          isSavingDraft
            ? 'تم حفظ مسودة فاتورة المبيعات بنجاح بانتظار المراجعة والاعتماد.'
            : form.value.invoice_type === 'return'
              ? 'تم ترحيل مستند مردود المبيعات وإدخال الأرصدة للمخازن بنجاح.'
              : 'تم ترحيل فاتورة المبيعات بنجاح، والشاشة جاهزة للفاتورة التالية.',
        )

        // إرسال إشعار عبر قناة البث الحية لتحديث شاشة SalesList في الخلفية
        if (posChannel) {
          posChannel.postMessage({
            type: 'SALE_SAVED',
            saleId: savedSaleObj?.id,
            timestamp: Date.now(),
          })
        }

        // الطباعة التلقائية لفاتورة الرول الصغيرة للفواتير المؤكدة فقط
        if (!isSavingDraft && autoPrintReceipt.value) {
          await triggerThermalPrint(completedSavedSale)
        }

        // إظهار نافذة المعاينة تلقائياً إذا كان الخيار مفعلاً
        if (!isSavingDraft && autoPreviewAfterSave.value) {
          previewSaleData.value = completedSavedSale
          isPreviewModalOpen.value = true
        }

        // السلوك الحاسم لوضع الـ POS: البقاء في الشاشة والتصفير الذكي للفاتورة التالية
        if (isPos.value) {
          await resetFormForNextSale()
        } else {
          returnToList()
        }
      }
    } catch {
      toast.error(saleStore.error || 'فشلت عملية الحفظ، يرجى التحقق من نواقص الكميات والأخطاء.')
    } finally {
      submittingMode.value = null
    }
  }

  const handleSaveDraft = () => handleSubmit('draft')
  const handleConfirmAndSave = () => handleSubmit('confirmed')

  const handleCancel = () => {
    if (isPos.value) {
      exitPosTerminal()
    } else {
      returnToList()
    }
  }

  const formatNumber = (value) => {
    if (value === null || value === undefined || value === '') return ''
    const num = Number(value)
    if (isNaN(num)) return ''
    const options = {
      style: 'decimal',
      maximumFractionDigits: 2,
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    }
    return new Intl.NumberFormat('en-US', options).format(num)
  }

  const unformatNumber = (text) => {
    if (!text) return 0
    const cleaned = text.replace(/[^0-9.]/g, '')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  return {
    isFormLoaded,
    isHydrating,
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
    resetFormForNextSale,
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
    rowBatchSimulations,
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
  }
}
