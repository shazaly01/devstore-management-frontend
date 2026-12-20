<!--src/views/installments/components/EditInstallmentPaymentModal.vue-->
<template>
  <div
    v-if="modelValue && voucherId"
    class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    dir="rtl"
    @click.self="closeModal"
  >
    <div
      class="relative w-full max-w-lg bg-surface-section rounded-2xl border border-surface-border border-t-4 border-t-primary shadow-2xl overflow-hidden text-right font-sans animate-scale-in"
    >
      <!-- الترويسة -->
      <div
        class="px-4 sm:px-5 py-3 bg-surface-header border-b border-surface-border flex items-center justify-between"
      >
        <div class="flex items-center gap-2.5">
          <span
            class="w-2.5 h-5 rounded-full inline-block shrink-0"
            :class="mode === 'reverse' ? 'bg-danger' : 'bg-primary'"
          ></span>
          <h2 class="text-sm sm:text-base font-black text-text-primary">
            {{ mode === 'reverse' ? 'التراجع عن السداد وإلغاء سند القبض' : 'تعديل بيانات السداد' }}
          </h2>
        </div>

        <button
          type="button"
          @click="closeModal"
          :disabled="submitting"
          class="p-1.5 text-text-muted hover:text-text-primary hover:bg-surface-card/80 rounded-lg transition-colors cursor-pointer"
          title="إغلاق (Esc)"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2.2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <!-- حالة تحميل بيانات السند -->
      <div v-if="loadingVoucher" class="p-8 text-center space-y-2">
        <div
          class="inline-block animate-spin w-7 h-7 border-3 border-primary border-t-transparent rounded-full"
        ></div>
        <p class="text-xs font-bold text-text-muted">جارٍ تحميل بيانات سند القبض...</p>
      </div>

      <!-- محتوى النافذة بعد اكتمال التحميل -->
      <div v-else-if="voucher" class="p-4 sm:p-5 space-y-3.5">
        <!-- شريط التبديل السريع بين وضع التعديل ووضع التراجع -->
        <div
          v-if="canEdit && canReverse"
          class="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-ground/75 border border-surface-border/90 shadow-inner"
        >
          <button
            type="button"
            @click="mode = 'edit'"
            class="py-1.5 px-3 rounded-lg text-xs font-black transition-all cursor-pointer"
            :class="
              mode === 'edit'
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-secondary hover:text-text-primary'
            "
          >
            تعديل المبلغ أو الحساب
          </button>

          <button
            type="button"
            @click="mode = 'reverse'"
            class="py-1.5 px-3 rounded-lg text-xs font-black transition-all cursor-pointer"
            :class="
              mode === 'reverse'
                ? 'bg-danger text-white shadow-2xs'
                : 'text-text-secondary hover:text-danger'
            "
          >
            تراجع كامل وإلغاء السداد
          </button>
        </div>

        <!-- بطاقة ملخص سند القبض والأقساط المرتبطة به -->
        <div
          class="p-3 rounded-xl bg-surface-ground/75 border border-surface-border/90 shadow-inner space-y-2.5 text-xs"
        >
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="text-[11px] font-medium text-text-muted block mb-0.5">العميل</span>
              <span class="font-bold text-text-primary text-sm">
                {{ voucher.sub_ledger_name || installment?.customer_name || 'غير محدد' }}
              </span>
            </div>

            <div class="text-left">
              <span class="text-[11px] font-medium text-text-muted block mb-0.5">رقم سند القبض</span>
              <span
                class="inline-block px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-mono tabular-nums font-bold"
              >
                {{ voucher.voucher_number }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 pt-2.5 border-t border-surface-border/60 text-center">
            <div class="p-1.5 rounded-lg bg-surface-section border border-surface-border/70">
              <span class="text-[11px] font-medium text-text-muted block">تاريخ السند</span>
              <span class="font-mono tabular-nums font-bold text-xs text-text-primary">
                {{ formatDateOnly(voucher.voucher_date) }}
              </span>
            </div>

            <div class="p-1.5 rounded-lg bg-surface-section border border-surface-border/70">
              <span class="text-[11px] font-medium text-text-muted block">قناة التحصيل</span>
              <span class="font-bold text-xs text-text-primary truncate block">
                {{ voucher.fund_account_name || voucher.payment_method_lbl }}
              </span>
            </div>

            <div class="p-1.5 rounded-lg bg-primary/10 border border-primary/35">
              <span class="text-[11px] font-semibold text-primary/90 block">قيمة السند المسجلة</span>
              <span class="font-mono tabular-nums font-black text-xs text-primary">
                {{ formatCurrency(voucher.amount) }}
              </span>
            </div>
          </div>

          <!-- الأقساط المرتبطة بهذا السند -->
          <div
            v-if="linkedInstallments.length > 0"
            class="pt-2.5 border-t border-surface-border/60 space-y-1.5"
          >
            <span class="text-[11px] font-medium text-text-muted block">
              الأقساط المسوّاة بموجب هذا السند ({{ linkedInstallments.length }}):
            </span>
            <div class="space-y-1 max-h-28 overflow-y-auto">
              <div
                v-for="lp in linkedInstallments"
                :key="lp.id"
                class="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-surface-section border border-surface-border/70 text-[11px]"
              >
                <div class="flex items-center gap-2">
                  <span class="font-mono tabular-nums font-bold text-primary">
                    {{ lp.installment_label || `قسط #${lp.sale_installment_id}` }}
                  </span>
                  <span class="font-mono tabular-nums text-text-muted">{{ lp.invoice_number }}</span>
                  <span v-if="lp.due_date" class="font-mono tabular-nums text-[10px] text-text-muted">
                    ({{ lp.due_date }})
                  </span>
                </div>
                <span class="font-mono tabular-nums font-bold text-success">
                  {{ formatCurrency(lp.amount) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- =============================================================== -->
        <!-- الوضع الأول: التراجع الكامل وإلغاء السداد                      -->
        <!-- =============================================================== -->
        <div v-if="mode === 'reverse'" class="space-y-3">
          <div
            class="p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs space-y-1.5 text-text-primary"
          >
            <p class="font-black text-danger flex items-center gap-1.5">
              <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <span>تنبيه: هذا الإجراء سيعكس العملية المالية بالكامل</span>
            </p>
            <ul class="list-disc pr-5 space-y-1 text-[11px] text-text-secondary">
              <li>
                سيتم حذف سند القبض رقم
                <strong class="font-mono text-text-primary">{{ voucher.voucher_number }}</strong>
                وعكس قيده المحاسبي من الخزينة/البنك وحساب العميل.
              </li>
              <li>
                سيُعاد مبلغ
                <strong class="font-mono text-danger">{{ formatCurrency(voucher.amount) }}</strong>
                إلى الرصيد المتبقي في القسط/الأقساط أعلاه وتعود لحالة غير مسدد.
              </li>
            </ul>
          </div>

          <p
            v-if="errorMessage"
            class="p-2 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs font-bold"
          >
            {{ errorMessage }}
          </p>

          <div class="flex items-center justify-end gap-2 pt-2 border-t border-surface-border">
            <AppButton
              type="button"
              variant="secondary"
              size="sm"
              @click="closeModal"
              :disabled="submitting"
            >
              إلغاء
            </AppButton>

            <button
              type="button"
              @click="handleReverseSubmit"
              :disabled="submitting"
              class="px-4 py-2 rounded-xl bg-danger hover:bg-danger/90 text-white text-xs font-black transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
            >
              <span v-if="submitting">جارٍ عكس السداد...</span>
              <span v-else>تأكيد التراجع وإلغاء السداد</span>
            </button>
          </div>
        </div>

        <!-- =============================================================== -->
        <!-- الوضع الثاني: تعديل بيانات السداد وإعادة التوزيع المحاسبي       -->
        <!-- =============================================================== -->
        <form v-else @submit.prevent="handleEditSubmit" class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5 pr-0.5">
                طريقة التحصيل <span class="text-danger">*</span>
              </label>
              <div
                class="relative w-full h-10 bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 rounded-lg flex items-center shadow-inner transition-all duration-200 hover:border-primary/60 focus-within:bg-surface-section focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
              >
                <span
                  class="absolute right-3 inset-y-0 flex items-center text-primary pointer-events-none z-10"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                    />
                  </svg>
                </span>

                <select
                  v-model="form.payment_method"
                  @change="handlePaymentMethodChange"
                  class="block w-full h-full pr-9 pl-8 bg-transparent text-text-primary focus:outline-none text-sm font-bold appearance-none cursor-pointer"
                  required
                >
                  <option value="bank" class="bg-surface-section text-text-primary">
                    بنكي (حساب مصرفي / بنكك)
                  </option>
                  <option value="cash" class="bg-surface-section text-text-primary">
                    نقدي (خزينة)
                  </option>
                </select>

                <span
                  class="absolute left-3 inset-y-0 flex items-center text-text-muted pointer-events-none"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2.2"
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </span>
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5 pr-0.5">
                تاريخ التحصيل <span class="text-danger">*</span>
              </label>
              <div
                class="relative w-full h-10 bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 rounded-lg flex items-center shadow-inner transition-all duration-200 hover:border-primary/60 focus-within:bg-surface-section focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
              >
                <input
                  type="date"
                  v-model="form.voucher_date"
                  class="block w-full h-full px-3 bg-transparent text-text-primary focus:outline-none text-sm font-mono font-bold text-right cursor-pointer"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between gap-2 mb-1.5 pr-0.5">
              <label class="text-xs font-semibold text-text-muted tracking-wide">
                {{ form.payment_method === 'cash' ? 'الخزينة المستلمة' : 'الحساب البنكي المستلم' }}
                <span class="text-danger">*</span>
              </label>
              <span
                v-if="isFundAccountLocked"
                class="text-[11px] text-text-muted font-medium shrink-0"
              >
                {{ form.payment_method === 'cash' ? 'مثبتة للمستخدم' : 'مثبت للمستخدم' }}
              </span>
            </div>
            <div
              class="relative w-full h-10 rounded-lg flex items-center transition-all duration-200 overflow-hidden"
              :class="
                isFundAccountLocked
                  ? 'bg-surface-ground/50 border border-dashed border-surface-border cursor-not-allowed'
                  : 'bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 shadow-inner hover:border-primary/60 focus-within:bg-surface-section focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20'
              "
            >
              <span
                class="absolute right-3 inset-y-0 flex items-center pointer-events-none z-10"
                :class="isFundAccountLocked ? 'text-text-muted' : 'text-primary'"
              >
                <svg
                  v-if="isFundAccountLocked"
                  class="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
                <svg
                  v-else-if="form.payment_method === 'bank'"
                  class="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M3 10h18M5 10v8m4-8v8m6-8v8m4-8v8M2 20h20M12 3L2 8h20L12 3z"
                  />
                </svg>
                <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </span>

              <div
                v-if="form.payment_method === 'cash' && authStore.isTreasuryLocked"
                class="w-full h-full pr-9 pl-3 flex items-center select-none cursor-not-allowed"
                title="الخزينة مثبتة لهذا المستخدم ولا يمكن تغييرها"
              >
                <span class="text-sm font-bold text-text-primary truncate">{{
                  lockedTreasuryName
                }}</span>
              </div>
              <div
                v-else-if="form.payment_method === 'bank' && authStore.isBankLocked"
                class="w-full h-full pr-9 pl-3 flex items-center select-none cursor-not-allowed"
                title="الحساب البنكي مثبت لهذا المستخدم ولا يمكن تغييره"
              >
                <span class="text-sm font-bold text-text-primary truncate">{{
                  lockedBankName
                }}</span>
              </div>
              <div v-else class="w-full h-full pr-9 pl-1 flex items-center">
                <TreasuriesDropdown
                  v-if="form.payment_method === 'cash'"
                  id="edit-collect-treasury-id"
                  v-model="selectedFundId"
                  label=""
                  variant="sales"
                  class="w-full bg-transparent modal-embedded-dropdown"
                />
                <BanksDropdown
                  v-else
                  id="edit-collect-bank-id"
                  v-model="selectedFundId"
                  label=""
                  variant="sales"
                  class="w-full bg-transparent modal-embedded-dropdown"
                />
              </div>
            </div>
          </div>

          <div class="border-t border-surface-border/60 pt-3.5">
            <label
              for="edit-collect-amount"
              class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5 pr-0.5"
            >
              المبلغ المحصّل المعدّل <span class="text-danger">*</span>
            </label>
            <div
              class="relative w-full h-12 bg-primary/10 border border-primary/45 rounded-xl flex items-center gap-3 px-3.5 shadow-inner transition-all duration-200 hover:border-primary focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25"
            >
              <AppCurrencyInput
                id="edit-collect-amount"
                v-model="form.amount"
                :precision="2"
                variant="sales"
                placeholder="0.00"
                input-class="h-10 !px-1 !text-right !font-mono !tabular-nums !font-extrabold !text-xl !text-primary placeholder:!font-normal placeholder:!text-text-muted/55"
                required
              />
              <span
                class="shrink-0 text-xs font-bold text-primary bg-primary/15 border border-primary/30 px-2.5 py-1 rounded-md select-none"
              >
                {{ DEFAULT_CURRENCY }}
              </span>
            </div>
            <p v-if="validationErrors?.amount" class="text-danger text-[10px] font-bold mt-1 pr-0.5">
              {{ validationErrors.amount[0] }}
            </p>
            <p class="text-[11px] text-text-muted mt-1.5 pr-0.5">
              سيتم عكس التسوية السابقة وإعادة توزيع المبلغ المعدّل تلقائياً على أقساط العميل من
              الأقدم للأحدث.
            </p>
          </div>

          <div>
            <label
              for="edit-collect-notes"
              class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5 pr-0.5"
            >
              ملاحظات السند
            </label>
            <div
              class="relative w-full bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 rounded-lg p-2.5 shadow-inner transition-all duration-200 hover:border-primary/60 focus-within:bg-surface-section focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
            >
              <textarea
                id="edit-collect-notes"
                v-model="form.notes"
                rows="2"
                placeholder="اكتب ملاحظات السند (اختياري)..."
                class="block w-full min-h-[54px] bg-transparent text-text-primary focus:outline-none text-sm font-medium leading-relaxed placeholder:text-text-muted/60 placeholder:font-normal resize-none text-right"
              ></textarea>
            </div>
          </div>

          <p
            v-if="errorMessage"
            class="p-2 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs font-bold"
          >
            {{ errorMessage }}
          </p>

          <div class="flex items-center justify-end gap-2 pt-2 border-t border-surface-border">
            <AppButton
              type="button"
              variant="secondary"
              size="sm"
              @click="closeModal"
              :disabled="submitting"
            >
              إلغاء
            </AppButton>
            <AppButton type="submit" size="sm" :disabled="submitting">
              <span v-if="submitting">جارٍ حفظ التعديل...</span>
              <span v-else>حفظ التعديل ومزامنة الأقساط</span>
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
import voucherService from '@/services/voucherService'
import { formatCurrency, DEFAULT_CURRENCY } from '@/utils/formatters'
import { useToast } from 'vue-toastification'

import TreasuriesDropdown from '@/components/forms/TreasuriesDropdown.vue'
import BanksDropdown from '@/components/forms/BanksDropdown.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  voucherId: { type: [Number, String], default: null },
  installment: { type: Object, default: null },
  initialMode: { type: String, default: 'edit' },
})

const emit = defineEmits(['update:modelValue', 'updated', 'reversed'])

const toast = useToast()
const authStore = useAuthStore()
const treasuryStore = useTreasuryStore()
const bankStore = useBankStore()

const { treasuries } = storeToRefs(treasuryStore)
const { banks } = storeToRefs(bankStore)

const canEdit = computed(() => authStore.can('receipt_voucher.update'))
const canReverse = computed(() => authStore.can('receipt_voucher.delete'))

const mode = ref('edit')
const loadingVoucher = ref(false)
const submitting = ref(false)
const voucher = ref(null)
const errorMessage = ref(null)
const validationErrors = ref(null)
const selectedFundId = ref('')

const form = ref({
  voucher_type: 'receipt',
  account_id: '',
  sub_ledger_type: 'customer',
  sub_ledger_id: null,
  payment_method: 'bank',
  fund_account_id: '',
  treasury_id: null,
  bank_id: null,
  amount: 0,
  voucher_date: '',
  notes: '',
})

const linkedInstallments = computed(() => {
  return Array.isArray(voucher.value?.installment_payments)
    ? voucher.value.installment_payments
    : []
})

const formatDateOnly = (dateStr) => {
  if (!dateStr) return '-'
  return String(dateStr).split(' ')[0]
}

const isFundAccountLocked = computed(() => {
  return (
    (form.value.payment_method === 'cash' && authStore.isTreasuryLocked) ||
    (form.value.payment_method === 'bank' && authStore.isBankLocked)
  )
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

const syncFundChannel = () => {
  if (form.value.payment_method === 'cash' && authStore.isTreasuryLocked) {
    const target = treasuries.value.find((t) => Number(t.id) === Number(authStore.userTreasuryId))
    form.value.treasury_id = authStore.userTreasuryId
    form.value.bank_id = null
    if (target) form.value.fund_account_id = target.account_id
    return
  }
  if (form.value.payment_method === 'bank' && authStore.isBankLocked) {
    const target = banks.value.find((b) => Number(b.id) === Number(authStore.userBankId))
    form.value.bank_id = authStore.userBankId
    form.value.treasury_id = null
    if (target) form.value.fund_account_id = target.account_id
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
    if (target) {
      form.value.treasury_id = target.id
      form.value.bank_id = null
      form.value.fund_account_id = target.account_id
    }
  } else {
    const target = banks.value.find(
      (b) => b.id == selectedFundId.value || b.account_id == selectedFundId.value,
    )
    if (target) {
      form.value.bank_id = target.id
      form.value.treasury_id = null
      form.value.fund_account_id = target.account_id
    }
  }
}

watch(selectedFundId, syncFundChannel)

const handlePaymentMethodChange = () => {
  selectedFundId.value = ''
  if (form.value.payment_method === 'bank') {
    selectedFundId.value = authStore.isBankLocked
      ? authStore.userBankId
      : authStore.user?.bank_id || banks.value[0]?.id || ''
  } else {
    selectedFundId.value = authStore.isTreasuryLocked
      ? authStore.userTreasuryId
      : authStore.user?.treasury_id || treasuries.value[0]?.id || ''
  }
  syncFundChannel()
}

const loadVoucherData = async () => {
  if (!props.modelValue || !props.voucherId) return

  loadingVoucher.value = true
  errorMessage.value = null
  validationErrors.value = null
  voucher.value = null

  try {
    const response = await voucherService.find(props.voucherId)
    const data = response.data?.data || response.data
    voucher.value = data

    form.value = {
      voucher_type: data.voucher_type || 'receipt',
      account_id: data.account_id,
      sub_ledger_type: data.sub_ledger_type || 'customer',
      sub_ledger_id: data.sub_ledger_id,
      payment_method: data.payment_method || 'bank',
      fund_account_id: data.fund_account_id,
      treasury_id: data.treasury_id || null,
      bank_id: data.bank_id || null,
      amount: Math.round(Number(data.amount || 0) * 100) / 100,
      voucher_date: formatDateOnly(data.voucher_date),
      notes: data.notes || '',
    }

    selectedFundId.value =
      data.payment_method === 'cash'
        ? authStore.isTreasuryLocked
          ? authStore.userTreasuryId
          : data.treasury_id || data.fund_account_id || ''
        : authStore.isBankLocked
          ? authStore.userBankId
          : data.bank_id || data.fund_account_id || ''

    syncFundChannel()
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'تعذر جلب بيانات سند القبض.'
    console.error(err)
  } finally {
    loadingVoucher.value = false
  }
}

watch(
  () => [props.modelValue, props.voucherId, props.initialMode],
  async ([isOpen, vId, initMode]) => {
    if (!isOpen || !vId) return
    mode.value = initMode === 'reverse' && canReverse.value ? 'reverse' : 'edit'
    await loadVoucherData()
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
    if (voucher.value) {
      syncFundChannel()
    }
  }
})

const closeModal = () => {
  if (submitting.value) return
  emit('update:modelValue', false)
}

const handleKeydown = (e) => {
  if (e.key === 'Escape' && props.modelValue) {
    closeModal()
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

const handleEditSubmit = async () => {
  if (!voucher.value) return
  syncFundChannel()

  submitting.value = true
  errorMessage.value = null
  validationErrors.value = null

  try {
    const payload = {
      ...form.value,
      amount: Math.round(Number(form.value.amount || 0) * 100) / 100,
      auto_settle_installments: true,
    }

    const response = await voucherService.update(voucher.value.id, payload)
    toast.success(`تم تعديل السداد (${voucher.value.voucher_number}) ومزامنة الأقساط بنجاح.`)
    emit('updated', response.data?.data || response.data)
    emit('update:modelValue', false)
  } catch (err) {
    if (err.response?.status === 422) {
      validationErrors.value = err.response.data.errors
    }
    errorMessage.value = err.response?.data?.message || 'فشل تعديل بيانات السداد.'
    toast.error(errorMessage.value)
  } finally {
    submitting.value = false
  }
}

const handleReverseSubmit = async () => {
  if (!voucher.value) return

  submitting.value = true
  errorMessage.value = null

  try {
    const voucherNo = voucher.value.voucher_number
    const voucherIdVal = voucher.value.id

    await voucherService.delete(voucherIdVal)
    toast.success(`تم التراجع عن السداد وإلغاء سند القبض (${voucherNo}) وإعادة رصيد القسط بنجاح.`)
    emit('reversed', { voucherId: voucherIdVal, voucherNumber: voucherNo })
    emit('update:modelValue', false)
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'تعذر إلغاء السداد وعكس السند.'
    toast.error(errorMessage.value)
  } finally {
    submitting.value = false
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

:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}

input[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.6;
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
  height: 38px !important;
  min-height: 38px !important;
}

:deep(.modal-embedded-dropdown .p-dropdown-label),
:deep(.modal-embedded-dropdown [data-pc-section='input']) {
  font-size: 0.875rem !important;
  padding: 0 0.25rem !important;
  display: flex !important;
  align-items: center !important;
}
</style>
