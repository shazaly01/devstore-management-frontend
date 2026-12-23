// src/utils/whatsapp.js
// مشاركة روابط الفواتير عبر واتساب من الجوال: تنسيق رقم العميل بالصيغة الدولية (افتراضياً السودان 249)
// مع بدائل عند غياب الرقم: قائمة المشاركة في الجوال، ثم نسخ الرابط.

/**
 * تنسيق الرقم بصيغة واتساب الدولية (بدون + أو أصفار بادئة)
 * @returns {{ valid: true, phone: string } | { valid: false, reason: string }}
 */
export const parseSudanPhoneForWhatsApp = (rawPhone) => {
  if (!rawPhone) return { valid: false, reason: 'empty' }

  let clean = rawPhone.toString().replace(/[^0-9]/g, '')
  if (!clean) return { valid: false, reason: 'empty' }

  // إزالة الأصفار الدولية 00249
  if (clean.startsWith('00249')) {
    clean = clean.substring(2)
  }

  // الصيغة المحلية المعتادة: 09 أو 01 بعشرة أرقام
  if ((clean.startsWith('09') || clean.startsWith('01')) && clean.length === 10) {
    return { valid: true, phone: '249' + clean.substring(1) }
  }

  // تسعة أرقام تبدأ بـ 9 أو 1 مباشرة
  if ((clean.startsWith('9') || clean.startsWith('1')) && clean.length === 9) {
    return { valid: true, phone: '249' + clean }
  }

  // مسجل بالمفتاح الدولي 249 ومكون من 12 رقماً
  if (
    clean.startsWith('249') &&
    clean.length === 12 &&
    (clean.startsWith('2499') || clean.startsWith('2491'))
  ) {
    return { valid: true, phone: clean }
  }

  // أي رقم دولي مكتمل بدون أصفار بادئة (10 إلى 15 رقماً)
  if (clean.length >= 10 && clean.length <= 15 && !clean.startsWith('0')) {
    return { valid: true, phone: clean }
  }

  return { valid: false, reason: 'invalid_format' }
}

/**
 * نص رسالة الفاتورة للعميل
 */
export const buildInvoiceMessage = ({ customerName, invoiceNumber, url }) =>
  `مرحباً ${customerName || 'عميلنا العزيز'}،\n` +
  `شكراً لتعاملكم معنا. تفضل رابط استعراض وتحميل الفاتورة رقم (${invoiceNumber}):\n${url}`

/**
 * مشاركة رسالة: محادثة واتساب مباشرة مع العميل إن كان رقمه صالحاً،
 * وإلا قائمة المشاركة في الجوال (لاختيار جهة الاتصال)، وإلا نسخ النص.
 * @returns {Promise<'whatsapp'|'shared'|'copied'|'cancelled'|'failed'>}
 */
export async function shareTextToCustomer({ phone, text, title }) {
  const parsed = parseSudanPhoneForWhatsApp(phone)
  if (parsed.valid) {
    // wa.me يفتح تطبيق واتساب في الجوال وواتساب ويب في الكمبيوتر
    window.open(`https://wa.me/${parsed.phone}?text=${encodeURIComponent(text)}`, '_blank')
    return 'whatsapp'
  }

  if (navigator.share) {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled'
    }
  }

  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
