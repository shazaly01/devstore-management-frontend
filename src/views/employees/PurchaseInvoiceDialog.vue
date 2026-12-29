<!--src/views/employees/PurchaseInvoiceDialog.vue-->
<!-- نافذة صغيرة بأصناف فاتورة من مشتريات الموظف: مشتركة بين «حسابي» وكشف الموظف عند المدير -->
<template>
  <!-- خارج نافذة كشف الموظف حتى تظهر فوقها -->
  <Teleport to="body">
    <AppDialog
      :model-value="modelValue"
      :title="title"
      size-class="max-w-md"
      @update:model-value="$emit('update:modelValue', $event)"
    >
      <p v-if="loading" class="py-8 text-center text-sm text-text-muted">جاري تحميل الفاتورة...</p>

      <div v-else-if="errorMessage" class="py-8 text-center space-y-3">
        <p class="text-sm font-bold text-text-secondary">{{ errorMessage }}</p>
        <AppButton size="sm" variant="secondary" @click="loadInvoice">إعادة المحاولة</AppButton>
      </div>

      <div v-else-if="invoice" class="space-y-4 text-right font-sans">
        <div class="flex items-center justify-between gap-3 text-xs text-text-muted">
          <span>رقم {{ invoice.invoice_number }}</span>
          <span>{{ invoice.invoice_date }}</span>
        </div>

        <ul class="divide-y divide-surface-border border-y border-surface-border">
          <li v-for="item in invoice.items" :key="item.id" class="flex items-center justify-between gap-3 py-3">
            <div class="min-w-0">
              <div class="text-sm font-bold text-text-primary break-words">{{ item.item_name || '-' }}</div>
              <div class="text-xs text-text-muted mt-0.5">
                {{ Number(item.quantity) }} {{ item.unit_name }} × {{ formatCurrency(item.unit_price) }}
              </div>
            </div>
            <span class="text-sm font-bold text-text-primary whitespace-nowrap">
              {{ formatCurrency(item.line_total) }}
            </span>
          </li>
        </ul>

        <div class="space-y-1.5">
          <div
            v-for="row in adjustmentRows"
            :key="row.key"
            class="flex items-center justify-between gap-3 text-xs text-text-secondary"
          >
            <span>{{ row.label }}</span>
            <span class="font-bold whitespace-nowrap">{{ row.text }}</span>
          </div>
          <div class="flex items-center justify-between gap-3 text-base font-black text-text-primary">
            <span>الإجمالي</span>
            <span class="whitespace-nowrap">{{ formatCurrency(invoice.grand_total) }}</span>
          </div>
        </div>

        <div v-if="printable && authStore.can('sale.view')" class="text-left">
          <AppButton size="sm" variant="secondary" @click="printInvoice">طباعة</AppButton>
        </div>
      </div>
    </AppDialog>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppButton from '@/components/ui/AppButton.vue'
import AppDialog from '@/components/ui/AppDialog.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  saleId: { type: Number, default: null },
  // دالة الجلب تأتي من الشاشة: مسار «حسابي» أو مسار المدير
  fetchInvoice: { type: Function, required: true },
  printable: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const authStore = useAuthStore()

const invoice = ref(null)
const loading = ref(false)
const errorMessage = ref('')

const title = computed(() => (invoice.value?.invoice_type === 'return' ? 'مرتجع مشتريات' : 'فاتورة مشتريات'))

// المجموع والخصم والضريبة تظهر فقط عندما تفسّر فرقاً بين الأصناف والإجمالي
const adjustmentRows = computed(() => {
  const discount = Number(invoice.value?.discount_amount || 0)
  const tax = Number(invoice.value?.tax_amount || 0)
  if (discount === 0 && tax === 0) return []

  const rows = [{ key: 'subtotal', label: 'المجموع', text: formatCurrency(invoice.value.subtotal) }]
  if (discount !== 0) rows.push({ key: 'discount', label: 'الخصم', text: `− ${formatCurrency(discount)}` })
  if (tax !== 0) rows.push({ key: 'tax', label: 'الضريبة', text: `+ ${formatCurrency(tax)}` })
  return rows
})

const loadInvoice = async () => {
  const requestedId = props.saleId
  invoice.value = null
  errorMessage.value = ''
  loading.value = true
  try {
    const response = await props.fetchInvoice(requestedId)
    // تجاهل رد فاتورة سابقة إذا فُتحت غيرها قبل وصوله
    if (requestedId === props.saleId) invoice.value = response.data?.data || null
  } catch (err) {
    if (requestedId === props.saleId) {
      errorMessage.value = err.response?.data?.message || 'فشل في جلب الفاتورة.'
    }
  } finally {
    if (requestedId === props.saleId) loading.value = false
  }
}

const printInvoice = () => {
  window.open(`/print/sales/${props.saleId}`, '_blank')
}

watch(
  () => [props.modelValue, props.saleId],
  ([isOpen, saleId]) => {
    if (isOpen && saleId) loadInvoice()
  },
)
</script>
