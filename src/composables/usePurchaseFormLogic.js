// src/composables/usePurchaseFormLogic.js
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { usePurchaseStore } from '@/stores/purchaseStore'
import { useItemStore } from '@/stores/itemStore'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useDynamicDetails } from '@/composables/useDynamicDetails'
import { useToast } from 'vue-toastification'

function getLocalTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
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

  // 1. صيغة ISO كاملة: YYYY-MM-DD أو YYYY/MM/DD
  const isoMatch = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (isoMatch) {
    return buildValidatedIsoDate(isoMatch[1], isoMatch[2], isoMatch[3])
  }

  // 2. صيغة يوم/شهر/سنة: DD/MM/YYYY أو DD-MM-YYYY
  const dmyMatch = text.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)
  if (dmyMatch) {
    return buildValidatedIsoDate(dmyMatch[3], dmyMatch[2], dmyMatch[1])
  }

  // 3. صيغة شهر/سنة بفاصل: MM/YYYY أو MM-YYYY أو MM/YY أو MM-YY
  const myMatch = text.match(/^(\d{1,2})[-/](\d{2}|\d{4})$/)
  if (myMatch) {
    const year = myMatch[2].length === 2 ? 2000 + Number(myMatch[2]) : Number(myMatch[2])
    return buildValidatedIsoDate(year, myMatch[1], null)
  }

  // 4. صيغة رقمية مضغوطة: MMYY (مثل 0828)
  const compactShortMatch = text.match(/^(\d{2})(\d{2})$/)
  if (compactShortMatch) {
    return buildValidatedIsoDate(2000 + Number(compactShortMatch[2]), compactShortMatch[1], null)
  }

  // 5. صيغة رقمية مضغوطة: MMYYYY (مثل 082028)
  const compactLongMatch = text.match(/^(\d{2})(\d{4})$/)
  if (compactLongMatch) {
    return buildValidatedIsoDate(Number(compactLongMatch[2]), compactLongMatch[1], null)
  }

  return { valid: false, isoDate: '' }
}

function applyRoundingRule(price, rule = 'none') {
  const numericPrice = parseFloat(price) || 0
  if (numericPrice <= 0) return 0

  switch (rule) {
    case 'nearest_50':
      return Math.round(numericPrice / 50) * 50
    case 'nearest_100':
      return Math.round(numericPrice / 100) * 100
    case 'nearest_500':
      return Math.round(numericPrice / 500) * 500
    case 'psychological_90': {
      const base = 100
      const ending = 90
      if (numericPrice <= ending) return ending
      const remainder = numericPrice % base
      const baseFloor = Math.floor(numericPrice / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    case 'psychological_900': {
      const base = 1000
      const ending = 900
      if (numericPrice <= ending) return ending
      const remainder = numericPrice % base
      const baseFloor = Math.floor(numericPrice / base) * base
      return remainder <= ending ? baseFloor + ending : baseFloor + base + ending
    }
    default:
      return parseFloat(numericPrice.toFixed(4))
  }
}

export function usePurchaseFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const toast = useToast()

  const purchaseStore = usePurchaseStore()
  const itemStore = useItemStore()
  const authStore = useAuthStore()
  const settingStore = useSettingStore()
  const costCenterStore = useCostCenterStore()

  const isEdit = computed(() => !!route.params.id)
  const isHydrating = ref(false)
  const isFormLoaded = ref(false)
  const submittingMode = ref(null)
  const loadingParentItems = ref(false)

  const globalProfitMargin = ref(null)
  let isRecalculating = false

  // --- إعدادات نظام التشغيلات (Batches) ---
  const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
  const expiryWarningDays = computed(() => settingStore.expiryWarningDays)

  // --- صلاحيات دورة عمل المشتريات (فصل صارم بين المسودة والاعتماد والترحيل المباشر) ---
  const canDraft = computed(() => authStore.can('purchase.draft'))
  const canConfirmDirect = computed(() => authStore.can('purchase.confirm'))
  const canConfirmDraft = computed(() => authStore.can('purchase.confirm'))
  const canUpdateConfirmed = computed(() => authStore.can('purchase.update'))
  const canViewPrint = computed(() => authStore.can('purchase.view'))

  const currentStatus = computed(() => {
    if (!isEdit.value) return 'new'
    return purchaseStore.currentPurchase?.status || 'confirmed'
  })

  const isDraftInvoice = computed(() => isEdit.value && currentStatus.value === 'draft')
  const isConfirmedInvoice = computed(() => isEdit.value && currentStatus.value === 'confirmed')

  const canEditCurrentForm = computed(() => {
    if (authStore.isReadOnly) return false

    if (!isEdit.value) {
      return canDraft.value || canConfirmDirect.value
    }

    if (isDraftInvoice.value) {
      return canDraft.value || canConfirmDraft.value || canUpdateConfirmed.value
    }

    return canUpdateConfirmed.value
  })

  const isReadOnly = computed(() => !canEditCurrentForm.value)

  const form = ref({
    invoice_type: 'purchase',
    status: 'confirmed',
    update_pricing: true,
    parent_id: null,
    store_id: '',
    cost_center_id: null,
    treasury_id: '',
    bank_id: '',
    supplier_id: '',
    currency_id: null,
    exchange_rate: 1,
    invoice_date: getLocalTodayDate(),
    payment_type: 'card',
    discount_amount: 0,
    tax_amount: 0,
    notes: '',
  })

  const items = ref([])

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
    const cleaned = String(text).replace(/[^0-9.]/g, '')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  const handleForeignUnitCostInput = (row, value) => {
    if (!value || String(value).trim() === '') {
      row.foreign_unit_cost = null
    } else {
      row.foreign_unit_cost = unformatNumber(value)
    }
  }

  const handleUnitCostInput = (row, value) => {
    row.unit_cost = unformatNumber(value)
  }

  const handleSellingPriceInput = (row, value) => {
    row.selling_price = unformatNumber(value)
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

  const mergeFallbackBatch = (availableBatches, fallbackRow) => {
    const list = Array.isArray(availableBatches) ? [...availableBatches] : []
    if (!fallbackRow?.item_batch_id) return list

    const exists = list.some((b) => Number(b.id) === Number(fallbackRow.item_batch_id))
    if (!exists) {
      list.push({
        id: Number(fallbackRow.item_batch_id),
        batch_number:
          normalizeBatchNumber(fallbackRow.batch_number) || `#${fallbackRow.item_batch_id}`,
        expiry_date: fallbackRow.expiry_date
          ? String(fallbackRow.expiry_date).substring(0, 10)
          : null,
        current_quantity: 0,
        is_active: true,
      })
    }

    return list
  }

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

  const getSelectedBatchForRow = (row) => {
    if (!row?.item_batch_id || !Array.isArray(row.available_batches)) return null
    return row.available_batches.find((b) => String(b.id) === String(row.item_batch_id)) || null
  }

  const getRowUnitFactor = (row) => {
    const matchedUnit = row?.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) : 1
    return factor > 0 ? factor : 1
  }

  const getRowBatchAvailableStock = (row) => {
    const batch = getSelectedBatchForRow(row)
    if (!batch) return null

    let availableBase = parseFloat(batch.current_quantity) || 0

    // عند تعديل مرتجع مشتريات مؤكد: نضيف الكمية التي سبق خصمها بنفس المستند لنفس التشغيلة
    if (
      isEdit.value &&
      isConfirmedInvoice.value &&
      form.value.invoice_type === 'return' &&
      row._original_batch_id &&
      Number(row._original_batch_id) === Number(batch.id)
    ) {
      availableBase += parseFloat(row._original_base_qty) || 0
    }

    const factor = getRowUnitFactor(row)
    return parseFloat((availableBase / factor).toFixed(4))
  }

  const isRowReturnQtyExceedingBatch = (row) => {
    if (form.value.invoice_type !== 'return' || !getRowUsesBatchTracking(row)) {
      return false
    }
    if (!row.item_batch_id) return false

    const available = getRowBatchAvailableStock(row)
    if (available === null) return false

    const qty = parseFloat(row.quantity) || 0
    return qty - available > 0.0001
  }

  const getRowBatchSignature = (row) => {
    if (!getRowUsesBatchTracking(row)) return null

    const itemId = Number(row.item_id)
    if (!itemId) return null

    if (form.value.invoice_type === 'return' && row.item_batch_id) {
      const selectedBatch = getSelectedBatchForRow(row)
      const batchNo = normalizeBatchNumber(selectedBatch?.batch_number ?? row.batch_number)
      const expiryRaw = selectedBatch?.expiry_date ?? row.expiry_date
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

  const isRowBatchNumberInvalid = (row) => {
    if (!getRowUsesBatchTracking(row)) return false

    if (form.value.invoice_type === 'return') {
      if (row.item_batch_id) return false
      return normalizeBatchNumber(row.batch_number) === ''
    }

    return normalizeBatchNumber(row.batch_number) === ''
  }

  const isRowExpiryInvalid = (row) => {
    if (!getRowUsesBatchTracking(row)) return false

    if (form.value.invoice_type === 'return' && row.item_batch_id) {
      return false
    }

    const text = String(row.expiry_date ?? '').trim()
    if (!text) return true

    const parsed = parseSmartExpiryInput(text)
    return !parsed.valid || !parsed.isoDate
  }

  const handleBatchSelectionChange = (row) => {
    if (!row) return
    const selectedBatch = getSelectedBatchForRow(row)

    if (selectedBatch) {
      row.batch_number = normalizeBatchNumber(selectedBatch.batch_number)
      row.expiry_date = selectedBatch.expiry_date
        ? String(selectedBatch.expiry_date).substring(0, 10)
        : ''
    } else {
      row.batch_number = ''
      row.expiry_date = ''
    }
  }

  const isRowQuantityInvalid = (row) => {
    if (!row || !row.item_id) return false
    const qty = parseFloat(row.quantity)
    return isNaN(qty) || qty <= 0
  }

  const isRowMarginInvalid = (row) => {
    if (!row || !row.item_id) return false
    if (form.value.invoice_type !== 'purchase') return false

    const cost = parseFloat(row.unit_cost) || 0
    if (cost <= 0) return false

    if (
      row.min_margin_percentage === null ||
      row.min_margin_percentage === '' ||
      row.min_margin_percentage === undefined
    ) {
      return false
    }

    const minMargin = parseFloat(Number(row.min_margin_percentage).toFixed(2))
    const profitMargin = parseFloat((Number(row.profit_margin) || 0).toFixed(2))

    return !isNaN(minMargin) && minMargin > 0 && profitMargin < minMargin
  }

  const detailSchema = [
    {
      key: 'item_id_display',
      label: 'رقم الصنف',
      widthClass: 'w-[7%]',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => (item.id ? `PRD-${item.id}` : ''),
    },
    {
      key: 'item_name',
      label: 'اسم الصنف التجاري المعتمد',
      widthClass: 'w-[18%]',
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
      key: 'rounding_rule',
      defaultValue: 'none',
      extractFromItem: (item) => item.rounding_rule || 'none',
    },
    {
      key: 'available_units',
      defaultValue: [],
      extractFromItem: (item) => item.units || [],
    },
    {
      key: 'item_unit_id',
      label: 'وحدة التعبئة',
      slot: 'cell-item_unit_id',
      widthClass: 'w-[7%]',
      type: 'text',
      extractFromItem: (item) => item.units?.[0]?.id || '',
    },
    {
      key: 'base_stock',
      extractFromItem: (item) => parseFloat(item.current_stock) || 0,
    },
    {
      key: 'available_stock',
      label: 'المخزون الحالي',
      type: 'calculated',
      readonly: true,
      widthClass: 'w-[6%]',
      formula: (row) => {
        if (row.base_stock === null || row.base_stock === undefined) return 0
        const matchedUnit = row.available_units?.find(
          (u) => String(u.id) === String(row.item_unit_id),
        )
        const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) || 1 : 1
        return parseFloat((row.base_stock / factor).toFixed(2))
      },
    },
    {
      key: 'quantity',
      label: 'الكمية',
      type: 'number',
      defaultValue: 1,
      widthClass: 'w-[6%]',
      slot: 'cell-quantity',
    },
    {
      key: 'foreign_unit_cost',
      label: 'التكلفة بالعملة الأجنبية',
      type: 'number',
      defaultValue: null,
      widthClass: 'w-[8%]',
      slot: 'cell-foreign_unit_cost',
      extractFromItem: (item) => {
        const foreignCost = item.units?.[0]?.foreign_cost
        return foreignCost !== null && foreignCost !== undefined ? parseFloat(foreignCost) : null
      },
    },
    {
      key: 'unit_cost',
      label: 'تكلفة الوحدة (محلي)',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-[10%]',
      slot: 'cell-unit_cost',
      extractFromItem: (item) => {
        const cost = item.units?.[0]?.cost || 0
        return parseFloat(cost) || 0
      },
    },
    {
      key: 'profit_margin',
      label: 'نسبة الربح %',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-[6%]',
      extractFromItem: (item) => {
        if (
          globalProfitMargin.value !== null &&
          globalProfitMargin.value !== '' &&
          parseFloat(globalProfitMargin.value) >= 0
        ) {
          return parseFloat(globalProfitMargin.value)
        }

        const unitCost = parseFloat(item.units?.[0]?.cost) || 0
        const unitPrice = parseFloat(item.units?.[0]?.price) || 0
        if (unitCost > 0 && unitPrice > 0) {
          return parseFloat((((unitPrice - unitCost) / unitCost) * 100).toFixed(2))
        }

        return parseFloat(item.profit_margin) || 0
      },
    },
    {
      key: 'min_margin_percentage',
      label: 'أقل ربح %',
      type: 'number',
      defaultValue: null,
      widthClass: 'w-[6%]',
      extractFromItem: (item) =>
        item.min_margin_percentage !== null && item.min_margin_percentage !== undefined
          ? parseFloat(item.min_margin_percentage)
          : null,
    },
    {
      key: 'selling_price',
      label: 'سعر البيع',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-[10%]',
      slot: 'cell-selling_price',
      extractFromItem: (item) => {
        const unitCost = parseFloat(item.units?.[0]?.cost) || 0
        const unitPrice = parseFloat(item.units?.[0]?.price) || 0
        const roundingRule = item.rounding_rule || 'none'

        const hasGlobalMargin =
          globalProfitMargin.value !== null &&
          globalProfitMargin.value !== '' &&
          parseFloat(globalProfitMargin.value) >= 0

        // الأولوية 1: إذا أدخل المستخدم نسبة ربح عامة، تُطبّق صراحةً
        if (hasGlobalMargin && unitCost > 0) {
          const margin = parseFloat(globalProfitMargin.value)
          return applyRoundingRule(unitCost * (1 + margin / 100), roundingRule)
        }

        // الأولوية 2: الحفاظ التام على سعر البيع المحفوظ في الدليل دون إعادة ضربه في الكسور المقربة
        if (unitPrice > 0) {
          return unitPrice
        }

        // الأولوية 3: الحساب من نسبة الربح فقط في حال عدم وجود سعر بيع محفوظ
        const margin = parseFloat(item.profit_margin) || 0
        if (unitCost > 0 && margin > 0) {
          return applyRoundingRule(unitCost * (1 + margin / 100), roundingRule)
        }

        return 0
      },
    },
    {
      key: 'expiry_date',
      label: 'تاريخ الصلاحية',
      type: 'date',
      defaultValue: '',
      widthClass: 'w-[8%]',
      extractFromItem: (item) => {
        // عند تفعيل نظام التشغيلات، نترك الصلاحية فارغة لمنع وراثة تاريخ تشغيلة قديمة بالخطأ
        if (resolveItemUsesBatchTracking(item)) {
          return ''
        }
        return item.expiry_date ? String(item.expiry_date).substring(0, 10) : ''
      },
    },
    {
      key: 'grand_total',
      label: 'الاجمالى',
      type: 'calculated',
      readonly: true,
      summary: true,
      widthClass: 'w-[11%]',
      slot: 'cell-grand_total',
      formula: (row) => {
        const q = parseFloat(row.quantity) || 0
        const c = parseFloat(row.unit_cost) || 0
        return parseFloat((q * c).toFixed(4))
      },
    },
  ]

  const visibleTableSchema = computed(() => detailSchema.filter((col) => col.label))

  const { createEmptyRow, handleItemSelected, removeRow } = useDynamicDetails(items, detailSchema, {
    uniqueKeys: ['item_id', 'item_unit_id'],
    mergeQtyKey: 'quantity',
  })

  const applyGlobalProfitMargin = () => {
    if (isReadOnly.value) return

    const margin = parseFloat(globalProfitMargin.value)
    if (isNaN(margin) || margin < 0) {
      toast.warning('يرجى إدخال نسبة ربح صالحة.')
      return
    }

    const filledRows = items.value.filter((row) => row.item_id)
    if (filledRows.length === 0) {
      toast.info('لا توجد أصناف حالياً في الجدول لتطبيق النسبة عليها.')
      return
    }

    let conflictedCount = 0
    isRecalculating = true

    filledRows.forEach((row) => {
      row.profit_margin = margin
      const cost = parseFloat(row.unit_cost) || 0
      if (cost > 0) {
        row.selling_price = applyRoundingRule(
          cost * (1 + margin / 100),
          row.rounding_rule || 'none',
        )
      }
      if (isRowMarginInvalid(row)) {
        conflictedCount++
      }
    })

    setTimeout(() => {
      isRecalculating = false
    }, 50)

    if (conflictedCount > 0) {
      toast.warning(
        `تم تطبيق نسبة ربح ${margin}%، مع ملاحظة أن (${conflictedCount}) صنفاً أقل من الحد الأدنى لهامش الربح المحدد.`,
      )
    } else {
      toast.success(`تم تطبيق نسبة ربح ${margin}% على جميع الأصناف بنجاح.`)
    }
  }

  // مزامنة حسابات الدفع وفق طريقة الدفع
  watch(
    () => form.value.payment_type,
    (newType) => {
      if (isHydrating.value) return

      if (newType === 'cash') {
        form.value.bank_id = ''
        form.value.treasury_id = authStore.isTreasuryLocked
          ? authStore.userTreasuryId
          : isEdit.value && purchaseStore.currentPurchase?.treasury_id
            ? purchaseStore.currentPurchase.treasury_id
            : authStore.user?.treasury_id || ''
      } else if (newType === 'card') {
        form.value.treasury_id = ''
        form.value.bank_id = authStore.isBankLocked
          ? authStore.userBankId
          : isEdit.value && purchaseStore.currentPurchase?.bank_id
            ? purchaseStore.currentPurchase.bank_id
            : authStore.user?.bank_id || ''
      } else if (newType === 'credit') {
        form.value.treasury_id = ''
        form.value.bank_id = ''
      }
    },
  )

  // تنظيف ارتباط معرف التشغيلة عند التبديل بين فاتورة الشراء ومرتجع المشتريات
  watch(
    () => form.value.invoice_type,
    (newType) => {
      if (isHydrating.value || !isBatchesEnabled.value) return

      items.value.forEach((row) => {
        if (!row.item_id || !getRowUsesBatchTracking(row)) return

        if (newType === 'purchase') {
          row.item_batch_id = null
        } else if (newType === 'return' && !row.item_batch_id) {
          // محاولة مطابقة التشغيلة المدخلة يدوياً مع تشغيلات المستودع عند التبديل للمرتجع
          const normalized = normalizeBatchNumber(row.batch_number)
          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
          const matchedBatch = (row.available_batches || []).find(
            (b) =>
              normalizeBatchNumber(b.batch_number) === normalized &&
              parsedExpiry.valid &&
              parsedExpiry.isoDate &&
              String(b.expiry_date || '').substring(0, 10) === parsedExpiry.isoDate,
          )
          if (matchedBatch) {
            row.item_batch_id = matchedBatch.id
          }
        }
      })
    },
  )

  // مزامنة سعر الصرف مع التكلفة المحلية وسعر البيع
  watch(
    () => form.value.exchange_rate,
    (newRate) => {
      if (isHydrating.value) return

      const rate = parseFloat(newRate) || 1
      if (rate > 0 && form.value.currency_id) {
        isRecalculating = true
        items.value.forEach((row) => {
          if (
            row.foreign_unit_cost !== null &&
            row.foreign_unit_cost !== '' &&
            parseFloat(row.foreign_unit_cost) > 0
          ) {
            row.unit_cost = parseFloat((parseFloat(row.foreign_unit_cost) * rate).toFixed(4))
            const margin = parseFloat(row.profit_margin) || 0
            if (margin > 0) {
              row.selling_price = applyRoundingRule(
                row.unit_cost * (1 + margin / 100),
                row.rounding_rule || 'none',
              )
            }
          }
        })
        setTimeout(() => {
          isRecalculating = false
        }, 50)
      }
    },
  )

  // الحسابات التبادلية الرياضية اللحظية للأسطر (معزولة عن اختيار صنف جديد أو تبديل الوحدة)
  watch(
    () =>
      items.value.map((row) => ({
        item_id: row.item_id,
        item_unit_id: row.item_unit_id,
        foreign_cost: row.foreign_unit_cost,
        cost: row.unit_cost,
        margin: row.profit_margin,
        price: row.selling_price,
      })),
    (newVals, oldVals) => {
      if (isHydrating.value || isRecalculating) return

      newVals.forEach((val, index) => {
        const old = oldVals?.[index]
        const row = items.value[index]
        if (!row || !old) return

        // عدم إعادة الحساب تلقائياً عند تسكين صنف جديد أو تبديل الوحدة لحماية سعر البيع المحفوظ
        if (val.item_id !== old.item_id || val.item_unit_id !== old.item_unit_id) {
          return
        }

        const foreignChanged = val.foreign_cost !== old.foreign_cost
        const costChanged = val.cost !== old.cost
        const marginChanged = val.margin !== old.margin
        const priceChanged = val.price !== old.price

        const exchangeRate = parseFloat(form.value.exchange_rate) || 1
        const hasForeignCurrency = !!form.value.currency_id && exchangeRate > 0
        const roundingRule = row.rounding_rule || 'none'

        if (foreignChanged) {
          isRecalculating = true
          if (
            row.foreign_unit_cost !== null &&
            row.foreign_unit_cost !== '' &&
            parseFloat(row.foreign_unit_cost) > 0
          ) {
            row.unit_cost = parseFloat(
              (parseFloat(row.foreign_unit_cost) * exchangeRate).toFixed(4),
            )
          }
          const cost = parseFloat(row.unit_cost) || 0
          const margin = parseFloat(row.profit_margin) || 0
          if (cost > 0 && margin > 0) {
            row.selling_price = applyRoundingRule(cost * (1 + margin / 100), roundingRule)
          }
          setTimeout(() => {
            isRecalculating = false
          }, 50)
          return
        }

        if (costChanged) {
          isRecalculating = true
          if (hasForeignCurrency) {
            const localCost = parseFloat(row.unit_cost) || 0
            row.foreign_unit_cost =
              localCost > 0 ? parseFloat((localCost / exchangeRate).toFixed(4)) : null
          }
          const cost = parseFloat(row.unit_cost) || 0
          const margin = parseFloat(row.profit_margin) || 0
          if (cost > 0 && margin > 0) {
            row.selling_price = applyRoundingRule(cost * (1 + margin / 100), roundingRule)
          }
          setTimeout(() => {
            isRecalculating = false
          }, 50)
          return
        }

        const cost = parseFloat(row.unit_cost) || 0
        const margin = parseFloat(row.profit_margin) || 0
        const price = parseFloat(row.selling_price) || 0

        if (priceChanged && !marginChanged) {
          if (cost > 0) {
            isRecalculating = true
            const calculatedMargin = ((price - cost) / cost) * 100
            row.profit_margin = parseFloat(calculatedMargin.toFixed(2))
            setTimeout(() => {
              isRecalculating = false
            }, 50)
          }
        } else if (marginChanged && !priceChanged) {
          if (cost > 0) {
            isRecalculating = true
            row.selling_price = applyRoundingRule(cost * (1 + margin / 100), roundingRule)
            setTimeout(() => {
              isRecalculating = false
            }, 50)
          }
        }
      })
    },
    { deep: true },
  )

  // مراقبة المستودع لتحديث قائمة الأصناف والأرصدة والتشغيلات المتاحة
  watch(
    () => form.value.store_id,
    async (newStoreId) => {
      if (isHydrating.value) return
      if (!newStoreId) {
        itemStore.items = []
        return
      }

      await itemStore.fetchItems(1, { is_active: 1, store_id: newStoreId, all: true })

      const itemsById = new Map(itemStore.items.map((i) => [Number(i.id), i]))

      items.value.forEach((row) => {
        if (!row.item_id) return
        const matchedItem = itemsById.get(Number(row.item_id))
        if (!matchedItem) return

        row.uses_batch_tracking = resolveItemUsesBatchTracking(matchedItem)
        row.available_batches = Array.isArray(matchedItem.batches) ? matchedItem.batches : []

        // منع بقاء تشغيلة تابعة لمستودع سابق عند تغيير المستودع في وضع المرتجع
        if (form.value.invoice_type === 'return' && row.item_batch_id) {
          const stillExists = row.available_batches.some(
            (b) => Number(b.id) === Number(row.item_batch_id),
          )
          if (!stillExists) {
            row.item_batch_id = null
            row.batch_number = ''
            row.expiry_date = ''
          }
        }
      })

      const activeItemIds = items.value.map((row) => row.item_id).filter((id) => id)

      if (activeItemIds.length > 0) {
        try {
          const stockMap = await itemStore.refreshItemsStock({
            store_id: parseInt(newStoreId, 10),
            item_ids: activeItemIds,
          })

          items.value.forEach((row) => {
            if (row.item_id && stockMap[row.item_id] !== undefined) {
              row.base_stock = parseFloat(stockMap[row.item_id]) || 0
            } else if (row.item_id) {
              row.base_stock = 0
            }
          })
        } catch (err) {
          console.error('فشل في مزامنة أرصدة الأسطر مع المستودع الجديد:', err)
        }
      }
    },
  )

  const handleGlobalItemSelect = (selectedItem) => {
    if (!selectedItem || isReadOnly.value) return

    let targetRow = null

    // الأصناف الخاضعة للتشغيلات لا تُدمج تلقائياً لإتاحة إدخال أكثر من تشغيلة لنفس الصنف
    if (resolveItemUsesBatchTracking(selectedItem)) {
      const candidate = createEmptyRow(selectedItem)
      const lastRow = items.value[items.value.length - 1]
      if (lastRow && !lastRow.item_id) {
        items.value[items.value.length - 1] = candidate
        targetRow = items.value[items.value.length - 1]
      } else {
        items.value.push(candidate)
        targetRow = items.value[items.value.length - 1]
      }
    } else {
      handleItemSelected(selectedItem)
      targetRow = items.value.find((r) => r.item_id === selectedItem.id)
    }

    if (
      targetRow &&
      globalProfitMargin.value !== null &&
      globalProfitMargin.value !== '' &&
      parseFloat(globalProfitMargin.value) >= 0
    ) {
      const margin = parseFloat(globalProfitMargin.value)
      targetRow.profit_margin = margin
      const cost = parseFloat(targetRow.unit_cost) || 0
      if (cost > 0) {
        targetRow.selling_price = applyRoundingRule(
          cost * (1 + margin / 100),
          targetRow.rounding_rule || 'none',
        )
      }
    }
  }

  const triggerAddNewEmptyLine = () => {
    if (isReadOnly.value) return
    const newRow = createEmptyRow()
    if (
      globalProfitMargin.value !== null &&
      globalProfitMargin.value !== '' &&
      parseFloat(globalProfitMargin.value) >= 0
    ) {
      newRow.profit_margin = parseFloat(globalProfitMargin.value)
    }
    items.value.push(newRow)
  }

  /**
   * نسخ بيانات سطر صنف خاضع للتشغيلات في سطر جديد أسفله مباشرة لإدخال تشغيلة ثانية بسرعة
   */
  const duplicateRowForNewBatch = (index) => {
    if (isReadOnly.value) return -1
    const source = items.value[index]
    if (!source || !source.item_id || !getRowUsesBatchTracking(source)) return -1

    const cost = parseFloat(source.unit_cost) || 0
    const clonedRow = {
      ...createEmptyRow(),
      item_id_display: source.item_id_display,
      item_name: source.item_name,
      item_id: source.item_id,
      uses_batch_tracking: true,
      available_batches: Array.isArray(source.available_batches) ? source.available_batches : [],
      item_batch_id: null,
      batch_number: '',
      expiry_date: '',
      rounding_rule: source.rounding_rule || 'none',
      available_units: Array.isArray(source.available_units) ? source.available_units : [],
      item_unit_id: source.item_unit_id,
      base_stock: source.base_stock,
      quantity: 1,
      foreign_unit_cost: source.foreign_unit_cost,
      unit_cost: cost,
      profit_margin: source.profit_margin,
      min_margin_percentage: source.min_margin_percentage,
      selling_price: source.selling_price,
      grand_total: parseFloat((1 * cost).toFixed(4)),
      _flashing: false,
      _popping: false,
    }

    const insertIndex = index + 1
    items.value.splice(insertIndex, 0, clonedRow)
    return insertIndex
  }

  /**
   * جلب أصناف وتشغيلات الفاتورة الأصلية المؤكدة وتعبئتها مباشرة في جدول مرتجع المشتريات
   */
  const loadItemsFromParentPurchase = async () => {
    if (isReadOnly.value || form.value.invoice_type !== 'return' || !form.value.parent_id) {
      return
    }

    loadingParentItems.value = true
    try {
      const parentPurchase = await purchaseStore.fetchPurchaseById(form.value.parent_id)
      if (
        !parentPurchase ||
        !Array.isArray(parentPurchase.items) ||
        parentPurchase.items.length === 0
      ) {
        toast.warning('لا توجد أصناف متاحة في الفاتورة الأصلية المحددة.')
        return
      }

      isHydrating.value = true

      // توحيد المستودع والعملة مع الفاتورة الأصلية لضمان تطابق التشغيلات
      if (
        authStore.isStoreLocked &&
        parentPurchase.store_id &&
        Number(parentPurchase.store_id) !== Number(authStore.userStoreId)
      ) {
        toast.warning('لا يمكن جلب أصناف فاتورة تابعة لمخزن آخر غير المخزن المثبت لك.')
        return
      }
      if (
        parentPurchase.store_id &&
        String(form.value.store_id) !== String(parentPurchase.store_id)
      ) {
        form.value.store_id = authStore.isStoreLocked
          ? authStore.userStoreId
          : parentPurchase.store_id
      }
      if (parentPurchase.currency_id) {
        form.value.currency_id = parentPurchase.currency_id
        form.value.exchange_rate = parentPurchase.exchange_rate
          ? parseFloat(parentPurchase.exchange_rate)
          : 1
      }

      const targetStoreId = form.value.store_id || parentPurchase.store_id
      if (targetStoreId) {
        await itemStore.fetchItems(1, { is_active: 1, store_id: targetStoreId, all: true })
      }

      const itemsById = new Map(itemStore.items.map((i) => [Number(i.id), i]))

      items.value = parentPurchase.items.map((it) => {
        const matchedItem = itemsById.get(Number(it.item_id))
        const usesBatch = matchedItem
          ? resolveItemUsesBatchTracking(matchedItem)
          : Boolean(isBatchesEnabled.value && it.uses_batch_tracking)

        const rawBatches = Array.isArray(matchedItem?.batches) ? matchedItem.batches : []
        const availableBatches = usesBatch ? mergeFallbackBatch(rawBatches, it) : []

        let resolvedBatchId = it.item_batch_id ? Number(it.item_batch_id) : null
        if (usesBatch && !resolvedBatchId && it.batch_number && it.expiry_date) {
          const normBatch = normalizeBatchNumber(it.batch_number)
          const expStr = String(it.expiry_date).substring(0, 10)
          const matchedBatch = availableBatches.find(
            (b) =>
              normalizeBatchNumber(b.batch_number) === normBatch &&
              String(b.expiry_date || '').substring(0, 10) === expStr,
          )
          if (matchedBatch) {
            resolvedBatchId = Number(matchedBatch.id)
          }
        }

        const cost = parseFloat(it.unit_cost) || 0
        const qty = parseFloat(it.quantity) || 1
        const availableUnits =
          Array.isArray(it.available_units) && it.available_units.length > 0
            ? it.available_units
            : matchedItem?.units || []
        const price =
          it.selling_price !== null && it.selling_price !== undefined
            ? parseFloat(it.selling_price)
            : parseFloat(
                availableUnits.find((u) => String(u.id) === String(it.item_unit_id))?.price,
              ) || 0

        const margin =
          it.profit_margin !== null && it.profit_margin !== undefined
            ? parseFloat(it.profit_margin)
            : cost > 0 && price > 0
              ? parseFloat((((price - cost) / cost) * 100).toFixed(2))
              : 0

        return {
          item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
          item_name: it.item_name || matchedItem?.name || '',
          item_id: it.item_id,
          item_unit_id: it.item_unit_id,
          uses_batch_tracking: usesBatch,
          available_batches: availableBatches,
          item_batch_id: usesBatch ? resolvedBatchId : null,
          batch_number: usesBatch ? normalizeBatchNumber(it.batch_number) : '',
          rounding_rule: matchedItem?.rounding_rule || it.rounding_rule || 'none',
          quantity: qty,
          unit_cost: cost,
          foreign_unit_cost:
            it.foreign_unit_cost !== null && it.foreign_unit_cost !== undefined
              ? parseFloat(it.foreign_unit_cost)
              : null,
          profit_margin: margin,
          min_margin_percentage:
            it.min_margin_percentage !== null && it.min_margin_percentage !== undefined
              ? parseFloat(it.min_margin_percentage)
              : null,
          selling_price: price,
          expiry_date: it.expiry_date ? String(it.expiry_date).substring(0, 10) : '',
          grand_total: parseFloat((qty * cost).toFixed(4)),
          available_units: availableUnits,
          base_stock: parseFloat(matchedItem?.current_stock ?? it.current_stock ?? 0),
          available_stock: 0,
          _flashing: false,
          _popping: false,
        }
      })

      toast.success(
        `تم جلب (${items.value.length}) صنفاً من الفاتورة ${parentPurchase.invoice_number || ''} بنجاح؛ يمكنك تعديل الكميات المرتجعة الآن.`,
      )
    } catch (err) {
      console.error('فشل جلب أصناف الفاتورة الأصلية:', err)
      toast.error('فشل في جلب أصناف الفاتورة الأصلية.')
    } finally {
      isHydrating.value = false
      loadingParentItems.value = false
    }
  }

  const syncUnitCostPrice = (row) => {
    const matchedUnit = row.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    if (!matchedUnit) return

    const roundingRule = row.rounding_rule || 'none'
    const unitCost = parseFloat(matchedUnit.cost) || 0
    const savedUnitPrice = parseFloat(matchedUnit.price) || 0

    row.unit_cost = unitCost
    row.foreign_unit_cost =
      matchedUnit.foreign_cost !== null && matchedUnit.foreign_cost !== undefined
        ? parseFloat(matchedUnit.foreign_cost)
        : null

    const exchangeRate = parseFloat(form.value.exchange_rate) || 1
    if (form.value.currency_id && exchangeRate > 0) {
      if (row.foreign_unit_cost && (!row.unit_cost || row.unit_cost === 0)) {
        row.unit_cost = parseFloat((row.foreign_unit_cost * exchangeRate).toFixed(4))
      }
    }

    const hasGlobalMargin =
      globalProfitMargin.value !== null &&
      globalProfitMargin.value !== '' &&
      parseFloat(globalProfitMargin.value) >= 0

    if (hasGlobalMargin) {
      row.profit_margin = parseFloat(globalProfitMargin.value)
      if (row.unit_cost > 0) {
        row.selling_price = applyRoundingRule(
          row.unit_cost * (1 + parseFloat(row.profit_margin) / 100),
          roundingRule,
        )
      } else {
        row.selling_price = savedUnitPrice
      }
    } else if (savedUnitPrice > 0) {
      // الحفاظ على سعر البيع المحفوظ للوحدة المختارة دون تشويهه بإعادة الضرب
      row.selling_price = savedUnitPrice
      if (row.unit_cost > 0) {
        row.profit_margin = parseFloat(
          (((savedUnitPrice - row.unit_cost) / row.unit_cost) * 100).toFixed(2),
        )
      }
    } else if (row.unit_cost > 0 && parseFloat(row.profit_margin) > 0) {
      row.selling_price = applyRoundingRule(
        row.unit_cost * (1 + parseFloat(row.profit_margin) / 100),
        roundingRule,
      )
    } else {
      row.selling_price = 0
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

  const getValidationError = (path) => {
    return purchaseStore.validationErrors?.[path]?.[0] || null
  }

  onMounted(async () => {
    purchaseStore.error = null
    purchaseStore.validationErrors = null

    // ضمان تحميل إعدادات التشغيل العامة ومراكز التكلفة قبل تهيئة الفاتورة والسطور
    await Promise.all([
      settingStore.fetchRuntimeSettings(),
      costCenterStore.fetchLeafCostCenters().catch(() => []),
    ])
    if (!isEdit.value && authStore.isBranchLocked) {
      form.value.cost_center_id = authStore.userCostCenterId
    }

    if (isEdit.value) {
      isHydrating.value = true
      await purchaseStore.fetchPurchase(route.params.id)
      if (purchaseStore.currentPurchase) {
        const cur = purchaseStore.currentPurchase
        const isCurDraft = cur.status === 'draft'

        items.value = cur.items.map((it) => {
          const cost = parseFloat(it.unit_cost) || 0
          const availableUnits = it.available_units || []
          const matchedUnit = availableUnits.find((u) => String(u.id) === String(it.item_unit_id))
          const unitFactor =
            matchedUnit && parseFloat(matchedUnit.conversion_factor) > 0
              ? parseFloat(matchedUnit.conversion_factor)
              : 1

          const price =
            it.selling_price !== null && it.selling_price !== undefined
              ? parseFloat(it.selling_price)
              : parseFloat(matchedUnit?.price) || 0

          const margin =
            it.profit_margin !== null && it.profit_margin !== undefined
              ? parseFloat(it.profit_margin)
              : cost > 0 && price > 0
                ? parseFloat((((price - cost) / cost) * 100).toFixed(2))
                : 0

          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            uses_batch_tracking: Boolean(
              isBatchesEnabled.value &&
                (it.uses_batch_tracking ?? Boolean(it.item_batch_id || it.batch_number)),
            ),
            available_batches: [],
            item_batch_id: it.item_batch_id ? Number(it.item_batch_id) : null,
            batch_number: normalizeBatchNumber(it.batch_number),
            _original_batch_id: it.item_batch_id ? Number(it.item_batch_id) : null,
            _original_base_qty: parseFloat(
              ((parseFloat(it.quantity) || 0) * unitFactor).toFixed(4),
            ),
            rounding_rule: it.rounding_rule || 'none',
            quantity: it.quantity,
            unit_cost: cost,
            foreign_unit_cost:
              it.foreign_unit_cost !== null && it.foreign_unit_cost !== undefined
                ? parseFloat(it.foreign_unit_cost)
                : null,
            profit_margin: margin,
            min_margin_percentage:
              it.min_margin_percentage !== null && it.min_margin_percentage !== undefined
                ? parseFloat(it.min_margin_percentage)
                : null,
            selling_price: price,
            expiry_date: it.expiry_date ? String(it.expiry_date).substring(0, 10) : '',
            grand_total: it.grand_total,
            available_units: availableUnits,
            base_stock: parseFloat(it.current_stock) || 0,
            available_stock: 0,
            _flashing: false,
            _popping: false,
          }
        })

        form.value = {
          invoice_type: cur.invoice_type,
          status: cur.status || 'confirmed',
          // عند تعديل فاتورة مؤكدة سابقة: نوقف تحديث الأسعار افتراضياً لحماية أسعار الدليل الحالية
          update_pricing: isCurDraft ? Boolean(cur.update_pricing ?? true) : false,
          parent_id: cur.parent_id,
          store_id: authStore.isStoreLocked ? authStore.userStoreId : cur.store_id || '',
          cost_center_id: authStore.isBranchLocked
            ? authStore.userCostCenterId
            : cur.cost_center_id
              ? Number(cur.cost_center_id)
              : null,
          treasury_id:
            cur.payment_type === 'cash' && authStore.isTreasuryLocked
              ? authStore.userTreasuryId
              : cur.treasury_id || '',
          bank_id:
            cur.payment_type === 'card' && authStore.isBankLocked
              ? authStore.userBankId
              : cur.bank_id || '',
          supplier_id: cur.supplier_id,
          currency_id: cur.currency_id || null,
          exchange_rate: cur.exchange_rate ? parseFloat(cur.exchange_rate) : 1,
          invoice_date: cur.invoice_date
            ? String(cur.invoice_date).substring(0, 10)
            : getLocalTodayDate(),
          payment_type: cur.payment_type,
          discount_amount: cur.discount_amount || 0,
          tax_amount: cur.tax_amount || 0,
          notes: cur.notes || '',
        }

        if (cur.store_id) {
          await itemStore.fetchItems(1, { is_active: 1, store_id: cur.store_id, all: true })
          const itemsById = new Map(itemStore.items.map((i) => [Number(i.id), i]))

          // حقن سياسة التقريب وحالة التشغيلات والتشغيلات المتاحة لكل صنف من الدليل
          items.value.forEach((row) => {
            const matchedItem = itemsById.get(Number(row.item_id))
            if (!matchedItem) return

            if (matchedItem.rounding_rule) {
              row.rounding_rule = matchedItem.rounding_rule
            }

            row.uses_batch_tracking = resolveItemUsesBatchTracking(matchedItem)
            if (row.uses_batch_tracking) {
              row.available_batches = mergeFallbackBatch(matchedItem.batches || [], row)
            }
          })
        }
      }
      isHydrating.value = false
    } else {
      form.value.status = canConfirmDirect.value ? 'confirmed' : 'draft'
      form.value.update_pricing = true
      form.value.invoice_date = getLocalTodayDate()
      form.value.payment_type =
        authStore.isTreasuryLocked && !authStore.isBankLocked ? 'cash' : 'card'

      if (authStore.user) {
        form.value.store_id = authStore.user.store_id || ''
        form.value.treasury_id =
          form.value.payment_type === 'cash' ? authStore.user.treasury_id || '' : ''
        form.value.bank_id =
          form.value.payment_type === 'card' ? authStore.user.bank_id || '' : ''
      }
    }

    isFormLoaded.value = true
  })

  const validateRowsBeforeSubmit = () => {
    const filledIndices = []
    items.value.forEach((row, index) => {
      if (row.item_id) filledIndices.push(index)
    })

    if (filledIndices.length === 0) {
      toast.error('يرجى إضافة صنف واحد على الأقل قبل حفظ الفاتورة.')
      return false
    }

    for (let i = 0; i < filledIndices.length; i++) {
      const idx = filledIndices[i]
      const row = items.value[idx]
      const label = row.item_name || `السطر رقم ${idx + 1}`

      if (!row.item_unit_id) {
        toast.error(`الصنف "${label}": يرجى اختيار وحدة التعبئة.`)
        return false
      }

      if (isRowQuantityInvalid(row)) {
        toast.error(`الصنف "${label}": لا يمكن الشراء بكمية صفر؛ يجب أن تكون الكمية أكبر من الصفر.`)
        return false
      }

      if (isRowMarginInvalid(row)) {
        const unitCost = parseFloat(row.unit_cost) || 0
        const minMargin = parseFloat(Number(row.min_margin_percentage).toFixed(2))
        const minAllowedPrice = parseFloat((unitCost * (1 + minMargin / 100)).toFixed(2))
        const sellingPrice =
          row.selling_price !== null && row.selling_price !== '' && row.selling_price !== undefined
            ? parseFloat(Number(row.selling_price).toFixed(2))
            : parseFloat((unitCost * (1 + (parseFloat(row.profit_margin) || 0) / 100)).toFixed(2))

        toast.error(
          `الصنف "${label}": سعر البيع (${formatNumber(sellingPrice)}) بنسبة ربح (${row.profit_margin}%) أقل من الحد الأدنى المسموح به: ${formatNumber(minAllowedPrice)} (${row.min_margin_percentage}%).`,
        )
        return false
      }

      // التحقق المسبق من بيانات التشغيلات وتواريخ الصلاحية عند تفعيل نظام الباتش
      if (getRowUsesBatchTracking(row)) {
        row.batch_number = normalizeBatchNumber(row.batch_number)

        if (form.value.invoice_type === 'purchase') {
          if (!row.batch_number) {
            toast.error(`الصنف "${label}": رقم التشغيلة (Batch Number) إلزامي.`)
            return false
          }

          const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
          if (!parsedExpiry.valid || !parsedExpiry.isoDate) {
            toast.error(`الصنف "${label}": يرجى إدخال تاريخ صلاحية صحيح (مثل 08/28 أو 2028-08-31).`)
            return false
          }
          row.expiry_date = parsedExpiry.isoDate
        } else {
          if (!row.item_batch_id) {
            const parsedExpiry = parseSmartExpiryInput(row.expiry_date)
            if (!row.batch_number || !parsedExpiry.valid || !parsedExpiry.isoDate) {
              toast.error(`الصنف "${label}": يرجى اختيار التشغيلة المطلوب إرجاعها من القائمة.`)
              return false
            }
            row.expiry_date = parsedExpiry.isoDate
          }

          if (isRowReturnQtyExceedingBatch(row)) {
            const available = getRowBatchAvailableStock(row)
            toast.error(
              `الصنف "${label}": الكمية المرتجعة (${row.quantity}) تتجاوز الرصيد المتاح في التشغيلة (${available}).`,
            )
            return false
          }
        }

        if (isRowBatchDuplicate(idx)) {
          toast.error(
            `الصنف "${label}": تم تكرار نفس التشغيلة وتاريخ الصلاحية في أكثر من سطر؛ يرجى دمج الكمية في سطر واحد.`,
          )
          return false
        }
      }
    }

    return true
  }

  const handleSubmit = async (forcedStatus = null) => {
    if (isReadOnly.value) {
      toast.error('ليس لديك صلاحية لتعديل أو حفظ هذا المستند.')
      return
    }

    if (!validateRowsBeforeSubmit()) {
      return
    }

    if (
      !authStore.isBranchLocked &&
      costCenterStore.hasActiveLeafCenters &&
      !form.value.cost_center_id &&
      form.value.invoice_type === 'purchase'
    ) {
      toast.warning('يرجى اختيار مركز التكلفة أولاً قبل حفظ الفاتورة.')
      return
    }

    let targetStatus = forcedStatus
    if (!targetStatus) {
      if (isEdit.value) {
        targetStatus = isDraftInvoice.value ? 'draft' : 'confirmed'
      } else {
        targetStatus = canConfirmDirect.value ? 'confirmed' : 'draft'
      }
    }

    if (isConfirmedInvoice.value) {
      targetStatus = 'confirmed'
    }

    const dynamicItemsPayload = items.value
      .filter((row) => row.item_id && row.item_unit_id)
      .map((row) => {
        const usesBatch = getRowUsesBatchTracking(row)
        const parsedExpiry = usesBatch
          ? parseSmartExpiryInput(row.expiry_date)
          : { valid: true, isoDate: row.expiry_date || '' }

        return {
          item_id: row.item_id,
          item_unit_id: row.item_unit_id,
          item_batch_id:
            usesBatch && form.value.invoice_type === 'return' && row.item_batch_id
              ? Number(row.item_batch_id)
              : null,
          batch_number: usesBatch ? normalizeBatchNumber(row.batch_number) || null : null,
          quantity: parseFloat(row.quantity) || 0,
          unit_cost: parseFloat(row.unit_cost) || 0,
          foreign_unit_cost:
            row.foreign_unit_cost !== null && row.foreign_unit_cost !== ''
              ? parseFloat(row.foreign_unit_cost)
              : null,
          profit_margin: parseFloat(row.profit_margin) || 0,
          min_margin_percentage:
            row.min_margin_percentage !== null &&
            row.min_margin_percentage !== '' &&
            row.min_margin_percentage !== undefined
              ? parseFloat(row.min_margin_percentage)
              : null,
          selling_price: parseFloat(row.selling_price) || 0,
          expiry_date: parsedExpiry.isoDate ? parsedExpiry.isoDate : null,
          subtotal: parseFloat(row.grand_total) || 0,
          discount_amount: 0,
          grand_total: parseFloat(row.grand_total) || 0,
        }
      })

    const finalPayload = {
      ...form.value,
      store_id: authStore.isStoreLocked ? authStore.userStoreId : form.value.store_id,
      treasury_id:
        form.value.payment_type === 'cash' && authStore.isTreasuryLocked
          ? authStore.userTreasuryId
          : form.value.treasury_id,
      bank_id:
        form.value.payment_type === 'card' && authStore.isBankLocked
          ? authStore.userBankId
          : form.value.bank_id,
      cost_center_id: authStore.isBranchLocked
        ? authStore.userCostCenterId
        : form.value.cost_center_id
          ? Number(form.value.cost_center_id)
          : null,
      status: targetStatus,
      update_pricing: Boolean(form.value.update_pricing),
      currency_id: form.value.currency_id || null,
      exchange_rate: form.value.exchange_rate ? parseFloat(form.value.exchange_rate) : null,
      subtotal: headerSubtotal.value,
      grand_total: headerGrandTotal.value,
      items: dynamicItemsPayload,
    }

    submittingMode.value = targetStatus

    try {
      if (isEdit.value) {
        const res = await purchaseStore.updatePurchase(route.params.id, finalPayload)
        toast.success(
          res?.message ||
            (targetStatus === 'draft'
              ? 'تم تحديث مسودة المشتريات بنجاح.'
              : 'تم اعتماد وتحديث مستند المشتريات بنجاح.'),
        )
      } else {
        const res = await purchaseStore.createPurchase(finalPayload)
        toast.success(
          res?.message ||
            (targetStatus === 'draft'
              ? 'تم حفظ الفاتورة كمسودة بنجاح.'
              : 'تم ترحيل الفاتورة وضخ الأرصدة بالمستودعات بنجاح.'),
        )
      }
      router.push('/app/purchases')
    } catch {
      toast.error(
        purchaseStore.error || 'فشلت عملية الحفظ، يرجى التحقق من أخطاء بنود الإدخال والصلاحيات.',
      )
    } finally {
      submittingMode.value = null
    }
  }

  const handleSaveDraft = () => handleSubmit('draft')
  const handleConfirmAndSave = () => handleSubmit('confirmed')

  const handlePrint = () => {
    const id = route.params.id || purchaseStore.currentPurchase?.id
    if (!id) return
    const routeData = router.resolve({ name: 'PrintPurchase', params: { id } })
    window.open(routeData.href, '_blank')
  }

  const handleCancel = () => {
    router.push('/app/purchases')
  }

  return {
    isEdit,
    isHydrating,
    isFormLoaded,
    submittingMode,
    loadingParentItems,
    isBatchesEnabled,
    expiryWarningDays,
    currentStatus,
    isDraftInvoice,
    isConfirmedInvoice,
    isReadOnly,
    canDraft,
    canConfirmDirect,
    canConfirmDraft,
    canUpdateConfirmed,
    canViewPrint,
    form,
    items,
    detailSchema,
    visibleTableSchema,
    globalProfitMargin,
    applyGlobalProfitMargin,
    headerSubtotal,
    headerGrandTotal,
    getValidationError,
    normalizeBatchNumber,
    parseSmartExpiryInput,
    getExpiryStatus,
    getRowUsesBatchTracking,
    getSelectedBatchForRow,
    getRowBatchAvailableStock,
    isRowQuantityInvalid,
    isRowMarginInvalid,
    isRowBatchNumberInvalid,
    isRowExpiryInvalid,
    isRowBatchDuplicate,
    isRowReturnQtyExceedingBatch,
    handleBatchSelectionChange,
    duplicateRowForNewBatch,
    loadItemsFromParentPurchase,
    handleSubmit,
    handleSaveDraft,
    handleConfirmAndSave,
    handlePrint,
    handleCancel,
    formatNumber,
    unformatNumber,
    handleForeignUnitCostInput,
    handleUnitCostInput,
    handleSellingPriceInput,
    removeRow,
    triggerAddNewEmptyLine,
    handleGlobalItemSelect,
    syncUnitCostPrice,
    purchaseStore,
    itemStore,
    authStore,
    settingStore,
  }
}
