// src/composables/useItemFormPricing.js
// تسعير شاشة الصنف الكاملة بنفس محرك نافذة التسعير السريع:
// مسودة موازية لـ form.units بالترتيب نفسه، وكل تعديل يُكتب فوراً في النموذج
import { computed, ref, watch } from 'vue'
import { useCurrencyStore } from '@/stores/currencyStore'
import { useItemStore } from '@/stores/itemStore'
import { useUnitStore } from '@/stores/unitStore'
import { isUnpricedCategory } from '@/utils/priceCategories'
import {
  createDraft,
  createRow,
  innerChoices,
  isCostChanged,
  resolveMargin,
  resolveRounding,
  setCost,
  setInner,
  setRounding,
  syncListPrice,
} from '@/utils/quickPrices'

const roundTo = (value, digits) => Number(Number(value).toFixed(digits))

const currencyRate = (currency) =>
  Number(
    currency?.latest_exchange_rate?.rate ||
      currency?.latestExchangeRate?.rate ||
      currency?.exchange_rate ||
      currency?.rate ||
      0,
  )

export function useItemFormPricing(form) {
  const currencyStore = useCurrencyStore()
  const itemStore = useItemStore()
  const unitStore = useUnitStore()

  const draft = ref(createDraft())
  const customRate = ref(null) // يبقى بين الأصناف لتسهيل إدخال الصنف التالي
  let nextRowId = 1
  let written = null // آخر حالة كتبها الجدول في النموذج، وما خالفها تعديل من خارجه

  const currency = computed(
    () => currencyStore.currencies.find((c) => c.id === form.purchase_currency_id) || null,
  )
  const isRateMissing = computed(
    () => Boolean(currency.value) && !(currencyRate(currency.value) > 0),
  )
  const exchangeRate = computed(() =>
    customRate.value > 0 ? customRate.value : currencyRate(currency.value) || 1,
  )

  const unitName = (unit, index) =>
    unitStore.units.find((u) => u.id === unit.unit_id)?.name ||
    (index === 0 ? 'الوحدة الأساسية' : `وحدة إضافية #${index}`)

  const listPriceOf = (price) => (isUnpricedCategory(price) ? null : Number(price.price) || 0)
  const discountRatio = (price) =>
    isUnpricedCategory(price) ? null : 1 - (Number(price.discount_percentage) || 0) / 100

  const snapshot = () =>
    form.units.map((unit) => ({
      core: [Number(unit.conversion_factor), Number(unit.cost), Number(unit.price)].join('|'),
      lists: Object.fromEntries(
        (unit.prices || []).map((p) => [
          p.price_list_id,
          `${listPriceOf(p)}|${Number(p.discount_percentage) || 0}`,
        ]),
      ),
    }))

  const toRow = (unit, index, isNew = false) => ({
    ...createRow({
      id: nextRowId++,
      name: unitName(unit, index),
      factor: unit.conversion_factor,
      isBase: index === 0,
      isNew,
      isUsed: Boolean(unit.is_used),
      cost: unit.cost,
      price: unit.price,
      lists: Object.fromEntries(
        (unit.prices || []).map((p) => [
          p.price_list_id,
          { price: listPriceOf(p), ratio: discountRatio(p) },
        ]),
      ),
    }),
    foreignCost: unit.foreign_cost ?? null, // التكلفة الأجنبية المحفوظة، تبقى ما لم تتغير التكلفة
  })

  const reset = () => {
    const lists = new Map()
    for (const unit of form.units) {
      for (const p of unit.prices || []) lists.set(Number(p.price_list_id), p.price_list_name)
    }
    draft.value = createDraft({
      rows: form.units.map((unit, index) => toRow(unit, index)),
      lists: [...lists].map(([id, name]) => ({ id, name })),
      rounding: resolveRounding(form.rounding_rule, form.units.length),
      savedMargin: form.profit_margin,
      followsMargin: form.pricing_policy === 'auto_indexed',
    })
    written = snapshot()
  }

  const foreignCostOf = (row) => {
    if (!currency.value) return null
    const source = draft.value.rows.find((r) => r.costInput)
    if (source && source.costInput.foreign !== null) {
      return roundTo((source.costInput.foreign * row.factor) / source.factor, 4)
    }
    if (!isCostChanged(row) && row.foreignCost !== null) return row.foreignCost
    return roundTo(row.value.cost / exchangeRate.value, 4)
  }

  const writeBack = () => {
    form.units = form.units.map((unit, index) => {
      const row = draft.value.rows[index]
      return {
        ...unit,
        conversion_factor: row.factor,
        cost: row.value.cost,
        foreign_cost: foreignCostOf(row),
        price: row.value.price,
        prices: (unit.prices || []).map((p) =>
          isUnpricedCategory(p) ? p : { ...p, price: row.value.lists[p.price_list_id] ?? p.price },
        ),
      }
    })
    form.profit_margin = resolveMargin(draft.value) ?? draft.value.savedMargin
    written = snapshot()
  }

  const setForeignCost = (row, value) => {
    const isEmpty = value === null || value === undefined
    const cost = isEmpty ? null : roundTo(value * exchangeRate.value, 4)
    setCost(draft.value, row, cost, isEmpty ? null : Number(value))
  }

  /** تغيير سعر الصرف يعيد حساب التكلفة المحلية من التكلفة الأجنبية كما هي */
  const setExchangeRate = (value) => {
    const rows = draft.value.rows
    const source =
      rows.find((row) => row.costInput) || [...rows].sort((a, b) => b.factor - a.factor)[0]
    const foreignCost = source ? foreignCostOf(source) : 0
    customRate.value = Number(value) > 0 ? Number(value) : 1
    if (!(foreignCost > 0)) return
    setForeignCost(source, foreignCost)
    writeBack()
  }

  /** تغيير العملة لا يغيّر التكلفة المحلية، وتُشتق منها التكلفة الأجنبية */
  const setCurrency = (currencyId) => {
    form.purchase_currency_id = currencyId
    customRate.value = null
    for (const row of draft.value.rows) {
      row.foreignCost = null
      if (row.costInput) row.costInput.foreign = null
    }
    writeBack()
  }

  const addUnit = () => {
    const base = form.units[0]
    const unit = {
      unit_id: null,
      conversion_factor: 1,
      cost: 0,
      foreign_cost: null,
      price: 0,
      barcodes: [],
      // الوحدة الجديدة ترث نسب فئات الوحدة الأساسية، وتُحسب أسعارها منها
      prices: itemStore.priceLists.map((list) => {
        const saved = (base?.prices || []).find((p) => Number(p.price_list_id) === Number(list.id))
        return {
          price_list_id: list.id,
          price_list_name: list.name,
          discount_percentage: Number(saved?.discount_percentage) || 0,
          price: saved && isUnpricedCategory(saved) ? null : 0,
          ...(saved?.is_missing ? { is_missing: true } : {}),
        }
      }),
    }
    form.units = [...form.units, unit]
    draft.value.rows.push(toRow(unit, form.units.length - 1, true))
    draft.value.rounding = resolveRounding(form.rounding_rule, form.units.length)
    // الأقرب أن الوحدة المضافة أكبر من الموجود، ويغيّر المستخدم ما بداخلها إن أضافها في الوسط
    const row = draft.value.rows.at(-1)
    const choices = innerChoices(draft.value, row)
    // وحدة أُضيفت قبلها ولم يُكتب عددها بعد تساوي ما بداخلها، فتُقدَّم الأحدث عند التساوي
    const largest = choices.filter((choice) => choice.factor === choices[0].factor).at(-1)
    setInner(draft.value, row, largest?.id ?? null)
    writeBack()
  }

  const removeUnit = (index) => {
    form.units = form.units.filter((_, i) => i !== index)
    reset()
  }

  // الأسماء تصل بعد جلب الوحدات أو عند اختيار وحدة السطر
  watch(
    () => form.units.map(unitName),
    (names) => draft.value.rows.forEach((row, index) => (row.name = names[index] ?? row.name)),
  )

  watch(
    () => form.rounding_rule,
    (rule) => {
      setRounding(draft.value, resolveRounding(rule, form.units.length))
      if (draft.value.rows.some((row) => row.costInput || row.sale)) writeBack()
    },
  )

  watch(
    () => form.pricing_policy,
    (policy) => (draft.value.followsMargin = policy === 'auto_indexed'),
  )

  // تعديل من خارج الجدول: أسعار الفئات من تبويبها تُزامن في مكانها، وغير ذلك (تحميل صنف مثلاً) يبدأ مسودة جديدة
  watch(
    () => form.units,
    () => {
      const current = snapshot()
      const sameUnits =
        written?.length === current.length && current.every((u, i) => u.core === written[i].core)
      if (!sameUnits) return reset()

      current.forEach(({ lists }, index) => {
        for (const p of form.units[index].prices || []) {
          if (lists[p.price_list_id] === written[index].lists[p.price_list_id]) continue
          const row = draft.value.rows[index]
          syncListPrice(row, p.price_list_id, listPriceOf(p), p.discount_percentage)
        }
      })
      written = current
    },
  )

  reset()

  return {
    draft,
    currency,
    exchangeRate,
    isRateMissing,
    customRate,
    foreignCostOf,
    setForeignCost,
    setExchangeRate,
    setCurrency,
    addUnit,
    removeUnit,
    writeBack,
    reset,
  }
}
