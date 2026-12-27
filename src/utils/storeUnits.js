// src/utils/storeUnits.js

const EPSILON = 0.0001

export function getWholesaleUnit(units = []) {
  if (!Array.isArray(units) || units.length === 0) return null
  return [...units].sort((a, b) => {
    const fA = Number(a?.conversion_factor) > 0 ? Number(a.conversion_factor) : 1
    const fB = Number(b?.conversion_factor) > 0 ? Number(b.conversion_factor) : 1
    if (Math.abs(fB - fA) > EPSILON) return fB - fA
    return Number(b?.id || 0) - Number(a?.id || 0)
  })[0]
}

function findMatchedBarcodeUnit(units = [], matchedBarcode) {
  if (!matchedBarcode || !Array.isArray(units)) return null
  const cleanBarcode = String(matchedBarcode).trim().toLowerCase()
  if (!cleanBarcode) return null
  return (
    units.find((u) =>
      Array.isArray(u.barcodes)
        ? u.barcodes.some((b) => {
            const val = typeof b === 'object' ? b.barcode : b
            return String(val || '').trim().toLowerCase() === cleanBarcode
          })
        : false,
    ) || null
  )
}

export function getAllowedUnitsForStore(productOrUnits, isWholesale, itemType = 'product') {
  const units = Array.isArray(productOrUnits)
    ? productOrUnits
    : Array.isArray(productOrUnits?.units)
      ? productOrUnits.units
      : []

  const effectiveType = Array.isArray(productOrUnits)
    ? itemType
    : productOrUnits?.item_type || itemType

  if (!isWholesale || effectiveType === 'service' || units.length <= 1) {
    return units
  }

  const higherUnits = units.filter((u) => {
    const f = Number(u?.conversion_factor) > 0 ? Number(u.conversion_factor) : 1
    return f > 1 + EPSILON
  })

  if (higherUnits.length === 0) {
    return units
  }

  return [...higherUnits].sort((a, b) => {
    const fA = Number(a?.conversion_factor) > 0 ? Number(a.conversion_factor) : 1
    const fB = Number(b?.conversion_factor) > 0 ? Number(b.conversion_factor) : 1
    if (Math.abs(fA - fB) > EPSILON) return fA - fB
    return Number(b?.id || 0) - Number(a?.id || 0)
  })
}

// مخازن الجملة تعمل بأكبر وحدة تلقائياً، وغيرها حسب خيار المخزن. يُقرأ من بيانات الصنف عند غياب بيانات المخزن
export function storePrefersLargestUnit(store, fallbackItem = null) {
  if (store) return Boolean(store.wholesale_only || store.default_to_largest_unit)
  return Boolean(fallbackItem?.store_wholesale_only || fallbackItem?.store_default_to_largest_unit)
}

// الوحدة المقترحة عند اختيار الصنف: وحدة الباركود الممسوح أولاً، ثم أكبر وحدة مسموحة في المخزن
export function getDefaultUnitForStore(product, isWholesale, prefersLargest = isWholesale) {
  const units = Array.isArray(product?.units) ? product.units : []
  if (units.length === 0) return null
  if (!prefersLargest || product?.item_type === 'service') return units[0]

  const allowed = getAllowedUnitsForStore(product, isWholesale)
  return findMatchedBarcodeUnit(allowed, product?.matched_barcode) || getWholesaleUnit(allowed)
}

export function findBarcodeUnitConversionNotice(product, matchedBarcode, selectedUnit, isWholesale) {
  if (!isWholesale || !matchedBarcode || !selectedUnit || !Array.isArray(product?.units)) {
    return null
  }
  const barcodeUnit = findMatchedBarcodeUnit(product.units, matchedBarcode)
  if (!barcodeUnit || Number(barcodeUnit.id) === Number(selectedUnit.id)) {
    return null
  }
  const allowed = getAllowedUnitsForStore(product, true)
  if (allowed.some((u) => Number(u.id) === Number(barcodeUnit.id))) {
    return null
  }
  const fromName = barcodeUnit.unit_name || barcodeUnit.unit?.name || 'وحدة أصغر'
  const toName = selectedUnit.unit_name || selectedUnit.unit?.name || 'وحدة الجملة'
  return `تم التحويل تلقائياً من (${fromName}) إلى (${toName}) لأن هذا المخزن يعمل بالجملة فقط.`
}

export function isExactWholesaleMultiple(baseQty, factor) {
  const f = Number(factor) > 0 ? Number(factor) : 1
  if (f <= 1 + EPSILON) return true
  const ratio = Number(baseQty) / f
  return Math.abs(ratio - Math.round(ratio)) * f <= EPSILON
}

export function formatQtyClean(val, maxDecimals = 4) {
  const num = Number(val)
  if (!Number.isFinite(num)) return '0'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(num - Math.round(num)) <= EPSILON ? 0 : maxDecimals,
  }).format(num)
}

export function getDisplayStockInfo(item, isWholesale, stockField = 'current_stock') {
  if (!item) {
    return { quantity: 0, unitName: '', label: '0', isFractional: false }
  }

  if (stockField === 'sellable_stock' && item.store_wholesale_only !== undefined) {
    const qty = item.store_wholesale_only
      ? Number(item.display_sellable_stock ?? 0)
      : Number(item.sellable_stock ?? item.current_stock ?? 0)
    const unitName = item.store_wholesale_only
      ? item.display_unit_name || ''
      : item.base_unit_name || ''
    return {
      quantity: qty,
      unitName,
      label: `${formatQtyClean(qty)}${unitName ? ' ' + unitName : ''}`,
      isFractional: Boolean(item.store_wholesale_only && !isExactWholesaleMultiple(item.sellable_stock ?? 0, item.display_factor ?? 1)),
    }
  }

  if (item.store_wholesale_only !== undefined) {
    const qty = item.store_wholesale_only
      ? Number(item.display_stock ?? 0)
      : Number(item.current_stock ?? item.stock ?? 0)
    const unitName = item.store_wholesale_only
      ? item.display_unit_name || ''
      : item.base_unit_name || ''
    const label = item.store_wholesale_only && item.display_label
      ? item.display_label
      : `${formatQtyClean(qty)}${unitName ? ' ' + unitName : ''}`
    return {
      quantity: qty,
      unitName,
      label,
      isFractional: Boolean(item.store_wholesale_only && item.display_is_fractional),
    }
  }

  const baseQty = Number(item[stockField] ?? item.current_stock ?? item.stock ?? 0)
  if (!isWholesale || item.item_type === 'service') {
    const unitName = item.base_unit_name || ''
    return {
      quantity: baseQty,
      unitName,
      label: `${formatQtyClean(baseQty)}${unitName ? ' ' + unitName : ''}`,
      isFractional: false,
    }
  }

  const minAllowed = getAllowedUnitsForStore(item, true)[0] || getWholesaleUnit(item.units)
  const factor = Number(minAllowed?.conversion_factor) > 0 ? Number(minAllowed.conversion_factor) : 1
  const unitName = minAllowed?.unit_name || minAllowed?.unit?.name || item.base_unit_name || ''
  const qty = Number((baseQty / factor).toFixed(4))
  return {
    quantity: qty,
    unitName,
    label: `${formatQtyClean(qty)}${unitName ? ' ' + unitName : ''}`,
    isFractional: !isExactWholesaleMultiple(baseQty, factor),
  }
}

export function resolveStoreById(storesList, storeId) {
  if (!storeId || !Array.isArray(storesList)) return null
  return storesList.find((s) => Number(s.id) === Number(storeId)) || null
}
