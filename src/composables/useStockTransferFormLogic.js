// src/composables/useStockTransferFormLogic.js
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useStockTransferStore } from '@/stores/stockTransferStore'
import { useStoreStore } from '@/stores/storeStore'
import { useItemStore } from '@/stores/itemStore'
import { useLookupStore } from '@/stores/lookupStore'
import { useSettingStore } from '@/stores/settingStore'
import { useAuthStore } from '@/stores/authStore'
import { useToast } from 'vue-toastification'
import {
  getAllowedUnitsForStore,
  getDefaultUnitForStore,
  findBarcodeUnitConversionNotice,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

function getLocalTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function roundNum(value, decimals = 4) {
  const num = Number(value)
  return Number.isFinite(num) ? parseFloat(num.toFixed(decimals)) : 0
}

function compareBatchesFefo(a, b) {
  const dateA = a?.expiry_date ? String(a.expiry_date).substring(0, 10) : '9999-12-31'
  const dateB = b?.expiry_date ? String(b.expiry_date).substring(0, 10) : '9999-12-31'
  if (dateA !== dateB) {
    return dateA.localeCompare(dateB)
  }
  return Number(a?.id || 0) - Number(b?.id || 0)
}

export function createEmptyTransferRow() {
  return {
    _uid: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    item_id: null,
    item_id_display: '',
    item_name: '',
    item_unit_id: '',
    available_units: [],
    uses_batch_tracking: false,
    available_batches: [],
    item_batch_id: '',
    batch_number: '',
    expiry_date: '',
    batch_allocations: [],
    base_stock: 0,
    quantity: 1,
    unit_cost: 0,
    has_cost: false,
    total_cost: 0,
    _flashing: false,
    _popping: false,
  }
}

export function useStockTransferFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const toast = useToast()

  const stockTransferStore = useStockTransferStore()
  const storeStore = useStoreStore()
  const itemStore = useItemStore()
  const lookupStore = useLookupStore()
  const settingStore = useSettingStore()
  const authStore = useAuthStore()

  const isEdit = computed(() => Boolean(route.params.id))
  const isHydrating = ref(false)
  const itemsLoading = ref(false)
  const submittingMode = ref(null) // 'draft' | 'confirm' | null
  const catalogItems = ref([])

  // تتبع الكميات الأصلية للمستند المؤكد قيد التعديل لاحتساب المتاح الحقيقي بدقة
  const originalConfirmedItemBaseQty = ref({})
  const originalConfirmedBatchBaseQty = ref({})
  const originalFromStoreId = ref(null)

  const form = ref({
    transfer_date: getLocalTodayDate(),
    from_store_id: authStore.isStoreLocked ? authStore.userStoreId : '',
    to_store_id: '',
    notes: '',
  })

  const items = ref([createEmptyTransferRow()])

  // إعدادات التشغيلات (تُعيد false تلقائياً للعملاء القدامى)
  const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
  const expiryWarningDays = computed(() => settingStore.expiryWarningDays)

  // صلاحيات وحالة المستند
  const currentTransfer = computed(() => stockTransferStore.currentStockTransfer)
  const isDraftTransfer = computed(
    () => isEdit.value && currentTransfer.value?.status === 'draft',
  )
  const isConfirmedTransfer = computed(
    () => isEdit.value && currentTransfer.value?.status === 'confirmed',
  )

  const canDraft = computed(() => authStore.can('stock_transfer.draft'))
  const canConfirmDirect = computed(() => authStore.can('stock_transfer.confirm'))
  const isScopedUser = computed(() => authStore.isStoreLocked || authStore.isBranchLocked)

  // قوائم المخازن (مع عزل موظف الفرع/مركز التكلفة وعدم تلويث قائمة lookupStore.stores)
  const canUseAdminStores = computed(
    () => authStore.can('store.view') && !authStore.isStoreLocked && !authStore.isBranchLocked,
  )

  const fromStores = computed(() => {
    if (canUseAdminStores.value) {
      return storeStore.stores.filter((s) => s.is_active !== false)
    }
    if (authStore.isBranchLocked && !authStore.isStoreLocked) {
      return lookupStore.transferSourceStores
    }
    if (lookupStore.stores.length > 0) {
      return lookupStore.stores
    }
    if (authStore.userStoreId && authStore.userStore) {
      return [
        {
          id: authStore.userStoreId,
          name: authStore.userStore.name,
          is_active: true,
        },
      ]
    }
    return []
  })

  const toStores = computed(() => {
    if (canUseAdminStores.value) {
      return storeStore.stores.filter((s) => s.is_active !== false)
    }
    return lookupStore.transferDestinationStores
  })

  // هل يملك المستخدم المقيّد طرف الاستلام أيضاً؟ (مثل مدير فرع ينقل بين مخزنين داخل نفس مركز تكلفته)
  const userOwnsSelectedDestination = computed(() => {
    if (!isScopedUser.value) return true
    if (authStore.isStoreLocked) return false
    if (!form.value.to_store_id) return false
    return fromStores.value.some((s) => Number(s.id) === Number(form.value.to_store_id))
  })

  const canDirectConfirm = computed(
    () => canConfirmDirect.value && userOwnsSelectedDestination.value,
  )

  const canConfirmDraft = computed(() => {
    if (!isDraftTransfer.value) return false
    if (typeof currentTransfer.value?.can_confirm === 'boolean') {
      return currentTransfer.value.can_confirm
    }
    return authStore.can('stock_transfer.confirm')
  })

  const canEditCurrent = computed(() => {
    if (!isEdit.value || !currentTransfer.value) return false
    if (typeof currentTransfer.value.can_edit === 'boolean') {
      return currentTransfer.value.can_edit
    }
    return isDraftTransfer.value
      ? canDraft.value || canConfirmDraft.value || authStore.can('stock_transfer.update')
      : authStore.can('stock_transfer.update')
  })

  const canUpdateConfirmed = computed(
    () => isConfirmedTransfer.value && canEditCurrent.value,
  )

  // حالة المستلم الذي يفتح شحنة واردة بانتظار تأكيد الاستلام فقط
  const isReceiverReviewMode = computed(
    () => isDraftTransfer.value && canConfirmDraft.value && !canEditCurrent.value,
  )

  const isForeignSource = computed(() => {
    if (!isEdit.value || !isScopedUser.value || !currentTransfer.value) return false
    return currentTransfer.value.is_outgoing === false
  })

  const isReadOnly = computed(() => {
    if (!isEdit.value) {
      return !canDraft.value && !canConfirmDirect.value
    }
    if (!currentTransfer.value) return false
    return !canEditCurrent.value
  })

  const fromStoreObject = computed(
    () => fromStores.value.find((s) => Number(s.id) === Number(form.value.from_store_id)) || null,
  )
  const toStoreObject = computed(
    () => toStores.value.find((s) => Number(s.id) === Number(form.value.to_store_id)) || null,
  )

  const fromStoreCostCenterName = computed(() => {
    if (fromStoreObject.value?.cost_center?.name) {
      const cc = fromStoreObject.value.cost_center
      return cc.code ? `${cc.code} - ${cc.name}` : cc.name
    }
    if (
      isEdit.value &&
      Number(currentTransfer.value?.from_store_id) === Number(form.value.from_store_id)
    ) {
      return currentTransfer.value?.from_cost_center_name || null
    }
    return null
  })

  const toStoreCostCenterName = computed(() => {
    if (toStoreObject.value?.cost_center?.name) {
      const cc = toStoreObject.value.cost_center
      return cc.code ? `${cc.code} - ${cc.name}` : cc.name
    }
    if (
      isEdit.value &&
      Number(currentTransfer.value?.to_store_id) === Number(form.value.to_store_id)
    ) {
      return currentTransfer.value?.to_cost_center_name || null
    }
    return null
  })

  const canSwapStores = computed(
    () => !isReadOnly.value && !authStore.isStoreLocked && (form.value.from_store_id || form.value.to_store_id),
  )

  const swapStores = () => {
    if (!canSwapStores.value) return
    const prevFrom = form.value.from_store_id
    form.value.from_store_id = form.value.to_store_id
    form.value.to_store_id = prevFrom
  }

  // دوال التكلفة والتشغيلات والأرصدة
  const canSeeCost = computed(() => authStore.can('item.view'))

  const resolveItemUsesBatchTracking = (item) => {
    if (!isBatchesEnabled.value || !item) return false
    if (typeof item.uses_batch_tracking === 'boolean') {
      return item.uses_batch_tracking
    }
    if (item.item_type === 'service' || item.is_composite) return false
    return item.track_batches !== false && item.track_batches !== 0
  }

  const getExpiryStatus = (dateValue) => {
    if (!dateValue) return null
    const dateStr = String(dateValue).substring(0, 10)
    const todayStr = getLocalTodayDate()
    if (dateStr < todayStr) return 'expired'

    const [y, m, d] = dateStr.split('-').map(Number)
    const [ty, tm, td] = todayStr.split('-').map(Number)
    if (!y || !m || !d) return null

    const diffDays = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000)
    return diffDays <= expiryWarningDays.value ? 'expiring_soon' : 'valid'
  }

  const getRowUnitFactor = (row) => {
    const unit = row?.available_units?.find((u) => String(u.id) === String(row.item_unit_id))
    const factor = unit ? parseFloat(unit.conversion_factor) : 1
    return factor > 0 ? factor : 1
  }

  const getSelectedBatchForRow = (row) => {
    if (!row?.item_batch_id || !Array.isArray(row.available_batches)) return null
    return row.available_batches.find((b) => String(b.id) === String(row.item_batch_id)) || null
  }

  const getBatchEffectiveBaseQty = (batch) => {
    if (!batch) return 0
    const dbQty = parseFloat(batch.current_quantity) || 0
    if (
      isConfirmedTransfer.value &&
      Number(form.value.from_store_id) === Number(originalFromStoreId.value)
    ) {
      return roundNum(dbQty + (originalConfirmedBatchBaseQty.value[Number(batch.id)] || 0), 4)
    }
    return roundNum(dbQty, 4)
  }

  const getRowAvailableQty = (row) => {
    if (!row || !row.item_id) return 0
    const factor = getRowUnitFactor(row)

    if (isBatchesEnabled.value && row.uses_batch_tracking) {
      if (row.item_batch_id) {
        const selected = getSelectedBatchForRow(row)
        return roundNum(getBatchEffectiveBaseQty(selected) / factor, 4)
      }

      // تخصيص تلقائي FEFO: مجموع التشغيلات النشطة غير المنتهية فقط
      const todayStr = getLocalTodayDate()
      const validBaseSum = (row.available_batches || []).reduce((sum, batch) => {
        const expiryStr = batch?.expiry_date ? String(batch.expiry_date).substring(0, 10) : ''
        const isExpired = expiryStr && expiryStr < todayStr
        if (batch.is_active === false || isExpired) return sum
        return sum + getBatchEffectiveBaseQty(batch)
      }, 0)

      return roundNum(validBaseSum / factor, 4)
    }

    let base = parseFloat(row.base_stock) || 0
    if (
      isConfirmedTransfer.value &&
      Number(form.value.from_store_id) === Number(originalFromStoreId.value)
    ) {
      base += originalConfirmedItemBaseQty.value[Number(row.item_id)] || 0
    }
    return roundNum(base / factor, 4)
  }

  const computeRowUnitCost = (row) => {
    if (!row || !row.item_id) return { cost: 0, hasCost: false }
    const factor = getRowUnitFactor(row)
    const unit = row.available_units?.find((u) => String(u.id) === String(row.item_unit_id))

    if (isBatchesEnabled.value && row.uses_batch_tracking && row.item_batch_id) {
      const selected = getSelectedBatchForRow(row)
      if (selected && selected.unit_cost !== undefined && selected.unit_cost !== null) {
        const batchCost = parseFloat(selected.unit_cost)
        if (Number.isFinite(batchCost) && batchCost > 0) {
          return { cost: roundNum(batchCost * factor, 4), hasCost: true }
        }
      }
    }

    if (unit && unit.cost !== undefined && unit.cost !== null) {
      return { cost: roundNum(parseFloat(unit.cost) || 0, 4), hasCost: true }
    }

    if (row.has_cost && Number.isFinite(parseFloat(row.unit_cost))) {
      return { cost: roundNum(parseFloat(row.unit_cost), 4), hasCost: true }
    }

    return { cost: 0, hasCost: false }
  }

  const recalculateRow = (row) => {
    if (!row || !row.item_id) {
      row.total_cost = 0
      return
    }
    const { cost, hasCost } = computeRowUnitCost(row)
    row.unit_cost = cost
    row.has_cost = hasCost
    const qty = parseFloat(row.quantity) || 0
    row.total_cost = hasCost ? roundNum(qty * cost, 2) : 0
  }

  const isRowQuantityInvalid = (row) => {
    if (!row || !row.item_id) return false
    const qty = parseFloat(row.quantity)
    return !Number.isFinite(qty) || qty <= 0
  }

  const isRowExceedingStock = (row) => {
    if (!row || !row.item_id || isReadOnly.value) return false
    const qty = parseFloat(row.quantity) || 0
    const available = getRowAvailableQty(row)
    return qty - available > 0.0001
  }

  const duplicateRowIndexes = computed(() => {
    const dups = new Set()
    const seen = new Map()
    items.value.forEach((row, index) => {
      if (!row.item_id || !row.item_unit_id) return
      const batchKey =
        isBatchesEnabled.value && row.uses_batch_tracking
          ? row.item_batch_id
            ? String(row.item_batch_id)
            : 'auto'
          : 'plain'
      const sig = `${row.item_unit_id}:${batchKey}`
      if (seen.has(sig)) {
        dups.add(seen.get(sig))
        dups.add(index)
      } else {
        seen.set(sig, index)
      }
    })
    return dups
  })

  const isRowDuplicate = (index) => duplicateRowIndexes.value.has(index)

  // المجاميع
  const filledItems = computed(() => items.value.filter((row) => Boolean(row.item_id)))
  const totalItemsCount = computed(() => filledItems.value.length)
  const totalBaseQuantity = computed(() =>
    roundNum(
      filledItems.value.reduce((sum, row) => {
        const qty = parseFloat(row.quantity) || 0
        return sum + qty * getRowUnitFactor(row)
      }, 0),
      4,
    ),
  )
  const hasAnyCost = computed(
    () =>
      canSeeCost.value ||
      filledItems.value.some((r) => r.has_cost) ||
      (isEdit.value && Number(currentTransfer.value?.total_cost) > 0),
  )
  const totalTransferCost = computed(() => {
    if (isReadOnly.value && isEdit.value && currentTransfer.value?.total_cost !== undefined) {
      return Number(currentTransfer.value.total_cost) || 0
    }
    return roundNum(
      filledItems.value.reduce((sum, row) => sum + (parseFloat(row.total_cost) || 0), 0),
      2,
    )
  })

  // جلب الأصناف حسب المخزن المُرسل
  const loadCatalogForStore = async (storeId) => {
    if (!storeId) {
      catalogItems.value = []
      return
    }
    itemsLoading.value = true
    try {
      const params = { is_active: 1, store_id: storeId, all: true }
      let rawList = []
      if (authStore.can('item.view')) {
        await itemStore.fetchItems(1, params)
        rawList = Array.isArray(itemStore.items) ? itemStore.items : []
      } else {
        rawList = await lookupStore.fetchItems(params)
      }
      // السماح فقط بالمنتجات المخزنية البسيطة (استبعاد الخدمات والأصناف المركبة)
      catalogItems.value = rawList.filter(
        (item) => item.item_type === 'product' && !item.is_composite,
      )
      syncRowsWithCatalog()
    } catch (err) {
      console.error('Failed to load items for transfer:', err)
      catalogItems.value = []
    } finally {
      itemsLoading.value = false
    }
  }

  const normalizeStoreBatches = (rawBatches = []) => {
    if (!Array.isArray(rawBatches)) return []
    return rawBatches
      .map((b) => ({
        ...b,
        id: Number(b.id),
        expiry_date: b.expiry_date ? String(b.expiry_date).substring(0, 10) : null,
        current_quantity: parseFloat(b.current_quantity) || 0,
        is_active: b.is_active !== false,
      }))
      .sort(compareBatchesFefo)
  }

  const syncRowsWithCatalog = () => {
    const byId = new Map(catalogItems.value.map((i) => [Number(i.id), i]))
    items.value.forEach((row) => {
      if (!row.item_id) return
      const matched = byId.get(Number(row.item_id))
      if (!matched) return

      row.base_stock = parseFloat(matched.current_stock) || 0
      row.uses_batch_tracking = resolveItemUsesBatchTracking(matched)
      if (Array.isArray(matched.units) && matched.units.length > 0) {
        const fromStoreObj = resolveStoreById(fromStores.value, form.value.from_store_id)
        const isFromWholesale = Boolean(fromStoreObj?.wholesale_only ?? matched.store_wholesale_only)
        const allowedUnits = getAllowedUnitsForStore(matched, isFromWholesale)
        row.available_units = allowedUnits
        if (isFromWholesale && allowedUnits.length > 0 && !allowedUnits.some((u) => String(u.id) === String(row.item_unit_id))) {
          row.item_unit_id = allowedUnits[0].id
        }
      }
      if (row.uses_batch_tracking) {
        const merged = normalizeStoreBatches(matched.batches || [])
        if (
          row.item_batch_id &&
          !merged.some((b) => String(b.id) === String(row.item_batch_id))
        ) {
          // عند تغيير المخزن المُرسل لتشغيلة غير موجودة فيه نرجع للتخصيص التلقائي FEFO
          if (Number(form.value.from_store_id) !== Number(originalFromStoreId.value)) {
            row.item_batch_id = ''
            row.batch_number = ''
            row.expiry_date = ''
          }
        }
        row.available_batches = merged
      } else {
        row.available_batches = []
        row.item_batch_id = ''
      }
      recalculateRow(row)
    })
  }

  watch(
    () => form.value.from_store_id,
    async (newStoreId, oldStoreId) => {
      if (isHydrating.value) return
      if (newStoreId && String(newStoreId) === String(form.value.to_store_id)) {
        form.value.to_store_id = oldStoreId || ''
      }
      await loadCatalogForStore(newStoreId)
    },
  )

  // إدارة السطور
  const ensureTrailingEmptyRow = () => {
    if (isReadOnly.value) return
    const last = items.value[items.value.length - 1]
    if (!last || last.item_id) {
      items.value.push(createEmptyTransferRow())
    }
  }

  const triggerAddNewEmptyLine = () => {
    if (isReadOnly.value) return
    items.value.push(createEmptyTransferRow())
  }

  const removeRow = (index) => {
    if (isReadOnly.value) return
    items.value.splice(index, 1)
    if (items.value.length === 0) {
      items.value.push(createEmptyTransferRow())
    }
  }

  const applyProductToRow = (row, product, initialQty = 1) => {
    const fromStoreObj = resolveStoreById(fromStores.value, form.value.from_store_id)
    const isFromWholesale = Boolean(fromStoreObj?.wholesale_only ?? product?.store_wholesale_only)
    const allowedUnits = getAllowedUnitsForStore(product, isFromWholesale)
    const defaultUnit = getDefaultUnitForStore(
      product,
      isFromWholesale,
      storePrefersLargestUnit(fromStoreObj, product),
    )
    const notice = findBarcodeUnitConversionNotice(
      product,
      product.matched_barcode,
      defaultUnit,
      isFromWholesale,
    )
    if (notice) {
      toast.info(notice)
    }

    row.item_id = product.id
    row.item_id_display = `PRD-${product.id}`
    row.item_name = product.name || ''
    row.available_units = allowedUnits
    row.item_unit_id = defaultUnit?.id || ''
    row.uses_batch_tracking = resolveItemUsesBatchTracking(product)
    row.available_batches = row.uses_batch_tracking
      ? normalizeStoreBatches(product.batches || [])
      : []
    row.item_batch_id = ''
    row.batch_number = ''
    row.expiry_date = ''
    row.batch_allocations = []
    row.base_stock = parseFloat(product.current_stock) || 0
    row.quantity = Number(initialQty) > 0 ? Number(initialQty) : 1
    recalculateRow(row)
  }

  const handleUnitChange = (row) => {
    recalculateRow(row)
  }

  const handleBatchChange = (row) => {
    const selected = getSelectedBatchForRow(row)
    if (selected) {
      row.batch_number = selected.batch_number || ''
      row.expiry_date = selected.expiry_date || ''
    } else {
      row.batch_number = ''
      row.expiry_date = ''
    }
    recalculateRow(row)
  }

  const duplicateRowForAnotherBatch = (index) => {
    const source = items.value[index]
    if (!source || !source.item_id || !source.uses_batch_tracking) return -1

    const usedIds = new Set(
      items.value
        .filter((r) => Number(r.item_id) === Number(source.item_id) && r.item_batch_id)
        .map((r) => String(r.item_batch_id)),
    )
    const nextBatch = (source.available_batches || []).find(
      (b) => !usedIds.has(String(b.id)) && getBatchEffectiveBaseQty(b) > 0.0001,
    )

    const clone = createEmptyTransferRow()
    clone.item_id = source.item_id
    clone.item_id_display = source.item_id_display
    clone.item_name = source.item_name
    clone.available_units = source.available_units
    clone.item_unit_id = source.item_unit_id
    clone.uses_batch_tracking = true
    clone.available_batches = source.available_batches
    clone.base_stock = source.base_stock
    clone.item_batch_id = nextBatch ? String(nextBatch.id) : ''
    clone.batch_number = nextBatch?.batch_number || ''
    clone.expiry_date = nextBatch?.expiry_date || ''
    clone.quantity = 1
    recalculateRow(clone)

    const insertAt = index + 1
    items.value.splice(insertAt, 0, clone)
    return insertAt
  }

  const getValidationError = (path) => {
    if (!stockTransferStore.validationErrors) return null
    return stockTransferStore.validationErrors[path]?.[0] || null
  }

  // التحقق وبناء الحمولة
  const validateAndBuildPayload = (targetStatus) => {
    if (!form.value.from_store_id) {
      toast.warning('يجب تحديد المخزن المُرسل أولاً.')
      return null
    }
    if (!form.value.to_store_id) {
      toast.warning('يجب تحديد المخزن المستلم.')
      return null
    }
    if (String(form.value.from_store_id) === String(form.value.to_store_id)) {
      toast.warning('لا يمكن التحويل من المخزن إلى نفسه؛ يرجى اختيار مخزن وجهة مختلف.')
      return null
    }
    if (!form.value.transfer_date) {
      toast.warning('يجب تحديد تاريخ سند التحويل.')
      return null
    }

    const activeRows = filledItems.value
    if (activeRows.length === 0) {
      toast.warning('يجب إضافة صنف واحد على الأقل لإتمام التحويل.')
      return null
    }

    if (duplicateRowIndexes.value.size > 0) {
      toast.warning('توجد سطور مكررة لنفس الصنف والوحدة والتشغيلة؛ يرجى دمجها في سطر واحد.')
      return null
    }

    for (const row of activeRows) {
      if (isRowQuantityInvalid(row)) {
        toast.warning(`الكمية غير صالحة للصنف (${row.item_name}). يجب أن تكون أكبر من صفر.`)
        return null
      }
      if (targetStatus === 'confirmed' && isRowExceedingStock(row)) {
        const available = getRowAvailableQty(row)
        toast.error(
          `الرصيد غير كافٍ للصنف (${row.item_name}) بالمخزن المُرسل. المتاح: ${available}.`,
        )
        return null
      }
    }

    return {
      transfer_date: form.value.transfer_date,
      from_store_id: Number(form.value.from_store_id),
      to_store_id: Number(form.value.to_store_id),
      status: targetStatus,
      notes: form.value.notes ? String(form.value.notes).trim() : null,
      items: activeRows.map((row) => ({
        item_id: Number(row.item_id),
        item_unit_id: Number(row.item_unit_id),
        quantity: Number(row.quantity),
        item_batch_id:
          isBatchesEnabled.value && row.uses_batch_tracking && row.item_batch_id
            ? Number(row.item_batch_id)
            : null,
      })),
    }
  }

  const submitWithStatus = async (targetStatus) => {
    stockTransferStore.clearErrors()
    const payload = validateAndBuildPayload(targetStatus)
    if (!payload) return

    submittingMode.value = targetStatus === 'draft' ? 'draft' : 'confirm'
    try {
      let response
      if (isEdit.value) {
        response = await stockTransferStore.updateStockTransfer(route.params.id, payload)
      } else {
        response = await stockTransferStore.createStockTransfer(payload)
      }

      toast.success(response?.message || 'تم حفظ سند التحويل المخزني بنجاح.')
      router.push('/app/stock-transfers')
    } catch {
      toast.error(stockTransferStore.error || 'تعذّر حفظ سند التحويل المخزني.')
    } finally {
      submittingMode.value = null
    }
  }

  const handleSaveDraft = () => submitWithStatus('draft')
  const handleConfirmAndSave = () => submitWithStatus('confirmed')

  // اعتماد مباشر لمسودة واردة من طرف المستلم دون تعديل محتوى المرسل
  const handleConfirmIncomingDraft = async () => {
    if (!isEdit.value) return
    stockTransferStore.clearErrors()
    submittingMode.value = 'confirm'
    try {
      const response = await stockTransferStore.confirmStockTransfer(route.params.id)
      toast.success(response?.message || 'تم تأكيد استلام التحويل المخزني وترحيله بنجاح.')
      router.push('/app/stock-transfers')
    } catch {
      toast.error(stockTransferStore.error || 'تعذّر تأكيد استلام سند التحويل المخزني.')
    } finally {
      submittingMode.value = null
    }
  }

  const handleCancel = () => router.push('/app/stock-transfers')

  const hydrateFromExisting = async (id) => {
    isHydrating.value = true
    try {
      const data = await stockTransferStore.fetchStockTransfer(id)
      if (!data) {
        toast.error('تعذّر العثور على سند التحويل المطلوب.')
        router.push('/app/stock-transfers')
        return
      }

      originalFromStoreId.value = Number(data.from_store_id)
      originalConfirmedItemBaseQty.value = {}
      originalConfirmedBatchBaseQty.value = {}

      if (data.status === 'confirmed' && Array.isArray(data.items)) {
        data.items.forEach((line) => {
          const itemId = Number(line.item_id)
          originalConfirmedItemBaseQty.value[itemId] =
            (originalConfirmedItemBaseQty.value[itemId] || 0) + (parseFloat(line.base_quantity) || 0)

          if (Array.isArray(line.batch_allocations)) {
            line.batch_allocations.forEach((alloc) => {
              const bId = Number(alloc.from_item_batch_id)
              if (bId) {
                originalConfirmedBatchBaseQty.value[bId] =
                  (originalConfirmedBatchBaseQty.value[bId] || 0) +
                  (parseFloat(alloc.base_quantity) || 0)
              }
            })
          }
        })
      }

      form.value = {
        transfer_date: data.transfer_date || getLocalTodayDate(),
        from_store_id: Number(data.from_store_id),
        to_store_id: Number(data.to_store_id),
        notes: data.notes || '',
      }

      items.value = (data.items || []).map((line) => ({
        _uid: `${line.id}-${Math.random().toString(36).slice(2, 6)}`,
        item_id: Number(line.item_id),
        item_id_display: `PRD-${line.item_id}`,
        item_name: line.item_name || '',
        item_unit_id: line.item_unit_id,
        available_units: Array.isArray(line.available_units) ? line.available_units : [],
        uses_batch_tracking: Boolean(line.uses_batch_tracking),
        available_batches: [],
        item_batch_id: line.item_batch_id ? String(line.item_batch_id) : '',
        batch_number: line.batch_number || '',
        expiry_date: line.expiry_date || '',
        batch_allocations: Array.isArray(line.batch_allocations) ? line.batch_allocations : [],
        base_stock: parseFloat(line.current_stock) || 0,
        quantity: parseFloat(line.quantity) || 0,
        unit_cost: parseFloat(line.unit_cost) || 0,
        has_cost: line.unit_cost !== null && line.unit_cost !== undefined,
        total_cost: parseFloat(line.total_cost) || 0,
        _flashing: false,
        _popping: false,
      }))

      await loadCatalogForStore(data.from_store_id)
      ensureTrailingEmptyRow()
    } catch {
      toast.error(stockTransferStore.error || 'فشل تحميل بيانات سند التحويل.')
      router.push('/app/stock-transfers')
    } finally {
      isHydrating.value = false
    }
  }

  onMounted(async () => {
    stockTransferStore.clearErrors()

    if (!settingStore.runtimeLoaded) {
      await settingStore.fetchRuntimeSettings()
    }

    if (canUseAdminStores.value) {
      await storeStore.fetchStores(1, { is_active: 1 })
    } else if (authStore.isBranchLocked && !authStore.isStoreLocked) {
      const [sourceList] = await Promise.all([
        lookupStore.fetchTransferSourceStores({ is_active: 1 }),
        lookupStore.fetchTransferDestinationStores({ is_active: 1 }),
      ])
      if (!isEdit.value && !form.value.from_store_id && sourceList.length === 1) {
        form.value.from_store_id = Number(sourceList[0].id)
      }
    } else {
      await Promise.all([
        lookupStore.fetchStores({ is_active: 1 }),
        lookupStore.fetchTransferDestinationStores({ is_active: 1 }),
      ])
    }

    if (isEdit.value) {
      await hydrateFromExisting(route.params.id)
    } else if (form.value.from_store_id) {
      await loadCatalogForStore(form.value.from_store_id)
    }
  })

  return {
    isEdit,
    isDraftTransfer,
    isConfirmedTransfer,
    isReadOnly,
    isForeignSource,
    isReceiverReviewMode,
    isScopedUser,
    canDraft,
    canDirectConfirm,
    canConfirmDraft,
    canUpdateConfirmed,
    isBatchesEnabled,
    expiryWarningDays,
    itemsLoading,
    submittingMode,
    form,
    items,
    catalogItems,
    fromStores,
    toStores,
    fromStoreCostCenterName,
    toStoreCostCenterName,
    canSwapStores,
    swapStores,
    totalItemsCount,
    totalBaseQuantity,
    totalTransferCost,
    hasAnyCost,
    stockTransferStore,
    authStore,
    getExpiryStatus,
    getRowUnitFactor,
    getSelectedBatchForRow,
    getBatchEffectiveBaseQty,
    getRowAvailableQty,
    recalculateRow,
    isRowQuantityInvalid,
    isRowExceedingStock,
    isRowDuplicate,
    ensureTrailingEmptyRow,
    triggerAddNewEmptyLine,
    removeRow,
    applyProductToRow,
    handleUnitChange,
    handleBatchChange,
    duplicateRowForAnotherBatch,
    getValidationError,
    handleSaveDraft,
    handleConfirmAndSave,
    handleConfirmIncomingDraft,
    handleCancel,
  }
}
