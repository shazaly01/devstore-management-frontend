<!--src/views/sales/components/SaleBorderedInvoice.vue-->
<!-- قالب الفاتورة المؤطرة: الشكل فقط هنا، وكل النصوص والألوان والشعار من إعدادات المنشأة -->
<template>
  <div class="bordered-sheet font-sans" :class="`sheet-${size}`" :style="sheetColors" dir="rtl">
    <!-- 1. الترويسة -->
    <div class="card card-head">
      <img v-if="logo && !logoFailed" :src="logo" alt="" class="logo" @error="logoFailed = true" />
      <h1 v-if="companyName" class="company-name">{{ companyName }}</h1>
      <p v-if="settingStore.printBusinessActivity" class="font-bold">
        {{ settingStore.printBusinessActivity }}
      </p>
      <div v-if="settingStore.companyAddress || settingStore.printManagerLine" class="line">
        <span>{{ settingStore.companyAddress }}</span>
        <span>{{ settingStore.printManagerLine }}</span>
      </div>
    </div>

    <div class="title-pill">{{ title }}</div>

    <div class="line contact-line">
      <span>{{ settingStore.printPaymentLine }}</span>
      <bdi dir="ltr">{{ phones }}</bdi>
    </div>

    <!-- 2. بيانات الفاتورة -->
    <div class="card card-body">
      <div class="meta">
        <div class="line">
          <span>
            التاريخ : <bdi dir="ltr">{{ invoiceDate }}</bdi>
          </span>
          <span>
            رقم الفاتورة : <bdi>{{ sale.invoice_number || (sale.id ? `#${sale.id}` : '-') }}</bdi>
          </span>
        </div>
        <p>العميل : {{ customerName }}</p>
        <p v-if="sale.notes">ملاحظات : {{ sale.notes }}</p>
      </div>

      <!-- 3. الأصناف -->
      <table class="grid-table">
        <thead>
          <tr>
            <th class="col-amount">المبلغ</th>
            <th class="col-quantity">الكمية</th>
            <th>الصنف</th>
            <th class="col-price">سعر الوحدة</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in items" :key="item.id || index">
            <td dir="ltr">{{ formatNumber(item.grand_total || item.subtotal) }}</td>
            <td dir="ltr">{{ formatNumber(item.quantity) }}</td>
            <td class="cell-text">
              {{ item.item_name || item.name || '-' }}
              <template v-if="unitName(item)">({{ unitName(item) }})</template>
            </td>
            <td dir="ltr">{{ formatNumber(item.unit_price) }}</td>
          </tr>
        </tbody>
      </table>

      <!-- سطور فارغة تملأ المتبقي من الصفحة بالتساوي ولا تحجز أي ارتفاع عند امتلائها -->
      <div class="blank-area" aria-hidden="true">
        <div class="blank-rows">
          <div v-for="row in BLANK_ROWS" :key="row" class="blank-row">
            <span class="col-amount"></span>
            <span class="col-quantity"></span>
            <span class="blank-item"></span>
            <span class="col-price"></span>
          </div>
        </div>
      </div>

      <!-- 4. الإجماليات والأقساط والتوقيع (كتلة لا تنقسم بين صفحتين) -->
      <div class="closing">
        <table class="grid-table totals">
          <tbody>
            <tr v-for="row in adjustmentRows" :key="row.label">
              <td class="col-amount" dir="ltr">{{ row.value }}</td>
              <td class="cell-text">{{ row.label }}</td>
            </tr>
            <tr>
              <td class="col-amount grand-total" dir="ltr">{{ formatNumber(sale.grand_total) }}</td>
              <td class="cell-text">
                {{ totalInWords ? `الجملة كتابة : ${totalInWords}` : 'الجملة' }}
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="installments.length > 0" class="installments">
          <p class="installments-title">جدول الالتزام بالسداد (دفعات الاستحقاق)</p>
          <table class="grid-table">
            <thead>
              <tr>
                <th>الدفعة</th>
                <th>تاريخ الاستحقاق</th>
                <th>المبلغ المستحق</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(inst, index) in installments" :key="inst.id || index">
                <td>{{ inst.label || `Pay ${index + 1}` }}</td>
                <td dir="ltr">{{ dateOnly(inst.due_date) }}</td>
                <td dir="ltr">{{ formatNumber(inst.amount) }}</td>
                <td>{{ INSTALLMENT_STATUS_LABELS[inst.status] || 'مجدول' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p class="signature">الموظف</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useSettingStore } from '@/stores/settingStore'
import { amountToArabicWords } from '@/utils/amountToArabicWords'

const props = defineProps({
  sale: { type: Object, required: true },
  // a4 / a5 بارتفاع صفحة كاملة، أو preview للمعاينة الداخلية بعرض A5 وارتفاع أقصر
  size: { type: String, default: 'a4' },
})

const settingStore = useSettingStore()

const BLANK_ROWS = 40
const INSTALLMENT_STATUS_LABELS = { paid: 'مسدد', partial: 'مسدد جزئياً' }

// لا يُستخدم هنا شعار النظام الافتراضي: من لم يرفع شعاراً تظهر ترويسته بالاسم فقط
const logo = computed(() => settingStore.companyLogoUrl)
const logoFailed = ref(false)
watch(logo, () => {
  logoFailed.value = false
})

const companyName = computed(
  () => settingStore.companyName || import.meta.env.VITE_COMPANY_NAME || '',
)
const phones = computed(() =>
  settingStore.printShowPhone ? settingStore.companyPhones.filter(Boolean).join(' / ') : '',
)

// لون نص مقروء فوق أي لون يختاره المستخدم من الضبط
const readableTextOn = (hexColor) => {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hexColor.slice(start, start + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 >= 140 ? 'black' : 'white'
}

const sheetColors = computed(() => ({
  '--sheet-primary': settingStore.printPrimaryColor,
  '--sheet-on-primary': readableTextOn(settingStore.printPrimaryColor),
  '--sheet-secondary': settingStore.printSecondaryColor,
  '--sheet-on-secondary': readableTextOn(settingStore.printSecondaryColor),
}))

const title = computed(
  () =>
    props.sale.invoice_type_lbl ||
    (props.sale.invoice_type === 'return' ? 'مردودات مبيعات' : 'فاتورة مبيعات'),
)

const dateOnly = (value) => String(value || '').substring(0, 10) || '-'
const invoiceDate = computed(() => dateOnly(props.sale.invoice_date))

const customerName = computed(() => {
  const name = props.sale.customer_name || props.sale.customer?.name || 'عميل عام / مباشر'
  const extra = String(props.sale.customer_name_text || '').trim()
  return extra && extra !== name ? `${name} : ${extra}` : name
})

const items = computed(() => (Array.isArray(props.sale.items) ? props.sale.items : []))

const unitName = (item) => {
  if (item.unit_name) return item.unit_name
  const unit = item.available_units?.find((u) => u.id === item.item_unit_id)
  return unit?.unit_name || unit?.name || ''
}

const formatNumber = (value) => {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0'
  return number.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

// المجموع الفرعي والخصم والضريبة تظهر فقط عند وجود خصم أو ضريبة
const adjustmentRows = computed(() => {
  const discount = Number(props.sale.discount_amount) || 0
  const tax = Number(props.sale.tax_amount) || 0
  if (discount <= 0 && tax <= 0) return []

  const rows = [{ label: 'المجموع الفرعي', value: formatNumber(props.sale.subtotal) }]
  if (discount > 0) rows.push({ label: 'الخصم', value: `-${formatNumber(discount)}` })
  if (tax > 0) rows.push({ label: 'الضريبة', value: formatNumber(tax) })
  return rows
})

const totalInWords = computed(() =>
  settingStore.printAmountInWords ? amountToArabicWords(props.sale.grand_total) : '',
)

const installments = computed(() => {
  if (props.sale.invoice_type === 'return' || !Array.isArray(props.sale.installments)) return []
  return props.sale.installments.filter((inst) => inst.status !== 'cancelled')
})
</script>

<style scoped>
.bordered-sheet {
  --blank-row-height: 22px;
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 2.5mm;
  font-size: 11px;
  line-height: 1.5;
  color: black;
  background: var(--sheet-primary);
  /* تكرار الإطار كاملاً في كل صفحة عند انقسام الفاتورة الطويلة */
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

/* ارتفاع منطقة الطباعة بعد هوامش الصفحة (5mm من كل جهة) */
.sheet-a5 {
  min-height: 199mm;
}
.sheet-a4 {
  --blank-row-height: 29px;
  min-height: 286mm;
  padding: 4mm;
  font-size: 14px;
}
.sheet-preview {
  min-height: 150mm;
}

.card {
  background: white;
  border: 2px solid var(--sheet-secondary);
  border-radius: 14px;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
.card-head {
  padding: 6px 12px 14px;
  text-align: center;
}
.logo {
  height: 4em;
  width: auto;
  max-width: 100%;
  margin: 0 auto;
  object-fit: contain;
}
.sheet-a4 .logo {
  height: 4.8em;
}
.company-name {
  font-size: 2.1em;
  font-weight: 800;
  line-height: 1.35;
}

.line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-weight: 700;
}

.title-pill {
  position: relative;
  align-self: center;
  margin-top: -13px;
  padding: 1px 18px;
  font-size: 1.15em;
  font-weight: 800;
  color: var(--sheet-on-secondary);
  background: var(--sheet-secondary);
  border: 2px solid white;
  border-radius: 99px;
}
.contact-line {
  min-height: 1.9em;
  margin-top: -10px;
  padding: 2px 8px 5px;
  font-size: 1.15em;
  font-weight: 800;
  color: var(--sheet-on-primary);
}

.card-body {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  padding: 8px 10px;
}
.meta {
  margin-bottom: 6px;
  font-weight: 700;
  line-height: 1.9;
}

.grid-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
.grid-table thead {
  display: table-header-group;
}
.grid-table tr {
  break-inside: avoid;
}
.grid-table th,
.grid-table td {
  padding: 3px 5px;
  text-align: center;
  border: 1px solid black;
}
.grid-table th {
  font-weight: 800;
}
.grid-table .cell-text {
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
.col-amount {
  width: 21%;
}
.col-quantity {
  width: 12%;
}
.col-price {
  width: 19%;
}

.blank-area {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}
.blank-rows {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-rows: repeat(auto-fill, minmax(var(--blank-row-height), 1fr));
  /* السطور الزائدة عن المساحة تُطوى بارتفاع صفر */
  grid-auto-rows: 0;
  border-right: 1px solid black;
}
.blank-row {
  display: flex;
  overflow: hidden;
}
.blank-row > span {
  border-bottom: 1px solid black;
  border-left: 1px solid black;
}
.blank-item {
  flex: 1;
}

.closing {
  break-inside: avoid;
}
.totals {
  margin-top: -1px;
}
.totals td,
.totals .cell-text {
  font-weight: 800;
}
.totals .grand-total {
  font-size: 1.15em;
}

.installments {
  margin-top: 6px;
}
.installments-title {
  padding: 2px;
  font-weight: 700;
  text-align: center;
  color: var(--sheet-on-secondary);
  background: var(--sheet-secondary);
}

.signature {
  padding: 10px 0 26px;
  font-weight: 700;
  text-align: center;
}
</style>

<style>
/* إزالة لون خلفية النظام حول الورقة عند طباعة هذا القالب فقط */
@media print {
  body:has(.bordered-sheet) {
    background: white !important;
  }
}
</style>
