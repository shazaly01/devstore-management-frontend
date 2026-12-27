// src/utils/quickPrices.js
// منطق نافذة تعديل الأسعار السريع: يكتب المستخدم سعر أكبر وحدة وتُحسب بقية الوحدات والفئات تلقائياً

export const BASE_PRICE = 'base'

const EPSILON = 0.009
const PROPORTION_TOLERANCE = 0.02

const round = (value) => Number(Number(value).toFixed(2))
const factorOf = (unit) => (Number(unit?.conversion_factor) > 0 ? Number(unit.conversion_factor) : 1)

// تقريب الصنف يُطبق على الأسعار المحسوبة فقط، ولا يُقبل تقريب يصفّر سعر وحدة صغيرة
export function roundByRule(value, rule = 'none') {
  const price = round(value)
  const endingWith = (base, ending) => {
    if (price <= ending) return ending
    const floor = Math.floor(price / base) * base
    return price % base <= ending ? floor + ending : floor + base + ending
  }
  const steps = { nearest_50: 50, nearest_100: 100, nearest_500: 500 }
  if (price <= 0) return price
  if (steps[rule]) return Math.round(price / steps[rule]) * steps[rule] || price
  if (rule === 'psychological_90') return endingWith(100, 90)
  if (rule === 'psychological_900') return endingWith(1000, 900)
  return price
}

const isProportional = (rows, key) => {
  const anchor = rows[0]
  if (!(anchor.cells[key].old > 0)) return true
  return rows.every((row) => {
    const expected = (anchor.cells[key].old * row.factor) / anchor.factor
    return Math.abs(expected - (row.cells[key].old || 0)) <= PROPORTION_TOLERANCE
  })
}

/**
 * تجهيز أسعار الصنف للتعديل: الوحدات من الأكبر إلى الأصغر، ولكل منها السعر الأساسي وفئات الأسعار
 */
export function createPriceDraft(item, priceLists = []) {
  const lists = priceLists.map((list) => ({ id: Number(list.id), name: list.name }))
  for (const unit of item?.units || []) {
    for (const price of unit.prices || []) {
      const id = Number(price.price_list_id)
      if (!lists.some((list) => list.id === id)) lists.push({ id, name: price.price_list_name })
    }
  }

  const createCell = (price) => {
    const old = price === null || price === undefined ? null : Number(price)
    return { old, value: old, manual: false }
  }

  const rows = [...(item?.units || [])]
    .sort((a, b) => factorOf(b) - factorOf(a))
    .map((unit) => {
      const cells = { [BASE_PRICE]: createCell(unit.price ?? 0) }
      for (const list of lists) {
        const saved = (unit.prices || []).find((p) => Number(p.price_list_id) === list.id)
        cells[list.id] = createCell(saved?.price)
      }
      return {
        id: unit.id,
        name: unit.unit_name,
        factor: factorOf(unit),
        cost: Number(unit.cost) || 0,
        cells,
      }
    })

  return {
    rows,
    lists,
    roundingRule: item?.rounding_rule || 'none',
    linked: rows.length > 1 && isProportional(rows, BASE_PRICE),
  }
}

/**
 * إعادة حساب كل سعر لم يكتبه المستخدم بيده. ما كتبه المستخدم لا يُمس أبداً
 */
export function recalculate(draft) {
  const [anchor] = draft.rows
  if (!anchor) return

  const keys = [BASE_PRICE, ...draft.lists.map((list) => list.id)]
  const exact = Object.fromEntries(keys.map((key) => [key, isProportional(draft.rows, key)]))
  const isChanged = (cell) => cell.value > 0 && Math.abs(cell.value - (cell.old || 0)) > EPSILON

  const fromAnchor = (row, key) => {
    const source = anchor.cells[key]
    const { old } = row.cells[key]
    const raw =
      exact[key] || !(old > 0) || !(source.old > 0)
        ? (source.value * row.factor) / anchor.factor
        : (old * source.value) / source.old
    return roundByRule(raw, draft.roundingRule)
  }

  for (const row of draft.rows) {
    const followsAnchor = draft.linked && row !== anchor
    const base = row.cells[BASE_PRICE]
    if (!base.manual) {
      base.value =
        followsAnchor && isChanged(anchor.cells[BASE_PRICE])
          ? fromAnchor(row, BASE_PRICE)
          : base.old
    }

    for (const { id } of draft.lists) {
      const cell = row.cells[id]
      if (cell.manual) continue
      const anchorCell = anchor.cells[id]
      // الحساب من سعر أكبر وحدة أدق من ضرب سعر الوحدة الصغيرة المقرّب
      if (
        followsAnchor &&
        isChanged(anchorCell) &&
        (anchorCell.manual || (cell.old > 0 && !base.manual))
      ) {
        cell.value = fromAnchor(row, id)
      } else if (cell.old > 0 && base.old > 0 && isChanged(base)) {
        cell.value = roundByRule((cell.old * base.value) / base.old, draft.roundingRule)
      } else {
        cell.value = cell.old
      }
    }
  }
}

export function setPrice(draft, row, key, value) {
  const cell = row.cells[key]
  cell.value = value
  cell.manual = true
  recalculate(draft)
}

export function setLinked(draft, linked) {
  draft.linked = linked
  recalculate(draft)
}

const eachCell = (draft) =>
  draft.rows.flatMap((row) =>
    [BASE_PRICE, ...draft.lists.map((list) => list.id)].map((key) => ({
      row,
      key,
      cell: row.cells[key],
    })),
  )

// خانة لم يكن لها سعر وبقيت فارغة ليست تعديلاً
export function isCellChanged(cell) {
  if (!(cell.old > 0)) return Number(cell.value) > 0
  return cell.value === null || Math.abs(cell.value - cell.old) > EPSILON
}

export function hasChanges(draft) {
  return eachCell(draft).some(({ cell }) => isCellChanged(cell))
}

export function findInvalidCell(draft) {
  return eachCell(draft).find(({ cell }) => isCellChanged(cell) && !(cell.value > 0)) || null
}

export function buildPricesPayload(draft) {
  return eachCell(draft)
    .filter(({ cell }) => isCellChanged(cell))
    .map(({ row, key, cell }) => ({
      item_unit_id: row.id,
      price_list_id: key === BASE_PRICE ? null : key,
      old_price: cell.old,
      price: cell.value,
    }))
}
