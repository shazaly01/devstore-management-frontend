// src/utils/quickPrices.js
// محرك التسعير المشترك بين نافذة التسعير السريع وشاشة الصنف الكاملة:
// يكتب المستخدم التكلفة أو نسبة الربح أو السعر في أي وحدة، وتُحسب بقية الوحدات والفئات تلقائياً

export const BASE_PRICE = 'base'

export const ROUNDING_OPTIONS = [
  { id: 'whole', name: 'بدون كسور' },
  { id: 'up_5', name: 'لأعلى 5' },
  { id: 'up_10', name: 'لأعلى 10' },
  { id: 'up_50', name: 'لأعلى 50' },
  { id: 'up_100', name: 'لأعلى 100' },
  { id: 'none', name: 'مع الكسور' },
]

export const ITEM_ROUNDING_RULES = [
  { id: 'nearest_50', name: 'لأقرب 50 جنيه' },
  { id: 'nearest_100', name: 'لأقرب 100 جنيه' },
  { id: 'nearest_500', name: 'لأقرب 500 جنيه' },
  { id: 'psychological_90', name: 'تقريب نفسي (ينتهي بـ 90)' },
  { id: 'psychological_900', name: 'تقريب نفسي (ينتهي بـ 900)' },
]

const EPSILON = 0.009
const COST_EPSILON = 0.00005
const MAX_MARGIN = 999999.99
const MAX_ROUND_UP_RATIO = 1.1
const UP_STEPS = { whole: 1, up_5: 5, up_10: 10, up_50: 50, up_100: 100 }

const roundTo = (value, digits) => Number(Number(value).toFixed(digits))
const positive = (value) => Number(value) > 0
const factorOf = (value) => (positive(value) ? Number(value) : 1)
const differs = (a, b, epsilon = EPSILON) => Math.abs((Number(a) || 0) - (Number(b) || 0)) > epsilon

/**
 * التقريب يُطبق على الأسعار المحسوبة فقط، وما كتبه المستخدم لا يُقرّب.
 * التقريب لأعلى لا يرفع السعر أكثر من 10%، وإلا استُخدمت خطوة أصغر حتى لا يقفز سعر الوحدة الصغيرة
 */
export function roundByRule(value, rule = 'none') {
  const price = roundTo(value, 2)
  if (!(price > 0)) return 0

  if (UP_STEPS[rule]) {
    for (const step of [100, 50, 10, 5, 1]) {
      if (step > UP_STEPS[rule]) continue
      const rounded = Math.ceil(value / step - 1e-6) * step
      if (rounded <= value * MAX_ROUND_UP_RATIO) return rounded
    }
    return price
  }

  const endingWith = (base, ending) => {
    if (price <= ending) return ending
    const floor = Math.floor(price / base) * base
    return price % base <= ending ? floor + ending : floor + base + ending
  }
  const steps = { nearest_50: 50, nearest_100: 100, nearest_500: 500 }
  // لا يُقبل تقريب يصفّر سعر وحدة صغيرة
  if (steps[rule]) return Math.round(price / steps[rule]) * steps[rule] || price
  if (rule === 'psychological_90') return endingWith(100, 90)
  if (rule === 'psychological_900') return endingWith(1000, 900)
  return price
}

/**
 * سطر وحدة في المسودة. old هي القيم المحفوظة ولا تتغير أثناء التعديل، وvalue هي القيم المعروضة.
 * ratio في الفئة: نسبة سعرها إلى السعر الأساسي، وفراغها يعني أن الفئة لا تتبع السعر الأساسي
 */
export function createRow({
  id,
  name = '',
  factor,
  isBase = false,
  isNew = false,
  isUsed = false,
  cost,
  price,
  lists,
}) {
  const old = { cost: Number(cost) || 0, price: Number(price) || 0, lists: {} }
  const ratios = {}
  for (const [listId, list] of Object.entries(lists || {})) {
    old.lists[listId] = list.price === null || list.price === undefined ? null : Number(list.price)
    ratios[listId] =
      old.price > 0 && old.lists[listId] > 0 ? old.lists[listId] / old.price : (list.ratio ?? null)
  }
  return {
    id,
    name,
    isBase,
    isNew,
    isUsed, // مستخدمة في مستندات: معاملها لا يتبع تغيير وحدة أصغر منها
    factor: factorOf(factor),
    oldFactor: factorOf(factor),
    innerId: null, // الوحدة الأصغر منها مباشرة
    count: factorOf(factor), // كم تحتوي منها، والمعامل = count × معامل الوحدة الأصغر
    old,
    ratios,
    listBase: {}, // السعر الأساسي وقت كتابة سعر الفئة خارج الجدول
    costInput: null, // { value, foreign? } لوحدة واحدة فقط في المسودة
    sale: null, // { kind: 'price' | 'margin', value }
    listInputs: {},
    value: { cost: old.cost, price: old.price, margin: null, lists: { ...old.lists } },
  }
}

export function createDraft({
  rows = [],
  lists = [],
  rounding = 'whole',
  savedMargin = 0,
  followsMargin = false,
  linked = true,
} = {}) {
  const draft = {
    rows,
    lists,
    rounding,
    linked,
    savedMargin: Number(savedMargin) || 0,
    followsMargin, // صنف مرتبط بسعر الصرف: سعره يتبع تكلفته بهامشه المحفوظ كما في فواتير الشراء
  }
  linkUnits(draft)
  recalculate(draft)
  return draft
}

export const innerOf = (draft, row) => draft.rows.find((r) => r.id === row.innerId) || null

const contains = (draft, row, target) => {
  for (let inner = innerOf(draft, row); inner; inner = innerOf(draft, inner)) {
    if (inner === target) return true
  }
  return false
}

/** الوحدات التي يصح أن تكون بداخل هذه الوحدة، من الأكبر إلى الأصغر */
export const innerChoices = (draft, row) =>
  draft.rows
    .filter((r) => r !== row && !contains(draft, r, row))
    .sort((a, b) => b.factor - a.factor)

/**
 * أكبر وحدة أصغر منها تنقسم عليها بدون كسور (الكرتونة 144 حبة = 12 دستة)، وإلا فالوحدة الأساسية
 */
function linkRow(draft, row) {
  row.innerId = null
  const isWhole = (value) => Math.abs(value - Math.round(value)) < 0.0001
  const choices = innerChoices(draft, row)
  const inner =
    choices.find((r) => r.factor < row.factor && isWhole(row.factor / r.factor)) ||
    choices.find((r) => r.isBase)
  row.innerId = inner?.id ?? null
  row.count = roundTo(row.factor / (inner?.factor || 1), 4)
}

/** لا يغيّر أي معامل، بل طريقة عرضه فقط. الوحدة الجديدة تبقى على ما اختاره المستخدم */
export function linkUnits(draft) {
  const saved = draft.rows.filter((row) => !row.isBase && !row.isNew)
  saved.forEach((row) => (row.innerId = null))
  saved.forEach((row) => linkRow(draft, row))
}

/** تغيّر معامل وحدة: ما يحتويها يتبعها بنفس العدد، إلا المستخدمة في مستندات فمعاملها ثابت */
function updateOuterUnits(draft, inner) {
  for (const row of draft.rows.filter((r) => r.innerId === inner.id)) {
    if (row.isUsed) linkRow(draft, row)
    else {
      row.factor = roundTo(row.count * inner.factor, 4)
      updateOuterUnits(draft, row)
    }
  }
}

/**
 * تجهيز مسودة تسعير لصنف محفوظ من قائمة الأصناف
 */
export function createItemDraft(item, priceLists = []) {
  const lists = priceLists.map((list) => ({ id: Number(list.id), name: list.name }))
  for (const unit of item?.units || []) {
    for (const price of unit.prices || []) {
      const id = Number(price.price_list_id)
      if (!lists.some((list) => list.id === id)) lists.push({ id, name: price.price_list_name })
    }
  }

  const rows = (item?.units || []).map((unit) =>
    createRow({
      id: unit.id,
      name: unit.unit_name,
      factor: unit.conversion_factor,
      isBase: Number(unit.unit_id) === Number(item.base_unit_id),
      cost: unit.cost,
      price: unit.price,
      lists: Object.fromEntries(
        lists.map((list) => [
          list.id,
          { price: (unit.prices || []).find((p) => Number(p.price_list_id) === list.id)?.price },
        ]),
      ),
    }),
  )

  return createDraft({
    rows,
    lists,
    rounding: resolveRounding(item?.rounding_rule),
    savedMargin: item?.profit_margin,
    followsMargin: item?.pricing_policy === 'auto_indexed',
  })
}

/** ترتيب العرض من الأكبر إلى الأصغر، ولا يتبدل أثناء كتابة معامل وحدة محفوظة */
export function sortedRows(draft) {
  const weight = (row) => (row.isNew ? row.factor : row.oldFactor)
  return [...draft.rows].sort((a, b) => weight(b) - weight(a))
}

const isFactorChanged = (row) => differs(row.factor, row.oldFactor, COST_EPSILON)

/**
 * إعادة حساب كل ما لم يكتبه المستخدم بيده. ما كتبه لا يُمس أبداً
 */
export function recalculate(draft) {
  const { rows, linked } = draft
  const bySize = [...rows].sort((a, b) => b.factor - a.factor)

  // الوحدة غير المكتوبة تتبع أقرب وحدة أكبر مكتوبة، ثم أقرب وحدة أصغر
  const nearest = (row, isTyped) => {
    const position = bySize.indexOf(row)
    return (
      bySize.slice(0, position).reverse().find(isTyped) || bySize.slice(position + 1).find(isTyped)
    )
  }

  // عند تغيير معامل أو إضافة وحدة: أكبر وحدة محفوظة تثبت، ويُحسب منها ما تأثر بالتغيير فقط
  const isPending = (row) => row.isNew || isFactorChanged(row)
  const savedBySize = [...rows].sort((a, b) => b.oldFactor - a.oldFactor)
  const anchorOf = (field) => savedBySize.find((row) => !row.isNew && row.old[field] > 0)
  const followsAnchor = (row, anchor) =>
    linked && anchor && row !== anchor && (isPending(row) || isPending(anchor))

  const costSource = rows.find((row) => row.costInput)
  const costAnchor = anchorOf('cost')
  for (const row of rows) {
    if (row === costSource) row.value.cost = row.costInput.value
    else if (costSource && linked) {
      row.value.cost = roundTo((costSource.costInput.value * row.factor) / costSource.factor, 4)
    } else if (!costSource && followsAnchor(row, costAnchor)) {
      row.value.cost = roundTo((costAnchor.old.cost * row.factor) / costAnchor.factor, 4)
    } else row.value.cost = row.old.cost
  }

  const priceAnchor = anchorOf('price')
  for (const row of rows) {
    const { cost } = row.value
    const fromMargin = (margin) => (cost > 0 ? cost * (1 + margin / 100) : null)
    const source = row.sale ? row : linked ? nearest(row, (r) => r.sale) : null
    let raw = null

    if (source?.sale.kind === 'price') raw = (source.sale.value * row.factor) / source.factor
    else if (source) raw = fromMargin(source.sale.value)
    else if (followsAnchor(row, priceAnchor)) {
      raw = (priceAnchor.old.price * row.factor) / priceAnchor.factor
    } else if (
      draft.savedMargin > 0 &&
      differs(cost, row.old.cost, COST_EPSILON) &&
      (draft.followsMargin || !(row.old.price > 0))
    ) {
      raw = fromMargin(draft.savedMargin)
    }

    if (row.sale?.kind === 'price') row.value.price = row.sale.value
    else if (raw === null || (!source && !differs(raw, row.old.price))) {
      row.value.price = row.old.price
    } else row.value.price = roundByRule(raw, draft.rounding)

    if (row.sale?.kind === 'margin') row.value.margin = row.sale.value
    else {
      row.value.margin =
        cost > 0 && row.value.price > 0 ? roundTo(((row.value.price - cost) / cost) * 100, 2) : null
    }

    const basePrice = raw ?? row.value.price
    for (const { id } of draft.lists) {
      const typed = nearest(row, (r) => r.listInputs[id] !== undefined)
      if (row.listInputs[id] !== undefined) row.value.lists[id] = row.listInputs[id]
      else if (linked && typed) {
        row.value.lists[id] = roundByRule(
          (typed.listInputs[id] * row.factor) / typed.factor,
          draft.rounding,
        )
      } else if (
        row.ratios[id] !== null &&
        row.ratios[id] !== undefined &&
        differs(row.value.price, row.listBase[id] ?? row.old.price)
      ) {
        // نسبة الوحدة المصدر أدق من نسبة وحدة صغيرة سعرها مقرّب، ما دامت النسبتان متطابقتين عملياً
        const sourceRatio = source?.ratios[id]
        const ratio =
          positive(sourceRatio) && Math.abs(sourceRatio - row.ratios[id]) < 0.005
            ? sourceRatio
            : row.ratios[id]
        row.value.lists[id] =
          ratio === 1 ? row.value.price : roundByRule(basePrice * ratio, draft.rounding)
      } else row.value.lists[id] = row.old.lists[id] ?? null
    }
  }
}

const isEmpty = (value) => value === null || value === undefined || value === ''

/** التكلفة لها مصدر واحد: آخر وحدة كُتبت تكلفتها. foreign هي التكلفة الأجنبية إن كُتبت بها */
export function setCost(draft, row, value, foreign = null) {
  draft.rows.forEach((r) => (r.costInput = null))
  if (!isEmpty(value)) row.costInput = { value: Number(value), foreign }
  recalculate(draft)
}

export function setMargin(draft, row, value) {
  row.sale = isEmpty(value) ? null : { kind: 'margin', value: Number(value) }
  recalculate(draft)
}

/** تفريغ الخانة يعيدها إلى الحساب التلقائي */
export function setPrice(draft, row, key, value) {
  if (key === BASE_PRICE) {
    row.sale = isEmpty(value) ? null : { kind: 'price', value: Number(value) }
  } else if (isEmpty(value)) delete row.listInputs[key]
  else row.listInputs[key] = Number(value)
  recalculate(draft)
}

/**
 * سعر فئة كُتب خارج الجدول (تبويب الفئات): يثبت كما كُتب، ثم يتبع السعر الأساسي بنسبته الجديدة إذا تغير.
 * السعر الفارغ يعني أن الفئة لا تتبع السعر الأساسي
 */
export function syncListPrice(row, listId, price, discount = 0) {
  delete row.listInputs[listId]
  row.listBase[listId] = row.value.price
  if (isEmpty(price)) row.ratios[listId] = null
  else if (row.value.price > 0) row.ratios[listId] = Number(price) / row.value.price
  else row.ratios[listId] = 1 - (Number(discount) || 0) / 100
  row.old.lists[listId] = isEmpty(price) ? null : Number(price)
  row.value.lists[listId] = row.old.lists[listId]
}

/** كم تحتوي الوحدة من الوحدة الأصغر منها، وتفريغ الخانة يعيد المعامل المحفوظ */
export function setCount(draft, row, value) {
  const innerFactor = innerOf(draft, row)?.factor || 1
  const isTyped = positive(value) && roundTo(value * innerFactor, 4) > 0
  if (isTyped) row.count = Number(value)
  else row.count = row.isNew ? 1 : roundTo(row.oldFactor / innerFactor, 4)
  row.factor = isTyped || row.isNew ? roundTo(row.count * innerFactor, 4) : row.oldFactor
  updateOuterUnits(draft, row)
  recalculate(draft)
}

export function setInner(draft, row, innerId) {
  row.innerId = innerId
  setCount(draft, row, row.count)
}

export function setLinked(draft, linked) {
  draft.linked = linked
  recalculate(draft)
}

export function setRounding(draft, rounding) {
  draft.rounding = rounding
  recalculate(draft)
}

export const oldPriceOf = (row, key) => (key === BASE_PRICE ? row.old.price : row.old.lists[key])
export const priceOf = (row, key) => (key === BASE_PRICE ? row.value.price : row.value.lists[key])
export const isPriceTyped = (row, key) =>
  key === BASE_PRICE ? row.sale?.kind === 'price' : row.listInputs[key] !== undefined

export const isPriceChanged = (row, key) => differs(priceOf(row, key), oldPriceOf(row, key))
export const isCostChanged = (row) => differs(row.value.cost, row.old.cost, COST_EPSILON)

/**
 * هامش الربح الذي يُحفظ في بطاقة الصنف: ما كتبه المستخدم، وإلا هامش أكبر وحدة.
 * يعود فارغاً إذا لم يتغير شيء أو كان البيع بخسارة
 */
export function resolveMargin(draft) {
  const edited = draft.rows.some((row) => row.costInput || row.sale)
  if (!edited) return null
  const bySize = [...draft.rows].sort((a, b) => b.factor - a.factor)
  const typed = bySize.find((row) => row.sale?.kind === 'margin')
  const margin = typed ? typed.sale.value : bySize[0]?.value.margin
  if (isEmpty(margin) || margin < 0) return null
  return Math.min(MAX_MARGIN, roundTo(margin, 2))
}

const priceKeys = (draft) => [BASE_PRICE, ...draft.lists.map((list) => list.id)]

/** سعر مكتوب بصفر لا يُحفظ من نافذة التسعير */
export function findInvalidRow(draft) {
  return (
    draft.rows.find((row) =>
      priceKeys(draft).some((key) => isPriceChanged(row, key) && !positive(priceOf(row, key))),
    ) || null
  )
}

/**
 * التغييرات فقط، ومع كل قيمة ما يقابلها قبل التعديل ليكشف الخادم تعديل مستخدم آخر
 */
export function buildPayload(draft) {
  const prices = []
  const units = []

  for (const row of draft.rows) {
    for (const key of priceKeys(draft)) {
      if (!isPriceChanged(row, key)) continue
      prices.push({
        item_unit_id: row.id,
        price_list_id: key === BASE_PRICE ? null : key,
        old_price: oldPriceOf(row, key),
        price: priceOf(row, key),
      })
    }

    const unit = { item_unit_id: row.id }
    if (isCostChanged(row)) Object.assign(unit, { old_cost: row.old.cost, cost: row.value.cost })
    if (isFactorChanged(row)) {
      Object.assign(unit, { old_conversion_factor: row.oldFactor, conversion_factor: row.factor })
    }
    if (Object.keys(unit).length > 1) units.push(unit)
  }

  const payload = {}
  if (prices.length > 0) payload.prices = prices
  if (units.length > 0) payload.units = units
  const margin = resolveMargin(draft)
  if (margin !== null && differs(margin, draft.savedMargin)) payload.profit_margin = margin
  return payload
}

export const hasChanges = (draft) => Object.keys(buildPayload(draft)).length > 0

const ROUNDING_PREFERENCE_KEY = 'devstore_quick_price_rounding'

/** تفضيل التقريب يُحفظ في المتصفح، ويُستخدم للأصناف التي ليست لها قاعدة تقريب خاصة */
export function readRoundingPreference() {
  try {
    const saved = localStorage.getItem(ROUNDING_PREFERENCE_KEY)
    return ROUNDING_OPTIONS.some((option) => option.id === saved) ? saved : 'whole'
  } catch {
    return 'whole'
  }
}

export function saveRoundingPreference(rule) {
  if (!ROUNDING_OPTIONS.some((option) => option.id === rule)) return
  try {
    localStorage.setItem(ROUNDING_PREFERENCE_KEY, rule)
  } catch {
    // تجاهل أخطاء مساحة أو خصوصية المتصفح
  }
}

export const resolveRounding = (itemRule) =>
  itemRule && itemRule !== 'none' ? itemRule : readRoundingPreference()
