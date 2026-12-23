// src/utils/payrollDistribution.js
// توزيع مبلغ متاح للصرف على الموظفين نسبياً حسب المستحق لكل منهم (رصيده الحالي)

const toCents = (value) => Math.max(0, Math.round((Number(value) || 0) * 100))

/**
 * توزيع المبلغ المتاح على الأسطر:
 * - السطر المثبّت يدوياً (pinned رقم) يأخذ مبلغه كما هو ويُطرح من المتاح أولاً.
 * - الباقي يوزَّع على الأسطر غير المثبتة بنسبة مستحق كل منها (cap) دون تجاوزه أبداً.
 * - المبالغ بجنيهات صحيحة لتسهيل العد النقدي (طريقة أكبر كسر متبقٍّ)، وكسور القروش في المتاح
 *   تذهب لصاحب أكبر متبقٍّ، فيطابق المجموع المتاح بالضبط ما دام لا يتجاوز المستحقات.
 * - إذا كان المتاح أكبر من المستحقات يأخذ كل سطر مستحقه كاملاً ويبقى الفائض بدون توزيع.
 *
 * @param {{ total: number, lines: Array<{ id: number|string, cap: number, pinned?: number|null }> }} params
 * @returns {Record<string, number>} المبلغ لكل سطر حسب id
 */
export function distributeByEntitlement({ total, lines }) {
  const amounts = {}
  const free = []
  let pinnedCents = 0

  for (const line of lines) {
    if (line.pinned !== null && line.pinned !== undefined) {
      const pinned = toCents(line.pinned)
      amounts[line.id] = pinned / 100
      pinnedCents += pinned
    } else {
      free.push({ id: line.id, cap: toCents(line.cap) })
    }
  }

  const pool = Math.max(0, toCents(total) - pinnedCents)
  const capSum = free.reduce((sum, line) => sum + line.cap, 0)

  // المتاح يغطي المستحقات كلها
  if (pool >= capSum) {
    free.forEach((line) => (amounts[line.id] = line.cap / 100))
    return amounts
  }

  // الحصة النسبية بالجنيه مقرّبة لأسفل (هامش صغير يمنع أن يتجاوز مجموع الحصص المتاح بسبب كسور الحساب)
  const rows = free.map((line) => {
    const share = ((line.cap / capSum) * pool) / 100
    const capUnits = Math.floor(line.cap / 100)
    const units = Math.min(Math.max(0, Math.floor(share - 1e-7)), capUnits)

    return { ...line, units, capUnits, fraction: share - units }
  })

  // توزيع الجنيهات المتبقية واحداً واحداً على أكبر الكسور، دون تجاوز مستحق أي سطر
  let leftoverUnits = Math.floor(pool / 100) - rows.reduce((sum, row) => sum + row.units, 0)
  const byFraction = [...rows].sort((a, b) => b.fraction - a.fraction || b.cap - a.cap)

  while (leftoverUnits > 0) {
    let progressed = false

    for (const row of byFraction) {
      if (leftoverUnits <= 0) break
      if (row.units + 1 <= row.capUnits) {
        row.units += 1
        leftoverUnits -= 1
        progressed = true
      }
    }

    if (!progressed) break
  }

  // ما تبقى (كسور القروش أو جنيهات لم تجد مكاناً) يذهب لأصحاب أكبر متبقٍّ حتى ينفد
  let residualCents = pool - rows.reduce((sum, row) => sum + row.units * 100, 0)
  const byHeadroom = [...rows].sort((a, b) => b.cap - b.units * 100 - (a.cap - a.units * 100))
  const extraCents = {}

  for (const row of byHeadroom) {
    if (residualCents <= 0) break
    const take = Math.min(residualCents, row.cap - row.units * 100)
    extraCents[row.id] = take
    residualCents -= take
  }

  rows.forEach((row) => (amounts[row.id] = (row.units * 100 + (extraCents[row.id] || 0)) / 100))

  return amounts
}
