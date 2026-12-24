// تحويل المبالغ إلى كلمات عربية لطباعتها على الفواتير

const ONES = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
]

const TENS = [
  '',
  '',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
]

const HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
]

// صيغ المعدود: [مفرد، مثنى، جمع 3-10، تمييز 11-99]
const SCALES = [
  null,
  ['ألف', 'ألفان', 'آلاف', 'ألفاً'],
  ['مليون', 'مليونان', 'ملايين', 'مليوناً'],
  ['مليار', 'ملياران', 'مليارات', 'ملياراً'],
  ['تريليون', 'تريليونان', 'تريليونات', 'تريليوناً'],
]
const POUND = ['جنيه', 'جنيهان', 'جنيهات', 'جنيهاً']
const PIASTRE = ['قرش', 'قرشان', 'قروش', 'قرشاً']

const underThousand = (number) => {
  const parts = []
  const rest = number % 100

  if (number >= 100) parts.push(HUNDREDS[Math.floor(number / 100)])
  if (rest > 0 && rest < 20) {
    parts.push(ONES[rest])
  } else if (rest >= 20) {
    if (rest % 10) parts.push(ONES[rest % 10])
    parts.push(TENS[Math.floor(rest / 10)])
  }

  return parts.join(' و')
}

// صيغة الإضافة قبل المعدود: يُحذف التنوين ونون المثنى (أحد عشر ألف جنيه، مائتا جنيه)
const toConstructForm = (words) =>
  words.replace(/اً$/, '').replace(/(مائت|ألف|مليون|مليار|تريليون)ان$/, '$1ا')

const countNoun = (number, words, [singular, dual, plural, accusative]) => {
  if (number === 1) return singular
  if (number === 2) return dual

  const rest = number % 100
  let noun = singular
  if (rest >= 3 && rest <= 10) noun = plural
  else if (rest >= 11) noun = accusative

  return `${toConstructForm(words)} ${noun}`
}

const integerToWords = (number) => {
  const groups = []
  let remaining = number

  for (let scale = 0; remaining > 0; scale++) {
    const group = remaining % 1000
    if (group > 0) {
      const words = underThousand(group)
      groups.unshift(scale === 0 ? words : countNoun(group, words, SCALES[scale]))
    }
    remaining = Math.floor(remaining / 1000)
  }

  return groups.join(' و')
}

const amountPart = (number, noun) =>
  number === 1 ? `${noun[0]} واحد` : countNoun(number, integerToWords(number), noun)

const MAX_AMOUNT = 1e13

/**
 * مثال: 435500 => "فقط أربعمائة وخمسة وثلاثون ألفاً وخمسمائة جنيه لا غير"
 * تُعاد سلسلة فارغة للقيم غير الرقمية أو الخارجة عن النطاق المدعوم.
 */
export function amountToArabicWords(value) {
  const amount = Math.abs(Number(value))
  if (!Number.isFinite(amount) || amount >= MAX_AMOUNT) return ''

  const totalPiastres = Math.round(amount * 100)
  if (totalPiastres === 0) return 'صفر جنيه'

  const pounds = Math.floor(totalPiastres / 100)
  const piastres = totalPiastres % 100
  const parts = []
  if (pounds > 0) parts.push(amountPart(pounds, POUND))
  if (piastres > 0) parts.push(amountPart(piastres, PIASTRE))

  return `فقط ${parts.join(' و')} لا غير`
}
