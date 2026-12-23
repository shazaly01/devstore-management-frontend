<!-- src/views/rep/RepCustomerDetailsView.vue -->
<!-- بطاقة العميل للمندوب: الرصيد والسقف، الفواتير المفتوحة بأقساطها، آخر الفواتير والسدادات -->
<template>
  <div class="space-y-3">
    <div v-if="!details && repStore.customerLoading" class="space-y-3">
      <SkeletonCard class="h-36" />
      <SkeletonCard class="h-48" />
    </div>

    <div
      v-else-if="!details && repStore.error"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ repStore.error }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="load"
      >
        إعادة المحاولة
      </button>
    </div>

    <template v-else-if="details">
      <!-- رأس البطاقة -->
      <section class="rounded-xl border border-surface-border bg-surface-section p-4 space-y-3">
        <div class="flex items-start gap-3">
          <div
            class="h-12 w-12 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-lg font-black"
          >
            {{ customer.name.charAt(0) }}
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-base font-black leading-snug">{{ customer.name }}</h2>
            <p v-if="customer.price_list_name" class="text-[11px] text-text-muted">
              قائمة الأسعار: {{ customer.price_list_name }}
            </p>
          </div>
          <a
            v-if="customer.phone"
            :href="`tel:${customer.phone}`"
            class="p-2.5 rounded-xl border border-surface-border text-success"
            aria-label="اتصال بالعميل"
          >
            <PhoneIcon class="h-5 w-5" />
          </a>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div class="rounded-xl bg-surface-ground p-3">
            <p class="text-[11px] font-bold text-text-muted">الرصيد الحالي</p>
            <p
              class="text-lg font-black"
              :class="customer.current_balance > 0 ? 'text-text-primary' : 'text-success'"
            >
              {{ formatCurrency(customer.current_balance) }}
            </p>
          </div>
          <div v-if="details.installments_enabled" class="rounded-xl bg-surface-ground p-3">
            <p class="text-[11px] font-bold text-text-muted">المتأخر</p>
            <p
              class="text-lg font-black"
              :class="customer.overdue_amount > 0 ? 'text-danger' : 'text-success'"
            >
              {{ formatCurrency(customer.overdue_amount ?? 0) }}
            </p>
          </div>
          <div
            v-else-if="customer.available_credit !== null"
            class="rounded-xl bg-surface-ground p-3"
          >
            <p class="text-[11px] font-bold text-text-muted">المتاح من السقف</p>
            <p
              class="text-lg font-black"
              :class="customer.available_credit < 0 ? 'text-danger' : 'text-text-primary'"
            >
              {{ formatCurrency(customer.available_credit) }}
            </p>
          </div>
        </div>

        <p
          v-if="details.installments_enabled && customer.available_credit !== null"
          class="text-[11px] text-text-muted"
        >
          سقف الائتمان {{ formatCurrency(customer.credit_limit) }} · المتاح
          <span :class="customer.available_credit < 0 ? 'text-danger font-bold' : ''">
            {{ formatCurrency(customer.available_credit) }}
          </span>
        </p>

        <!-- تحصيلات أُرسلت ولم يؤكدها المحاسب بعد: غير مخصومة من الرصيد أعلاه -->
        <div
          v-if="customer.pending_receipts_amount > 0"
          class="flex items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2"
        >
          <span class="text-xs font-bold text-warning">تحصيلات بانتظار تأكيد المحاسب</span>
          <span class="text-sm font-black text-warning">
            {{ formatCurrency(customer.pending_receipts_amount) }}
          </span>
        </div>

        <div
          class="grid gap-2"
          :class="
            actionsCount === 3 ? 'grid-cols-3' : actionsCount === 2 ? 'grid-cols-2' : 'grid-cols-1'
          "
        >
          <RouterLink
            v-if="canOrder"
            :to="{ name: 'RepSaleCreate', params: { id: customer.id } }"
            class="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary text-white font-bold text-sm"
          >
            <ShoppingCartIcon class="h-5 w-5" />
            طلب جديد
          </RouterLink>
          <RouterLink
            v-if="canCollect"
            :to="{ name: 'RepCollect', params: { id: customer.id } }"
            class="flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm"
            :class="
              canOrder
                ? 'border border-success/40 bg-success/10 text-success'
                : 'bg-primary text-white'
            "
          >
            <BanknotesIcon class="h-5 w-5" />
            تحصيل
          </RouterLink>
          <RouterLink
            :to="{ name: 'RepCustomerStatement', params: { id: customer.id } }"
            class="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-surface-border bg-surface-card font-bold text-sm"
          >
            <DocumentTextIcon class="h-5 w-5 text-primary" />
            كشف الحساب
          </RouterLink>
        </div>
      </section>

      <!-- التبويبات -->
      <div
        class="grid gap-1 p-1 rounded-xl bg-surface-section border border-surface-border"
        :class="tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'"
      >
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="py-2 rounded-lg text-xs font-bold transition-colors"
          :class="activeTab === tab.key ? 'bg-primary text-white' : 'text-text-secondary'"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
          <span v-if="tab.count" class="opacity-80">({{ tab.count }})</span>
        </button>
      </div>

      <!-- الفواتير المفتوحة بأقساطها -->
      <section v-if="activeTab === 'open'" class="space-y-2">
        <p
          v-if="details.open_invoices.length === 0"
          class="text-center text-sm text-text-muted py-6"
        >
          لا توجد فواتير عليها أقساط مفتوحة
        </p>
        <article
          v-for="invoice in details.open_invoices"
          :key="invoice.id"
          class="rounded-xl border bg-surface-section overflow-hidden"
          :class="invoice.overdue_amount > 0 ? 'border-danger/50' : 'border-surface-border'"
        >
          <button
            type="button"
            class="w-full p-3 flex items-center gap-3 text-right"
            :aria-expanded="expandedInvoiceId === invoice.id"
            @click="toggleInvoice(invoice.id)"
          >
            <div class="flex-1 min-w-0">
              <p class="text-sm font-black">فاتورة {{ invoice.invoice_number }}</p>
              <p class="text-[11px] text-text-muted">
                {{ invoice.invoice_date }} · الإجمالي {{ formatCurrency(invoice.grand_total) }}
              </p>
              <p v-if="invoice.next_due_date" class="text-[11px] text-text-secondary">
                القسط القادم {{ invoice.next_due_date }}
              </p>
              <p
                v-if="invoice.pending_collection_amount > 0"
                class="text-[11px] font-bold text-warning"
              >
                بانتظار تأكيد المحاسب {{ formatCurrency(invoice.pending_collection_amount) }}
              </p>
            </div>
            <div class="text-left shrink-0">
              <p class="text-sm font-black">{{ formatCurrency(invoice.remaining_amount) }}</p>
              <AppBadge v-if="invoice.overdue_amount > 0" variant="danger" size="xs" pill>
                متأخر {{ formatCurrency(invoice.overdue_amount) }}
              </AppBadge>
              <AppBadge v-else variant="info" size="xs" pill>متبقٍ</AppBadge>
            </div>
            <ChevronDownIcon
              class="h-4 w-4 text-text-muted transition-transform"
              :class="{ 'rotate-180': expandedInvoiceId === invoice.id }"
            />
          </button>

          <ul
            v-if="expandedInvoiceId === invoice.id"
            class="border-t border-surface-border divide-y divide-surface-border"
          >
            <li
              v-for="installment in invoice.installments"
              :key="installment.id"
              class="px-3 py-2 flex items-center gap-2 text-xs"
            >
              <span class="font-bold flex-1">
                {{ installment.label || `القسط ${installment.installment_number}` }}
                <span class="block text-[10px] text-text-muted font-normal">
                  استحقاق {{ installment.due_date }}
                  <template v-if="installment.overdue_days > 0">
                    · متأخر {{ installment.overdue_days }} يوم</template
                  >
                </span>
              </span>
              <span class="font-bold">{{ formatCurrency(installment.remaining_amount) }}</span>
              <AppBadge :variant="installmentVariant(installment)" size="xs" pill>
                {{ installment.is_overdue ? 'متأخر' : installment.status_label }}
              </AppBadge>
            </li>
          </ul>

          <div
            v-if="canCollect && invoiceAvailable(invoice) > 0"
            class="border-t border-surface-border p-2"
          >
            <RouterLink
              :to="{ name: 'RepCollect', params: { id: customer.id }, query: { sale: invoice.id } }"
              class="flex items-center justify-center gap-2 py-2 rounded-lg border border-primary/40 text-primary text-xs font-bold"
            >
              <BanknotesIcon class="h-4 w-4" />
              تحصيل لهذه الفاتورة
            </RouterLink>
          </div>
        </article>
      </section>

      <!-- آخر الفواتير -->
      <section v-if="activeTab === 'sales'" class="space-y-2">
        <p
          v-if="details.recent_sales.length === 0"
          class="text-center text-sm text-text-muted py-6"
        >
          لا توجد فواتير لهذا العميل
        </p>
        <div
          v-for="sale in details.recent_sales"
          :key="sale.id"
          class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
        >
          <div class="flex-1 min-w-0">
            <p class="text-sm font-black">
              {{ sale.invoice_type_label }} {{ sale.invoice_number }}
            </p>
            <p class="text-[11px] text-text-muted">
              {{ sale.invoice_date }} · {{ sale.payment_type_label }}
            </p>
          </div>
          <div class="text-left shrink-0">
            <p
              class="text-sm font-black"
              :class="sale.invoice_type === 'return' ? 'text-danger' : ''"
            >
              {{ formatCurrency(sale.grand_total) }}
            </p>
            <AppBadge :variant="sale.status === 'draft' ? 'warning' : 'success'" size="xs" pill>
              {{ sale.status_label }}
            </AppBadge>
          </div>
          <RepShareInvoiceButton
            v-if="sale.pdf_url"
            compact
            :sale="sale"
            :customer-name="customer.name"
            :customer-phone="customer.phone || ''"
          />
        </div>
      </section>

      <!-- آخر السدادات -->
      <section v-if="activeTab === 'receipts'" class="space-y-2">
        <p
          v-if="details.recent_receipts.length === 0"
          class="text-center text-sm text-text-muted py-6"
        >
          لا توجد سدادات لهذا العميل
        </p>
        <div
          v-for="receipt in details.recent_receipts"
          :key="receipt.id"
          class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
        >
          <div class="flex-1 min-w-0">
            <p class="text-sm font-black">سند {{ receipt.voucher_number }}</p>
            <p class="text-[11px] text-text-muted">
              {{ receipt.voucher_date }} · {{ receipt.payment_method_label }}
            </p>
          </div>
          <div class="text-left shrink-0">
            <p class="text-sm font-black text-success">{{ formatCurrency(receipt.amount) }}</p>
            <AppBadge :variant="receipt.status === 'draft' ? 'warning' : 'success'" size="xs" pill>
              {{ receipt.status_label }}
            </AppBadge>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import RepShareInvoiceButton from '@/components/rep/RepShareInvoiceButton.vue'
import { useAuthStore } from '@/stores/authStore'
import {
  PhoneIcon,
  DocumentTextIcon,
  ChevronDownIcon,
  BanknotesIcon,
  ShoppingCartIcon,
} from '@heroicons/vue/24/outline'

const route = useRoute()
const repStore = useRepPortalStore()
const { customerDetails: details } = storeToRefs(repStore)

const activeTab = ref('sales')
const expandedInvoiceId = ref(null)

const customer = computed(() => details.value?.customer)

// التحصيل متاح لمن يملك صلاحية مسودات التحصيل (والخادم يتحقق من الخزينة/البنك عند الإرسال)
const authStore = useAuthStore()
const canCollect = computed(() => authStore.can('rep_portal.receipt_draft'))
const canOrder = computed(() => authStore.can('rep_portal.sale_draft'))
const actionsCount = computed(() => 1 + Number(canCollect.value) + Number(canOrder.value))

// المتاح للتحصيل على الفاتورة بعد خصم التحصيلات المعلقة عليها
const invoiceAvailable = (invoice) =>
  Math.max(
    0,
    Number(invoice.remaining_amount ?? 0) - Number(invoice.pending_collection_amount ?? 0),
  )

const tabs = computed(() => {
  const list = []
  if (details.value?.installments_enabled) {
    list.push({ key: 'open', label: 'المفتوحة', count: details.value.open_invoices.length })
  }
  list.push({ key: 'sales', label: 'الفواتير' })
  list.push({ key: 'receipts', label: 'السدادات' })
  return list
})

const installmentVariant = (installment) => {
  if (installment.is_overdue) return 'danger'
  if (installment.status === 'paid') return 'success'
  if (installment.status === 'partial') return 'warning'
  if (installment.status === 'cancelled') return 'neutral'
  return 'info'
}

const toggleInvoice = (id) => {
  expandedInvoiceId.value = expandedInvoiceId.value === id ? null : id
}

const load = async () => {
  await repStore.fetchCustomer(route.params.id)
  // عند وجود فواتير مفتوحة تُعرض أولاً لأنها أهم ما يحتاجه المندوب عند زيارة العميل
  activeTab.value =
    details.value?.installments_enabled && details.value.open_invoices.length > 0 ? 'open' : 'sales'
  expandedInvoiceId.value =
    details.value?.open_invoices?.find((i) => i.overdue_amount > 0)?.id ?? null
}

watch(
  () => route.params.id,
  (id) => id && load(),
)
onMounted(load)
</script>
