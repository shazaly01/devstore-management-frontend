<!-- src/views/rep/RepReceiptsView.vue -->
<!-- تحصيلاتي: المسودات بانتظار تأكيد المحاسب أولاً ثم المؤكدة، مع تعديل/حذف المسودة قبل تأكيدها -->
<template>
  <div class="space-y-3">
    <div class="flex gap-2 overflow-x-auto no-scrollbar">
      <button
        v-for="chip in chips"
        :key="chip.key"
        type="button"
        class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
        :class="
          receiptsStatus === chip.key
            ? 'bg-primary text-white border-primary'
            : 'bg-surface-section text-text-secondary border-surface-border'
        "
        @click="setStatus(chip.key)"
      >
        {{ chip.label }}
      </button>
    </div>

    <div v-if="repStore.receiptsLoading && receipts.length === 0" class="space-y-2">
      <SkeletonCard v-for="n in 4" :key="n" class="h-20" />
    </div>

    <div
      v-else-if="repStore.error && receipts.length === 0"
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
      v-else-if="receipts.length === 0"
      class="rounded-xl border border-surface-border bg-surface-section p-6 text-center space-y-3"
    >
      <BanknotesIcon class="h-10 w-10 mx-auto text-text-muted" />
      <p class="text-sm font-bold">لا توجد تحصيلات</p>
      <RouterLink
        :to="{ name: 'RepCustomers' }"
        class="inline-block px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold"
      >
        اختر عميلاً للتحصيل
      </RouterLink>
    </div>

    <ul v-else class="space-y-2">
      <li
        v-for="receipt in receipts"
        :key="receipt.id"
        class="rounded-xl border bg-surface-section p-3 space-y-2"
        :class="
          receipt.is_cancelled
            ? 'border-danger/40 opacity-75'
            : receipt.status === 'draft'
              ? 'border-warning/40'
              : 'border-surface-border'
        "
      >
        <div class="flex items-start gap-3">
          <div class="flex-1 min-w-0">
            <p class="text-sm font-black truncate">{{ receipt.customer?.name || '-' }}</p>
            <p class="text-[11px] text-text-muted">
              {{ receipt.voucher_date }} · {{ receipt.payment_method_label }}
              <template v-if="receipt.target_sale_number">
                · فاتورة {{ receipt.target_sale_number }}</template
              >
            </p>
          </div>
          <div class="text-left shrink-0">
            <p
              class="text-sm font-black"
              :class="receipt.is_cancelled ? 'text-text-muted line-through' : 'text-success'"
            >
              {{ formatCurrency(receipt.amount) }}
            </p>
            <AppBadge
              :variant="
                receipt.is_cancelled ? 'danger' : receipt.status === 'draft' ? 'warning' : 'success'
              "
              size="xs"
              pill
            >
              {{ receipt.status_label }}
            </AppBadge>
          </div>
        </div>

        <!-- تحصيل ألغاه المحاسب: يبقى ظاهراً للمندوب للمراجعة بدل أن يختفي بصمت -->
        <p v-if="receipt.is_cancelled" class="text-[11px] font-bold text-danger">
          ألغاه المحاسب بتاريخ {{ receipt.cancelled_at }}. راجع المحاسب إذا كنت سلّمت المبلغ.
        </p>

        <div v-if="receipt.can_edit" class="grid grid-cols-2 gap-2">
          <RouterLink
            :to="{ name: 'RepReceiptEdit', params: { voucherId: receipt.id } }"
            class="flex items-center justify-center gap-1 py-2 rounded-lg border border-surface-border text-xs font-bold"
          >
            <PencilSquareIcon class="h-4 w-4" />
            تعديل
          </RouterLink>
          <button
            type="button"
            class="flex items-center justify-center gap-1 py-2 rounded-lg border border-danger/40 text-danger text-xs font-bold"
            @click="askDelete(receipt)"
          >
            <TrashIcon class="h-4 w-4" />
            حذف
          </button>
        </div>
      </li>
    </ul>

    <div ref="loadMoreTrigger" class="h-8 flex items-center justify-center">
      <ArrowPathIcon
        v-if="repStore.receiptsLoading && receipts.length > 0"
        class="h-5 w-5 text-text-muted animate-spin"
      />
    </div>

    <AppConfirmDialog
      v-model="showDeleteDialog"
      title="حذف التحصيل"
      :message="`حذف تحصيل ${formatCurrency(receiptToDelete?.amount)} من ${receiptToDelete?.customer?.name || ''}؟`"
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
import {
  BanknotesIcon,
  PencilSquareIcon,
  TrashIcon,
  ArrowPathIcon,
} from '@heroicons/vue/24/outline'

const toast = useToast()
const repStore = useRepPortalStore()
const { receipts, receiptsStatus } = storeToRefs(repStore)

const chips = [
  { key: '', label: 'الكل' },
  { key: 'draft', label: 'بانتظار التأكيد' },
  { key: 'confirmed', label: 'مؤكدة' },
]

const loadMoreTrigger = ref(null)
const showDeleteDialog = ref(false)
const receiptToDelete = ref(null)
let observer = null

const reload = () => repStore.fetchReceipts()

const setStatus = (key) => {
  receiptsStatus.value = key
  reload()
}

const askDelete = (receipt) => {
  receiptToDelete.value = receipt
  showDeleteDialog.value = true
}

const confirmDelete = async () => {
  const target = receiptToDelete.value
  if (!target) return
  try {
    await repStore.deleteReceipt(target.id)
    toast.success('تم حذف التحصيل.')
  } catch (error) {
    toast.error(error?.response?.data?.message || 'تعذر حذف التحصيل.')
    reload()
  } finally {
    receiptToDelete.value = null
  }
}

onMounted(() => {
  reload()
  observer = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && repStore.hasMoreReceipts && !repStore.receiptsLoading) {
      repStore.fetchReceipts({ append: true })
    }
  })
  if (loadMoreTrigger.value) observer.observe(loadMoreTrigger.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>
