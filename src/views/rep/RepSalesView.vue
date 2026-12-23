<!-- src/views/rep/RepSalesView.vue -->
<!-- طلباتي: مسودات الفواتير بانتظار اعتماد مسؤول المبيعات أولاً ثم المعتمدة، مع تعديل/حذف المسودة قبل اعتمادها -->
<template>
  <div class="space-y-3">
    <div class="flex gap-2 overflow-x-auto no-scrollbar">
      <button
        v-for="chip in chips"
        :key="chip.key"
        type="button"
        class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
        :class="
          salesStatus === chip.key
            ? 'bg-primary text-white border-primary'
            : 'bg-surface-section text-text-secondary border-surface-border'
        "
        @click="setStatus(chip.key)"
      >
        {{ chip.label }}
      </button>
    </div>

    <div v-if="repStore.salesLoading && sales.length === 0" class="space-y-2">
      <SkeletonCard v-for="n in 4" :key="n" class="h-20" />
    </div>

    <div
      v-else-if="repStore.error && sales.length === 0"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ repStore.error }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="reload"
      >
        إعادة المحاولة
      </button>
    </div>

    <div
      v-else-if="sales.length === 0"
      class="rounded-xl border border-surface-border bg-surface-section p-6 text-center space-y-3"
    >
      <ShoppingCartIcon class="h-10 w-10 mx-auto text-text-muted" />
      <p class="text-sm font-bold">لا توجد طلبات</p>
      <RouterLink
        :to="{ name: 'RepCustomers' }"
        class="inline-block px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold"
      >
        اختر عميلاً لطلب جديد
      </RouterLink>
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="sale in sales"
        :key="sale.id"
        class="rounded-xl border bg-surface-section p-3 space-y-2"
        :class="sale.status === 'draft' ? 'border-warning/40' : 'border-surface-border'"
      >
        <div class="flex items-start gap-3">
          <div class="flex-1 min-w-0">
            <p class="text-sm font-black truncate">{{ sale.customer?.name || '-' }}</p>
            <p class="text-[11px] text-text-muted">
              {{ sale.invoice_number }} · {{ sale.invoice_date }} · {{ sale.payment_type_label }}
              <template v-if="sale.items_count"> · {{ sale.items_count }} صنف</template>
            </p>
          </div>
          <div class="text-left shrink-0">
            <p class="text-sm font-black">{{ formatCurrency(sale.grand_total) }}</p>
            <AppBadge :variant="sale.status === 'draft' ? 'warning' : 'success'" size="xs" pill>
              {{ sale.status_label }}
            </AppBadge>
          </div>
        </div>

        <RepShareInvoiceButton
          v-if="sale.pdf_url"
          class="w-full"
          :sale="sale"
          :customer-name="sale.customer?.name || ''"
          :customer-phone="sale.customer?.phone || ''"
        />

        <div v-if="sale.can_edit" class="grid grid-cols-2 gap-2">
          <RouterLink
            :to="{ name: 'RepSaleEdit', params: { saleId: sale.id } }"
            class="flex items-center justify-center gap-1 py-2 rounded-lg border border-surface-border text-xs font-bold"
          >
            <PencilSquareIcon class="h-4 w-4" />
            تعديل
          </RouterLink>
          <button
            type="button"
            class="flex items-center justify-center gap-1 py-2 rounded-lg border border-danger/40 text-danger text-xs font-bold"
            @click="askDelete(sale)"
          >
            <TrashIcon class="h-4 w-4" />
            حذف
          </button>
        </div>
      </li>
    </ul>

    <div ref="loadMoreTrigger" class="h-8 flex items-center justify-center">
      <ArrowPathIcon
        v-if="repStore.salesLoading && sales.length > 0"
        class="h-5 w-5 text-text-muted animate-spin"
      />
    </div>

    <AppConfirmDialog
      v-model="showDeleteDialog"
      title="حذف الطلب"
      :message="`حذف الطلب ${saleToDelete?.invoice_number || ''} بقيمة ${formatCurrency(saleToDelete?.grand_total)} لـ ${saleToDelete?.customer?.name || ''}؟`"
      @confirmed="confirmDelete"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import RepShareInvoiceButton from '@/components/rep/RepShareInvoiceButton.vue'
import {
  ShoppingCartIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowPathIcon,
} from '@heroicons/vue/24/outline'

const toast = useToast()
const repStore = useRepPortalStore()
const { sales, salesStatus } = storeToRefs(repStore)

const chips = [
  { key: '', label: 'الكل' },
  { key: 'draft', label: 'بانتظار الاعتماد' },
  { key: 'confirmed', label: 'معتمدة' },
]

const loadMoreTrigger = ref(null)
const showDeleteDialog = ref(false)
const saleToDelete = ref(null)
let observer = null

const reload = () => repStore.fetchSales()

const setStatus = (key) => {
  salesStatus.value = key
  reload()
}

const askDelete = (sale) => {
  saleToDelete.value = sale
  showDeleteDialog.value = true
}

const confirmDelete = async () => {
  const target = saleToDelete.value
  if (!target) return
  try {
    await repStore.deleteSale(target.id)
    toast.success('تم حذف الطلب.')
  } catch (error) {
    toast.error(error?.response?.data?.message || 'تعذر حذف الطلب.')
    reload()
  } finally {
    saleToDelete.value = null
  }
}

onMounted(() => {
  reload()
  observer = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && repStore.hasMoreSales && !repStore.salesLoading) {
      repStore.fetchSales({ append: true })
    }
  })
  if (loadMoreTrigger.value) observer.observe(loadMoreTrigger.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>
