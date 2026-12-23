// src/utils/numberInput.js
// إدخال الأرقام من لوحات مفاتيح الجوال: تحويل الأرقام العربية-الهندية والفاصلة العربية لأرقام قياسية

export const normalizeDigits = (value) =>
  String(value ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫,]/g, '.')
    .replace(/[^\d.]/g, '')

// قراءة رقم موجب من نص الإدخال مع التقريب لعدد منازل محدد (0 عند الإدخال غير الصالح)
export const parseDecimalInput = (value, decimals = 2) => {
  const parsed = Number.parseFloat(normalizeDigits(value))
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  const factor = 10 ** decimals
  return Math.round(parsed * factor) / factor
}
