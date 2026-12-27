// src/utils/priceCategories.js

/**
 * إظهار فئات الأسعار التي لم يُسجَّل لها سعر في صنف محفوظ (فئة أُضيفت بعد الصنف أو صنف مستورد).
 * تُعلَّم بـ is_missing حتى لا تُحفظ إلا إذا كتب المستخدم سعرها، فلا يتغير تسعير الأصناف القائمة.
 */
export function withMissingCategories(prices = [], priceLists = []) {
  const existingIds = new Set(prices.map((p) => Number(p.price_list_id)))
  const missing = priceLists
    .filter((list) => !existingIds.has(Number(list.id)))
    .map((list) => ({
      price_list_id: list.id,
      price_list_name: list.name,
      discount_percentage: 0,
      price: null,
      is_missing: true,
    }))
  return [...prices, ...missing]
}

export function isUnpricedCategory(price) {
  return Boolean(price?.is_missing) && !(Number(price.price) > 0)
}
