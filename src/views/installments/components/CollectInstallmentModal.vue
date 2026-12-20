<!--src/views/installments/components/CollectInstallmentModal.vue-->
<template>
  <div
    v-if="modelValue && installment"
    class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    dir="rtl"
    @click.self="closeModal"
  >
    <div
      class="relative w-full max-w-lg bg-surface-card rounded-2xl border border-surface-border shadow-2xl overflow-hidden text-right font-sans animate-scale-in"
    >
      <!-- الترويسة -->
      <div
        class="px-4 py-3 bg-surface-header border-b border-surface-border flex items-center justify-between"
      >
        <div class="flex items-center gap-2">
          <span class="w-2 h-4 rounded-full bg-primary inline-block"></span>
          <h2 class="text-sm font-black text-text-primary">تحصيل دفعة وإصدار سند قبض</h2>
        </div>

        <button
          type="button"
          @click="closeModal"
          :disabled="installmentStore.collecting"
          class="p-1 text-text-muted hover:text-text-primary rounded-lg transition-colors cursor-pointer"
          title="إغلاق (Esc)"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <!-- ملخص القسط المستهدف -->
      <div class="p-4 space-y-3.5">
        <div
          class="p-3 rounded-xl bg-surface-ground border border-surface-border space-y-2 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="text-[10px] font-bold text-text-muted block">العميل المدين</span>
              <span class="font-black text-text-primary text-sm">
                {{ installment.customer_name || 'غير محدد' }}
              </span>
            </div>

            <div class="text-left">
              <span class="text-[10px] font-bold text-text-muted block">الفاتورة / القسط</span>
              <span class="font-mono font-black text-primary">
                {{ installment.invoice_number }} • {{ installment.label }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 pt-2 border-t border-surface-border/70 text-center">
            <div class="p-1.5 rounded-lg bg-surface-card border border-surface-border/60">
              <span class="text-[10px] text-text-muted block">تاريخ الاستحقاق</span>
              <span
                class="font-mono font-bold text-xs"
                :class="installment.is_overdue ? 'text-danger' : 'text-text-primary'"
              >
                {{ installment.due_date }}
              </span>
            </div>

            <div class="p-1.5 rounded-lg bg-surface-card border border-surface-border/60">
              <span class="text-[10px] text-text-muted block">قيمة القسط</span>
              <span class="font-mono font-bold text-xs text-text-primary">
                {{ formatCurrency(installment.amount) }}
              </span>
            </div>

            <div class="p-1.5 rounded-lg bg-warning/10 border border-warning/30">
              <span class="text-[10px] text-warning font-bold block">المتبقي للتحصيل</span>
              <span class="font-mono font-black text-xs text-warning">
                {{ formatCurrency(installment.remaining_amount) }}
              </span>
            </div>
          </div>
        </div>

        <!-- نموذج التحصيل -->
        <form @submit.prevent="handleSubmit" class="space-y-3">
          <!-- طريقة التحصيل + التاريخ -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block text-[11px] font-bold text-text-secondary mb-1">
                طريقة التحصيل <span class="text-danger">*</span>
              </label>
              <select
                v-model="form.payment_method"
                @change="handlePaymentMethodChange"
                class="w-full h-9 px-3 bg-surface-ground border border-surface-border rounded-lg text-xs font-bold text-text-primary focus:border-primary focus:outline-none cursor-pointer"
                required
              >
                <option value="bank">بنكي (حساب مصرفي / بنكك)</option>
                <option value="cash">نقدي (خزينة)</option>
              </select>
              <p v-if="getError('payment_method')" class="text-danger text-[10px] font-bold mt-0.5">
                {{ getError('payment_method') }}
              </p>
            </div>

            <div>
              <label class="block text-[11px] font-bold text-text-secondary mb-1">
                تاريخ التحصيل <span class="text-danger">*</span>
              </label>
              <input
                type="date"
                v-model="form.payment_date"
                class="w-full h-9 px-3 bg-surface-ground border border-surface-border rounded-lg font-mono font-bold text-xs text-text-primary focus:border-primary focus:outline-none cursor-pointer"
                required
              />
              <p v-if="getError('payment_date')" class="text-danger text-[10px] font-bold mt-0.5">
                {{ getError('payment_date') }}
              </p>
            </div>
          </div>

          <!-- الخزينة أو الحساب البنكي المستلم -->
          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">
              {{ form.payment_method === 'cash' ? 'الخزينة المستلمة' : 'الحساب البنكي المستلم' }}
              <span class="text-danger">*</span>
            </label>
            <div
              v-if="form.payment_method === 'cash' && authStore.isTreasuryLocked"
              class="relative w-full h-9 px-3 bg-surface-ground/75 border border-surface-border rounded-lg flex items-center justify-between text-xs font-bold text-text-primary select-none cursor-not-allowed"
              title="الخزينة مثبتة لهذا المستخدم ولا يمكن تغييرها"
            >
              <span class="truncate">{{ lockedTreasuryName }}</span>
              <span class="text-[10px] text-text-muted font-medium shrink-0">مثبتة للمستخدم</span>
            </div>
            <div
              v-else-if="form.payment_method === 'bank' && authStore.isBankLocked"
              class="relative w-full h-9 px-3 bg-surface-ground/75 border border-surface-border rounded-lg flex items-center justify-between text-xs font-bold text-text-primary select-none cursor-not-allowed"
              title="الحساب البنكي مثبت لهذا المستخدم ولا يمكن تغييره"
            >
              <span class="truncate">{{ lockedBankName }}</span>
              <span class="text-[10px] text-text-muted font-medium shrink-0">مثبت للمستخدم</span>
            </div>
            <div
              v-else
              class="relative w-full h-9 bg-surface-ground border border-surface-border rounded-lg flex items-center px-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 overflow-hidden"
            >
              <TreasuriesDropdown
                v-if="form.payment_method === 'cash'"
                id="collect-treasury-id"
                v-model="selectedFundId"
                label=""
                variant="sales"
                class="w-full bg-transparent modal-embedded-dropdown"
              />
              <BanksDropdown
                v-else
                id="collect-bank-id"
                v-model="selectedFundId"
                label=""
                variant="sales"
                class="w-full bg-transparent modal-embedded-dropdown"
              />
            </div>
            <p
              v-if="getError('treasury_id') || getError('bank_id')"
              class="text-danger text-[10px] font-bold mt-0.5"
            >
              {{ getError('treasury_id') || getError('bank_id') }}
            </p>
          </div>

          <!-- المبلغ المحصّل -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="collect-amount" class="text-[11px] font-black text-text-primary">
                المبلغ المحصّل <span class="text-danger">*</span>
              </label>
              <button
                type="button"
                @click="fillFullRemaining"
                class="text-[10px] font-bold text-primary hover:underline cursor-pointer"
              >
                تحصيل كامل المتبقي ({{ formatCurrency(installment.remaining_amount) }})
              </button>
            </div>

            <div
              class="relative w-full h-10 bg-primary/10 border border-primary/40 rounded-xl flex items-center px-2.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25"
            >
              <AppCurrencyInput
                id="collect-amount"
                v-model="form.amount"
                :precision="2"
                variant="sales"
                input-class="h-9 !px-1 !text-left !font-mono !font-black !text-base !text-primary"
                required
              />
            </div>
            <p v-if="getError('amount')" class="text-danger text-[10px] font-bold mt-0.5">
              {{ getError('amount') }}
            </p>
          </div>

          <!-- خيار توزيع الفائض عند إدخال مبلغ أكبر من متبقي القسط الحالي -->
          <div
            v-if="hasExcessAmount"
            class="p-2.5 rounded-xl bg-info/10 border border-info/30 text-xs"
          >
            <label class="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                v-model="form.distribute_excess"
                class="mt-0.5 rounded border-surface-border text-primary focus:ring-primary/20 w-4 h-4 cursor-pointer accent-primary"
              />
              <div class="space-y-0.5">
                <span class="block font-black text-text-primary">
                  توزيع الفائض ({{ formatCurrency(excessAmount) }}) على الأقساط التالية للعميل
                </span>
                <span class="block text-[10px] text-text-secondary">
                  سيتم تغطية هذا القسط بالكامل وترحيل المبلغ الزائد تلقائياً لأقدم الأقساط المفتوحة
                  على العميل في نفس سند القبض.
                </span>
              </div>
            </label>
          </div>

          <!-- مندوب التحصيل (يظهر فقط عند تفعيل نظام المناديب) -->
          <div v-if="settingStore.isRepresentativesEnabled">
            <label class="block text-[11px] font-bold text-text-secondary mb-1">
              مندوب التحصيل (اختياري)
            </label>
            <SalesRepresentativesDropdown
              id="collect-sales-rep-id"
              v-model="form.sales_representative_id"
              placeholder="تلقائي حسب الفاتورة/العميل (أو اختر مندوباً)..."
            />
            <div
              v-if="selectedCollectorRepObj && Number(form.amount || 0) > 0"
              class="mt-1.5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border text-[11px]"
            >
              <span class="text-text-secondary">
                عمولة التحصيل المتوقعة ({{ Number(selectedCollectorRepObj.commission_rate || 0).toFixed(2) }}%):
              </span>
              <span class="font-mono font-black text-primary">
                {{ formatCurrency(previewCollectionCommission) }}
              </span>
            </div>
            <p
              v-if="getError('sales_representative_id')"
              class="text-danger text-[10px] font-bold mt-0.5"
            >
              {{ getError('sales_representative_id') }}
            </p>
          </div>

          <!-- ملاحظات السند -->
          <div>
            <label for="collect-notes" class="block text-[11px] font-bold text-text-secondary mb-1">
              ملاحظات سند القبض (اختياري)
            </label>
            <textarea
              id="collect-notes"
              v-model="form.notes"
              rows="2"
              placeholder="مثال: سداد دفعة عبر بنكك إشعار رقم..."
              class="w-full p-2.5 bg-surface-ground border border-surface-border rounded-lg text-xs text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none resize-none"
            ></textarea>
            <p v-if="getError('notes')" class="text-danger text-[10px] font-bold mt-0.5">
              {{ getError('notes') }}
            </p>
          </div>

          <!-- أخطاء عامة -->
          <p
            v-if="getError('installment') || installmentStore.error"
            class="p-2 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs font-bold"
          >
            {{ getError('installment') || installmentStore.error }}
          </p>

          <!-- أزرار الإجراء -->
          <div class="flex items-center justify-end gap-2 pt-3 border-t border-surface-border">
            <AppButton
              type="button"
              variant="secondary"
              size="sm"
              @click="closeModal"
              :disabled="installmentStore.collecting"
            >
              إلغاء
            </AppButton>
            <AppButton type="submit" size="sm" :disabled="installmentStore.collecting">
              <span v-if="installmentStore.collecting">جاري إصدار سند القبض...</span>
              <span v-else>اعتماد التحصيل وإصدار سند قبض</span>
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/authStore'
import { useTreasuryStore } from '@/stores/treasuryStore'
import { useBankStore } from '@/stores/bankStore'
import { useInstallmentStore } from '@/stores/installmentStore'
import { useSettingStore } from '@/stores/settingStore'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import { formatCurrency } from '@/utils/formatters'
import { useToast } from 'vue-toastification'

import TreasuriesDropdown from '@/components/forms/TreasuriesDropdown.vue'
import BanksDropdown from '@/components/forms/BanksDropdown.vue'
import SalesRepresentativesDropdown from '@/components/forms/SalesRepresentativesDropdown.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  installment: { type: Object, default: null },
})

const emit = defineEmits(['update:modelValue', 'collected'])

const toast = useToast()
const authStore = useAuthStore()
const treasuryStore = useTreasuryStore()
const bankStore = useBankStore()
const installmentStore = useInstallmentStore()
const settingStore = useSettingStore()
const salesRepStore = useSalesRepresentativeStore()

const { treasuries } = storeToRefs(treasuryStore)
const { banks } = storeToRefs(bankStore)

const getTodayIso = () => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const selectedFundId = ref('')
const form = ref({
  payment_method: 'bank',
  treasury_id: null,
  bank_id: null,
  amount: 0,
  payment_date: getTodayIso(),
  distribute_excess: true,
  sales_representative_id: null,
  notes: '',
})

const excessAmount = computed(() => {
  const remaining = Number(props.installment?.remaining_amount || 0)
  const entered = Number(form.value.amount || 0)
  const diff = Math.round((entered - remaining) * 100) / 100
  return diff > 0 ? diff : 0
})

const hasExcessAmount = computed(() => excessAmount.value > 0.009)

const selectedCollectorRepObj = computed(() => {
  const id = Number(form.value.sales_representative_id)
  if (!id) return null
  return salesRepStore.salesRepresentatives?.find((r) => Number(r.id) === id) || null
})

const previewCollectionCommission = computed(() => {
  if (!selectedCollectorRepObj.value) return 0
  const rate = Number(selectedCollectorRepObj.value.commission_rate || 0)
  const amt = Math.max(0, Number(form.value.amount || 0))
  return rate > 0 && amt > 0 ? Math.round(amt * (rate / 100) * 100) / 100 : 0
})

const lockedTreasuryName = computed(() => {
  if (!authStore.userTreasuryId) return 'الخزينة المثبتة للمستخدم'
  const matched = treasuries.value.find((t) => Number(t.id) === Number(authStore.userTreasuryId))
  return matched?.name || authStore.userTreasury?.name || 'الخزينة المثبتة للمستخدم'
})

const lockedBankName = computed(() => {
  if (!authStore.userBankId) return 'البنك المثبت للمستخدم'
  const matched = banks.value.find((b) => Number(b.id) === Number(authStore.userBankId))
  return matched?.name || authStore.userBank?.name || 'البنك المثبت للمستخدم'
})

const syncFundSelection = () => {
  if (form.value.payment_method === 'cash' && authStore.isTreasuryLocked) {
    form.value.treasury_id = authStore.userTreasuryId
    form.value.bank_id = null
    return
  }
  if (form.value.payment_method === 'bank' && authStore.isBankLocked) {
    form.value.bank_id = authStore.userBankId
    form.value.treasury_id = null
    return
  }

  if (!selectedFundId.value) {
    form.value.treasury_id = null
    form.value.bank_id = null
    return
  }

  if (form.value.payment_method === 'cash') {
    const target = treasuries.value.find(
      (t) => t.id == selectedFundId.value || t.account_id == selectedFundId.value,
    )
    form.value.treasury_id = target ? target.id : Number(selectedFundId.value)
    form.value.bank_id = null
  } else {
    const target = banks.value.find(
      (b) => b.id == selectedFundId.value || b.account_id == selectedFundId.value,
    )
    form.value.bank_id = target ? target.id : Number(selectedFundId.value)
    form.value.treasury_id = null
  }
}

watch(selectedFundId, syncFundSelection)

const applyDefaultChannelForUser = () => {
  if (form.value.payment_method === 'bank') {
    selectedFundId.value = authStore.isBankLocked
      ? authStore.userBankId
      : authStore.user?.bank_id || banks.value[0]?.id || ''
  } else {
    selectedFundId.value = authStore.isTreasuryLocked
      ? authStore.userTreasuryId
      : authStore.user?.treasury_id || treasuries.value[0]?.id || ''
  }
  syncFundSelection()
}

const handlePaymentMethodChange = () => {
  selectedFundId.value = ''
  applyDefaultChannelForUser()
}

const fillFullRemaining = () => {
  if (!props.installment) return
  form.value.amount = Math.round(Number(props.installment.remaining_amount || 0) * 100) / 100
}

watch(
  () => [props.modelValue, props.installment],
  ([isOpen, inst]) => {
    if (!isOpen || !inst) return

    installmentStore.error = null
    installmentStore.validationErrors = null

    const defaultMethod =
      authStore.isTreasuryLocked && !authStore.isBankLocked ? 'cash' : 'bank'
    form.value = {
      payment_method: defaultMethod,
      treasury_id: null,
      bank_id: null,
      amount: Math.round(Number(inst.remaining_amount || 0) * 100) / 100,
      payment_date: getTodayIso(),
      distribute_excess: true,
      sales_representative_id: inst.sales_representative_id || null,
      notes: '',
    }

    applyDefaultChannelForUser()
  },
  { immediate: true },
)

onMounted(async () => {
  const promises = []
  if (treasuries.value.length === 0) {
    promises.push(treasuryStore.fetchTreasuries(1, { per_page: 1000 }))
  }
  if (banks.value.length === 0) {
    promises.push(bankStore.fetchBanks(1, { per_page: 1000 }))
  }
  if (promises.length > 0) {
    await Promise.all(promises)
    if (props.modelValue) {
      applyDefaultChannelForUser()
    }
  }
})

const closeModal = () => {
  if (installmentStore.collecting) return
  emit('update:modelValue', false)
}

const handleKeydown = (e) => {
  if (e.key === 'Escape' && props.modelValue) {
    closeModal()
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

const getError = (field) => {
  return installmentStore.validationErrors?.[field]?.[0] || null
}

const handleSubmit = async () => {
  if (!props.installment) return
  syncFundSelection()

  const payload = {
    payment_method: form.value.payment_method,
    treasury_id:
      form.value.payment_method === 'cash'
        ? authStore.isTreasuryLocked
          ? authStore.userTreasuryId
          : form.value.treasury_id
        : null,
    bank_id:
      form.value.payment_method === 'bank'
        ? authStore.isBankLocked
          ? authStore.userBankId
          : form.value.bank_id
        : null,
    amount: Math.round(Number(form.value.amount || 0) * 100) / 100,
    payment_date: form.value.payment_date,
    distribute_excess: hasExcessAmount.value ? Boolean(form.value.distribute_excess) : false,
    notes: form.value.notes ? String(form.value.notes).trim() : null,
  }

  if (settingStore.isRepresentativesEnabled && form.value.sales_representative_id) {
    payload.sales_representative_id = Number(form.value.sales_representative_id)
  }

  try {
    const response = await installmentStore.collectInstallment(props.installment.id, payload)
    const voucherNo = response?.data?.voucher?.voucher_number || ''
    toast.success(
      voucherNo
        ? `تم تحصيل الدفعة وإصدار سند القبض رقم (${voucherNo}) بنجاح.`
        : 'تم تحصيل الدفعة وإصدار سند القبض بنجاح.',
    )
    emit('collected', response?.data || response)
    emit('update:modelValue', false)
  } catch {
    toast.error(installmentStore.error || 'تعذر إتمام عملية التحصيل، يرجى مراجعة البيانات.')
  }
}
</script>

<style scoped>
@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.animate-scale-in {
  animation: scaleIn 0.15s ease-out forwards;
}

:deep(.modal-embedded-dropdown .p-dropdown),
:deep(.modal-embedded-dropdown [data-pc-name='dropdown']),
:deep(.modal-embedded-dropdown [data-pc-section='root']),
:deep(.modal-embedded-dropdown div.inline-flex) {
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
  outline: none !important;
  height: 36px !important;
  min-height: 36px !important;
}

:deep(.modal-embedded-dropdown .p-dropdown-label),
:deep(.modal-embedded-dropdown [data-pc-section='input']) {
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  padding: 0 0.25rem !important;
  display: flex !important;
  align-items: center !important;
}
</style>
