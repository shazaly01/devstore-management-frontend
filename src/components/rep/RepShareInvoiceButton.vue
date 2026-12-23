<!-- src/components/rep/RepShareInvoiceButton.vue -->
<!-- مشاركة رابط الفاتورة المعتمدة مع العميل: واتساب مباشرة برقمه، أو قائمة المشاركة، أو نسخ الرابط -->
<template>
  <button
    type="button"
    class="flex items-center justify-center gap-1 rounded-lg border border-success/40 bg-success/10 text-success font-bold"
    :class="compact ? 'p-2' : 'py-2 px-3 text-xs'"
    :aria-label="`مشاركة الفاتورة ${sale.invoice_number} واتساب`"
    @click="share"
  >
    <ShareIcon class="h-4 w-4" />
    <span v-if="!compact">مشاركة واتساب</span>
  </button>
</template>

<script setup>
import { useToast } from 'vue-toastification'
import { buildInvoiceMessage, shareTextToCustomer } from '@/utils/whatsapp'
import { ShareIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  // فاتورة معتمدة من RepSaleResource (تحمل pdf_url)
  sale: {
    type: Object,
    required: true,
  },
  customerName: {
    type: String,
    default: '',
  },
  customerPhone: {
    type: String,
    default: '',
  },
  // زر أيقونة فقط داخل القوائم المزدحمة
  compact: {
    type: Boolean,
    default: false,
  },
})

const toast = useToast()

const share = async () => {
  if (!props.sale.pdf_url) {
    toast.error('رابط الفاتورة غير متوفر.')
    return
  }

  const result = await shareTextToCustomer({
    phone: props.customerPhone,
    title: `فاتورة ${props.sale.invoice_number}`,
    text: buildInvoiceMessage({
      customerName: props.customerName,
      invoiceNumber: props.sale.invoice_number,
      url: props.sale.pdf_url,
    }),
  })

  if (result === 'copied') {
    toast.info('لا يوجد رقم واتساب صالح للعميل؛ تم نسخ رسالة الفاتورة لإرسالها يدوياً.')
  } else if (result === 'failed') {
    toast.error('تعذرت المشاركة. انسخ الرابط من شاشة الفاتورة.')
  }
}
</script>
