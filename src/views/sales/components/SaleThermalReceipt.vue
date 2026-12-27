<!--src/views/sales/components/SaleThermalReceipt.vue-->
<template>
  <div
    class="thermal-receipt bg-white text-black mx-auto font-sans leading-tight select-text"
    :class="isNarrow ? 'thermal-58mm' : 'thermal-80mm'"
    dir="rtl"
  >
    <!-- 1. ترويسة المنشأة (الاسم، العنوان، الهاتف، الرقم الضريبي) -->
    <div class="text-center border-b border-dashed border-black pb-2 mb-2 space-y-1">
      <!-- تُخفى حسب إعداد مخزن الفاتورة مع بقاء نوع المستند ظاهراً -->
      <template v-if="showHeader">
        <div v-if="logo" class="flex justify-center mb-1">
          <img
            :src="logo"
            alt="شعار المنشأة"
            :class="isNarrow ? 'max-h-10 max-w-[36mm]' : 'max-h-14 max-w-[50mm]'"
            class="w-auto object-contain grayscale contrast-125"
            onerror="this.style.display='none'"
          />
        </div>

        <h1 v-if="companyName" :class="isNarrow ? 'text-sm' : 'text-base'" class="font-black">
          {{ companyName }}
        </h1>

        <p v-if="companyAddress" class="text-[10px] font-bold">
          {{ companyAddress }}
        </p>

        <p v-if="showPhone && phonesText" class="text-[10px] font-mono font-bold" dir="ltr">
          {{ phonesText }}
        </p>

        <p v-if="showTaxNumber && companyTaxNumber" class="text-[10px] font-mono font-bold">
          الرقم الضريبي: {{ companyTaxNumber }}
        </p>
      </template>

      <div class="pt-0.5">
        <span
          class="inline-block border border-black px-2 py-0.5 text-[11px] font-black tracking-wide"
        >
          {{
            sale.invoice_type_lbl ||
            (sale.invoice_type === 'return' ? 'مرتجع مبيعات' : 'فاتورة مبيعات')
          }}
        </span>
      </div>
    </div>

    <!-- 2. بيانات الفاتورة والعميل والكاشير -->
    <div
      class="border-b border-dashed border-black pb-2 mb-2 space-y-1"
      :class="isNarrow ? 'text-[10px]' : 'text-[11px]'"
    >
      <div class="flex justify-between items-center gap-1">
        <span class="font-bold">رقم الفاتورة:</span>
        <span class="font-mono font-black" dir="ltr">
          {{ sale.invoice_number || (sale.id ? `#${sale.id}` : '-') }}
        </span>
      </div>

      <div class="flex justify-between items-center gap-1">
        <span class="font-bold">التاريخ:</span>
        <span class="font-mono font-bold" dir="ltr">{{ formattedDateTime }}</span>
      </div>

      <div class="flex justify-between items-start gap-1">
        <span class="font-bold shrink-0">العميل:</span>
        <span class="font-bold text-left break-words">
          {{ customerDisplayName }}
        </span>
      </div>

      <div v-if="cashierName" class="flex justify-between items-center gap-1">
        <span class="font-bold">الكاشير:</span>
        <span class="font-bold">{{ cashierName }}</span>
      </div>

      <div class="flex justify-between items-center gap-1">
        <span class="font-bold">الدفع:</span>
        <span class="font-bold">{{ paymentLabel }}</span>
      </div>
    </div>

    <!-- 3. جدول الأصناف المباعة (مُحسّن لورق الرول بدون قص أفقي) -->
    <div class="border-b border-dashed border-black pb-2 mb-2">
      <table class="w-full border-collapse text-right" :class="isNarrow ? 'text-[9.5px]' : 'text-[11px]'">
        <thead>
          <tr class="border-b border-black font-black">
            <th class="py-1 pl-1 text-right">الصنف</th>
            <th class="py-1 px-0.5 text-center whitespace-nowrap">الكمية</th>
            <th class="py-1 px-0.5 text-center whitespace-nowrap">السعر</th>
            <th class="py-1 pr-1 text-left whitespace-nowrap">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, idx) in items"
            :key="item.id || idx"
            class="border-b border-dotted border-black/50 last:border-b-0 align-top"
          >
            <td class="py-1 pl-1 font-bold break-words">
              <div>{{ printedItemName(item) }}</div>
              <div v-if="item.unit_name" class="text-[8.5px] font-semibold">
                ({{ item.unit_name }})
              </div>
            </td>
            <td class="py-1 px-0.5 text-center font-mono font-black whitespace-nowrap" dir="ltr">
              {{ formatQuantity(item.quantity) }}
            </td>
            <td class="py-1 px-0.5 text-center font-mono font-semibold whitespace-nowrap" dir="ltr">
              {{ formatMoney(item.unit_price) }}
            </td>
            <td class="py-1 pr-1 text-left font-mono font-black whitespace-nowrap" dir="ltr">
              {{ formatMoney(item.grand_total ?? item.subtotal) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 4. الإجماليات وتفاصيل السداد -->
    <div
      class="border-b border-dashed border-black pb-2 mb-2 space-y-1"
      :class="isNarrow ? 'text-[10px]' : 'text-[11px]'"
    >
      <div class="flex justify-between items-center">
        <span class="font-bold">عدد البنود:</span>
        <span class="font-mono font-bold">{{ items.length }}</span>
      </div>

      <div
        v-if="Number(sale.discount_amount) > 0 || Number(sale.tax_amount) > 0"
        class="flex justify-between items-center"
      >
        <span class="font-bold">المجموع الفرعي:</span>
        <span class="font-mono font-bold" dir="ltr">{{ formatMoney(sale.subtotal || 0) }}</span>
      </div>

      <div v-if="Number(sale.discount_amount) > 0" class="flex justify-between items-center">
        <span class="font-bold">الخصم:</span>
        <span class="font-mono font-bold" dir="ltr">-{{ formatMoney(sale.discount_amount) }}</span>
      </div>

      <div v-if="Number(sale.tax_amount) > 0" class="flex justify-between items-center">
        <span class="font-bold">الضريبة:</span>
        <span class="font-mono font-bold" dir="ltr">{{ formatMoney(sale.tax_amount) }}</span>
      </div>

      <div
        class="flex justify-between items-center border-t border-black pt-1.5 mt-1"
        :class="isNarrow ? 'text-xs' : 'text-sm'"
      >
        <span class="font-black">الإجمالي النهائي:</span>
        <span class="font-mono font-black" dir="ltr">
          {{ formatMoney(sale.grand_total || 0) }}
        </span>
      </div>

      <template v-if="hasSplitDetails">
        <div v-if="cashAmount > 0" class="flex justify-between items-center text-[9.5px] pt-0.5">
          <span class="font-bold">المدفوع نقداً:</span>
          <span class="font-mono font-bold" dir="ltr">{{ formatMoney(cashAmount) }}</span>
        </div>
        <div v-if="bankAmount > 0" class="flex justify-between items-center text-[9.5px]">
          <span class="font-bold">المدفوع بنكياً:</span>
          <span class="font-mono font-bold" dir="ltr">{{ formatMoney(bankAmount) }}</span>
        </div>
        <div v-if="remainingAmount > 0" class="flex justify-between items-center text-[9.5px]">
          <span class="font-bold">المتبقي (آجل):</span>
          <span class="font-mono font-bold" dir="ltr">{{ formatMoney(remainingAmount) }}</span>
        </div>
      </template>
    </div>

    <!-- 5. الملاحظات وتذييل الفاتورة -->
    <div v-if="sale.notes" class="border-b border-dashed border-black pb-1.5 mb-1.5 text-[9.5px]">
      <span class="font-black">ملاحظات: </span>
      <span class="font-medium break-words">{{ sale.notes }}</span>
    </div>

    <div class="text-center text-[9.5px] font-bold space-y-1 pt-0.5">
      <p v-if="footerText" class="leading-snug break-words">{{ footerText }}</p>
      <p class="text-[9px] font-mono">*** شكراً لزيارتكم ***</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  sale: { type: Object, required: true },
  width: { type: [String, Number], default: '80mm' },
  logo: { type: String, default: '' },
  companyName: { type: String, default: '' },
  companyPhones: { type: Array, default: () => [] },
  companyAddress: { type: String, default: '' },
  companyTaxNumber: { type: String, default: '' },
  footerText: { type: String, default: '' },
  showPhone: { type: Boolean, default: true },
  showTaxNumber: { type: Boolean, default: false },
})

const isNarrow = computed(() => {
  const raw = String(props.width ?? '80').replace(/[^0-9]/g, '')
  return raw === '58' || raw === '57'
})

const items = computed(() => (Array.isArray(props.sale?.items) ? props.sale.items : []))

const showHeader = computed(() => props.sale?.store_thermal_header_enabled !== false)

// في الفاتورة بالباركود لا يُطبع اسم الصنف أبداً، حتى لو لم يُسجل له كود
const printedItemName = (item) =>
  props.sale?.print_item_codes
    ? item.print_code || `صنف ${item.item_id}`
    : item.item_name || item.name || '-'

const phonesText = computed(() => {
  if (!Array.isArray(props.companyPhones) || props.companyPhones.length === 0) return ''
  return props.companyPhones.filter(Boolean).join(' / ')
})

const customerDisplayName = computed(() => {
  const baseName =
    props.sale?.customer_name || props.sale?.customer?.name || 'عميل عام / مباشر'
  const extra = props.sale?.customer_name_text
    ? String(props.sale.customer_name_text).trim()
    : ''
  return extra ? `${baseName} : ${extra}` : baseName
})

const cashierName = computed(() => props.sale?.user_name || props.sale?.user?.name || '')

const formattedDateTime = computed(() => {
  const raw = props.sale?.created_at || props.sale?.invoice_date
  if (!raw) return '-'
  const str = String(raw)
  if (str.includes('T')) {
    return str.replace('T', ' ').substring(0, 16)
  }
  return str.length > 16 ? str.substring(0, 16) : str
})

const cashAmount = computed(() => Number(props.sale?.cash_amount ?? 0) || 0)
const bankAmount = computed(() => Number(props.sale?.bank_amount ?? 0) || 0)
const remainingAmount = computed(() => {
  if (props.sale?.remaining_amount !== undefined && props.sale?.remaining_amount !== null) {
    return Math.max(0, Number(props.sale.remaining_amount) || 0)
  }
  const total = Number(props.sale?.grand_total ?? 0) || 0
  return Math.max(0, Number((total - cashAmount.value - bankAmount.value).toFixed(2)))
})

const hasSplitDetails = computed(() => {
  if (props.sale?.invoice_type === 'return') return false
  const channels = [cashAmount.value > 0, bankAmount.value > 0, remainingAmount.value > 0].filter(
    Boolean,
  ).length
  return channels > 1 || remainingAmount.value > 0
})

const paymentLabel = computed(() => {
  if (props.sale?.payment_summary_lbl) return props.sale.payment_summary_lbl
  if (props.sale?.payment_type_lbl) return props.sale.payment_type_lbl

  const parts = []
  if (cashAmount.value > 0) parts.push('نقدي')
  if (bankAmount.value > 0) parts.push('بنكي')
  if (remainingAmount.value > 0) parts.push('آجل')
  if (parts.length > 0) return parts.join(' + ')

  switch (props.sale?.payment_type) {
    case 'cash':
      return 'نقدي'
    case 'card':
      return 'بنكي / شبكة'
    case 'credit':
      return 'آجل / ذمم'
    default:
      return '-'
  }
})

const formatQuantity = (value) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0'
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  })
}

const formatMoney = (value) => {
  const num = Number(value)
  if (!Number.isFinite(num)) return '0'
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
}
</script>

<style scoped>
.thermal-80mm {
  width: 74mm;
  max-width: 100%;
  padding: 2mm 2.5mm;
}

.thermal-58mm {
  width: 52mm;
  max-width: 100%;
  padding: 1.5mm 2mm;
}

@media print {
  .thermal-80mm {
    width: 74mm !important;
    max-width: 100% !important;
    margin: 0 auto !important;
    padding: 1.5mm 2mm !important;
    box-shadow: none !important;
    border: none !important;
  }

  .thermal-58mm {
    width: 52mm !important;
    max-width: 100% !important;
    margin: 0 auto !important;
    padding: 1mm 1.5mm !important;
    box-shadow: none !important;
    border: none !important;
  }
}
</style>
