<!--src/views/vouchers/VoucherForm.vue-->
<template>
  <form @submit.prevent="handleSubmit()" class="space-y-3 text-right font-sans" dir="rtl">
    <!-- تنبيه واضح عند تعديل مسودة سند غير معتمد -->
    <div
      v-if="isEditingDraft"
      class="px-3 py-2 rounded-xl bg-warning/15 border border-warning/40 text-warning text-xs font-bold flex items-center gap-2"
    >
      <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z"
        />
      </svg>
      <span>هذا السند مسودة ولم يؤثر بعد على الأرصدة أو القيود اليومية أو تسوية الأقساط.</span>
    </div>

    <!-- الصف الأول: طريقة الدفع + تاريخ السند -->
    <div
      class="p-3 bg-surface-header/60 rounded-xl border border-surface-border shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-2.5"
    >
      <!-- طريقة الدفع والنقدية -->
      <div class="relative w-full">
        <label class="block text-[11px] font-bold text-text-secondary mb-1 pr-1">
          طريقة الدفع والنقدية <span class="text-danger">*</span>
        </label>
        <div
          class="relative w-full h-9 bg-surface-card border border-surface-border rounded-lg flex items-center shadow-2xs transition-all duration-200 hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        >
          <span
            class="absolute right-2.5 inset-y-0 flex items-center text-primary pointer-events-none z-10"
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
            class="block w-full h-full pr-8 pl-8 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer"
            required
          >
            <option value="cash" class="bg-surface-section text-text-primary">نقدي (خزينة)</option>
            <option value="bank" class="bg-surface-section text-text-primary">
              بنكي (حساب مصرفي)
            </option>
          </select>

          <span
            class="absolute left-3 inset-y-0 flex items-center text-text-muted pointer-events-none text-[9px]"
          >
            ▼
          </span>
        </div>
        <p
          v-if="validationErrors?.payment_method"
          class="text-danger text-[10px] font-bold mt-0.5 pr-1"
        >
          {{ validationErrors.payment_method[0] }}
        </p>
      </div>

      <!-- تاريخ السند ووقت الاستحقاق -->
      <div class="relative w-full">
        <label class="block text-[11px] font-bold text-text-secondary mb-1 pr-1">
          تاريخ السند ووقت الاستحقاق <span class="text-danger">*</span>
        </label>
        <div
          class="relative w-full h-9 bg-surface-card border border-surface-border rounded-lg flex items-center shadow-2xs transition-all duration-200 hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        >
          <input
            type="date"
            v-model="form.voucher_date"
            class="block w-full h-full pr-3 pl-24 bg-transparent text-text-primary focus:outline-none text-xs font-mono font-bold text-right cursor-pointer"
            required
          />

          <span
            class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none gap-1 text-xs z-10"
          >
            <span class="font-medium text-[10px]">تاريخ القيد</span>
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </span>
        </div>
        <p
          v-if="validationErrors?.voucher_date || validationErrors?.entry_date"
          class="text-danger text-[10px] font-bold mt-0.5 pr-1"
        >
          {{ validationErrors.voucher_date?.[0] || validationErrors.entry_date?.[0] }}
        </p>
      </div>
    </div>

    <!-- أطراف القيد المحاسبي -->
    <div
      class="p-3 bg-surface-section rounded-xl border border-surface-border shadow-2xs space-y-2.5"
    >
      <!-- الطرف الأول لقناة النقدية: (صرف من / إيراد لـ) -->
      <div class="relative w-full">
        <label class="block text-[11px] font-bold text-text-secondary mb-1 pr-1">
          {{ fundAccountLabel }}
        </label>
        <div
          class="relative w-full h-9 bg-surface-card border border-primary/50 focus-within:border-primary rounded-lg flex items-center shadow-2xs transition-all focus-within:ring-2 focus-within:ring-primary/20 overflow-hidden"
        >
          <span
            class="absolute right-2.5 inset-y-0 flex items-center text-primary pointer-events-none z-10"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </span>
          <div
            v-if="form.payment_method === 'cash' && authStore.isTreasuryLocked"
            class="w-full h-full pr-8 pl-2 flex items-center justify-between bg-surface-ground/75 select-none cursor-not-allowed"
            title="الخزينة مثبتة لهذا المستخدم ولا يمكن تغييرها"
          >
            <span class="text-xs font-bold text-text-primary truncate">{{
              lockedTreasuryName
            }}</span>
            <span class="text-[10px] text-text-muted font-medium shrink-0">مثبتة للمستخدم</span>
          </div>
          <div
            v-else-if="form.payment_method === 'bank' && authStore.isBankLocked"
            class="w-full h-full pr-8 pl-2 flex items-center justify-between bg-surface-ground/75 select-none cursor-not-allowed"
            title="الحساب البنكي مثبت لهذا المستخدم ولا يمكن تغييره"
          >
            <span class="text-xs font-bold text-text-primary truncate">{{
              lockedBankName
            }}</span>
            <span class="text-[10px] text-text-muted font-medium shrink-0">مثبت للمستخدم</span>
          </div>
          <div v-else class="w-full h-full pr-8 pl-1 flex items-center">
            <TreasuriesDropdown
              v-if="form.payment_method === 'cash'"
              id="fund-treasury-id"
              v-model="form.fund_account_id"
              label=""
              variant="sales"
              class="w-full bg-transparent header-embedded-dropdown"
            />
            <BanksDropdown
              v-else-if="form.payment_method === 'bank'"
              id="fund-bank-id"
              v-model="form.fund_account_id"
              label=""
              variant="sales"
              class="w-full bg-transparent header-embedded-dropdown"
            />
          </div>
        </div>
        <p
          v-if="validationErrors?.fund_account_id"
          class="text-danger text-[10px] font-bold mt-0.5 pr-1"
        >
          {{ validationErrors.fund_account_id[0] }}
        </p>
      </div>

      <!-- الطرف الثاني للشجرة والحسابات المساعدة -->
      <VoucherSubLedgerDropdown
        v-model:subLedgerType="form.sub_ledger_type"
        v-model:subLedgerId="form.sub_ledger_id"
        v-model:accountId="form.account_id"
        :voucher-type="form.voucher_type"
        :label="targetAccountLabel"
        :accounts="accounts"
        :validationErrors="validationErrors"
      />

      <!-- مركز التكلفة (مقفول لموظف الفرع، وإلزامي للمدير عند وجود مراكز نشطة) -->
      <div
        v-if="authStore.isBranchLocked || costCenterStore.hasActiveLeafCenters || form.cost_center_id"
        class="relative w-full"
      >
        <label class="block text-[11px] font-bold text-text-secondary mb-1 pr-1">
          مركز التكلفة / الفرع
          <span
            v-if="!authStore.isBranchLocked && costCenterStore.hasActiveLeafCenters"
            class="text-danger"
            >*</span
          >
        </label>
        <div
          v-if="authStore.isBranchLocked"
          class="relative w-full h-9 px-3 bg-surface-ground/70 border border-surface-border rounded-lg flex items-center justify-between text-xs font-bold text-text-primary select-none"
        >
          <span>{{ authStore.userCostCenter?.name || 'مركز التكلفة المحدد للمستخدم' }}</span>
          <span class="text-[10px] text-text-muted font-medium">مثبت تلقائياً</span>
        </div>
        <div
          v-else
          class="relative w-full h-9 bg-surface-card border border-surface-border rounded-lg flex items-center shadow-2xs transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 overflow-hidden"
        >
          <div class="w-full h-full px-2 flex items-center">
            <CostCentersDropdown
              id="voucher-cost-center-id"
              v-model="form.cost_center_id"
              variant="sales"
              label=""
              :required="costCenterStore.hasActiveLeafCenters"
              :show-clear="!costCenterStore.hasActiveLeafCenters"
              placeholder="اختر مركز التكلفة..."
              class="w-full bg-transparent header-embedded-dropdown"
            />
          </div>
        </div>
        <p
          v-if="validationErrors?.cost_center_id"
          class="text-danger text-[10px] font-bold mt-0.5 pr-1"
        >
          {{ validationErrors.cost_center_id[0] }}
        </p>
      </div>

      <!-- مندوب التحصيل (يظهر فقط في سند قبض العميل عند تفعيل نظام المناديب) -->
      <div
        v-if="settingStore.isRepresentativesEnabled && form.voucher_type === 'receipt' && isCustomerTarget"
        class="relative w-full"
      >
        <label class="block text-[11px] font-bold text-text-secondary mb-1 pr-1">
          مندوب التحصيل (اختياري)
        </label>
        <SalesRepresentativesDropdown
          id="voucher-sales-rep-id"
          v-model="form.sales_representative_id"
          placeholder="اختر المندوب المحصّل (اختياري)..."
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
          v-if="validationErrors?.sales_representative_id"
          class="text-danger text-[10px] font-bold mt-0.5 pr-1"
        >
          {{ validationErrors.sales_representative_id[0] }}
        </p>
      </div>

      <!-- خيار التسوية التلقائية للأقساط (يظهر حصراً في سند القبض عند تفعيل نظام الأقساط ووجود أقساط قائمة على العميل) -->
      <div
        v-if="showInstallmentSettlementBox"
        class="p-2.5 rounded-xl bg-primary/8 border border-primary/30 space-y-2 transition-all"
      >
        <div class="flex items-start justify-between gap-2">
          <label class="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              v-model="form.auto_settle_installments"
              class="mt-0.5 rounded border-surface-border text-primary focus:ring-primary/20 w-4 h-4 cursor-pointer accent-primary"
            />
            <div class="space-y-0.5">
              <span class="block text-xs font-black text-text-primary">
                تسوية أقساط العميل المستحقة تلقائياً (الأقدم فالأحدث)
              </span>
              <span class="block text-[11px] text-text-secondary">
                يوجد
                <strong class="font-mono text-primary">{{
                  customerOpenInstallments.length
                }}</strong>
                قسط مفتوح على هذا العميل بإجمالي متبقٍ:
                <strong class="font-mono text-warning">
                  {{ formatCurrency(totalCustomerOpenInstallments) }}
                </strong>
              </span>
            </div>
          </label>

          <button
            v-if="customerOpenInstallments.length > 0"
            type="button"
            @click="showCustomerInstallmentsPreview = !showCustomerInstallmentsPreview"
            class="px-2 py-1 rounded-lg bg-surface-card hover:bg-primary hover:text-white border border-surface-border text-[10px] font-bold text-text-secondary transition-colors cursor-pointer shrink-0"
          >
            {{ showCustomerInstallmentsPreview ? 'إخفاء الأقساط' : 'عرض الأقساط' }}
          </button>
        </div>

        <!-- معاينة مختصرة لأقساط العميل المفتوحة عند الطلب -->
        <div
          v-if="showCustomerInstallmentsPreview && customerOpenInstallments.length > 0"
          class="border border-surface-border rounded-lg overflow-hidden bg-surface-card text-[11px]"
        >
          <div
            v-for="inst in customerOpenInstallments"
            :key="inst.id"
            class="flex items-center justify-between px-2.5 py-1.5 border-b border-surface-border/60 last:border-b-0"
          >
            <div class="flex items-center gap-2">
              <span class="font-mono font-black text-primary">{{ inst.label }}</span>
              <span class="text-text-muted font-mono">{{ inst.invoice_number }}</span>
              <span
                class="font-mono text-[10px]"
                :class="inst.is_overdue ? 'text-danger font-bold' : 'text-text-secondary'"
              >
                ({{ inst.due_date }})
              </span>
            </div>
            <span class="font-mono font-bold text-text-primary">
              {{ formatCurrency(inst.remaining_amount) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- القيمة المالية والبيان التفصيلي -->
    <div
      class="p-3 bg-surface-section rounded-xl border border-surface-border shadow-2xs space-y-2.5"
    >
      <!-- القيمة المالية البارزة -->
      <div class="w-full max-w-xs">
        <label
          for="voucher-amount"
          class="block text-[11px] font-black text-text-primary mb-1 pr-1"
        >
          المبلغ المالي المعتمد <span class="text-danger">*</span>
        </label>
        <div
          class="relative w-full h-10 bg-primary/10 border border-primary/40 rounded-xl flex items-center shadow-2xs transition-all duration-200 hover:border-primary focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 px-2.5"
        >
          <span class="text-primary font-mono font-black text-xs ml-2 select-none">#</span>
          <AppCurrencyInput
            id="voucher-amount"
            v-model="form.amount"
            variant="sales"
            placeholder="0.00"
            input-class="h-9 !px-1 !text-left !font-mono !font-black !text-base !text-primary"
            required
          />
        </div>
        <p v-if="validationErrors?.amount" class="text-danger text-[10px] font-bold mt-0.5 pr-1">
          {{ validationErrors.amount[0] }}
        </p>
      </div>

      <!-- البيان والشرح التفصيلي -->
      <div class="relative w-full">
        <label
          for="voucher-notes"
          class="block text-[11px] font-bold text-text-secondary mb-1 pr-1"
        >
          البيان والشرح التفصيلي للمستند
        </label>
        <div
          class="relative w-full bg-surface-card border border-surface-border rounded-lg p-2 transition-all duration-200 hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 shadow-2xs"
        >
          <textarea
            id="voucher-notes"
            v-model="form.notes"
            placeholder="اكتب هنا تفاصيل سبب الصرف أو القبض بشكل دقيق لدعم التقرير المالي المحاسبي..."
            rows="2"
            class="block w-full min-h-[58px] bg-transparent text-text-primary focus:outline-none text-xs font-medium placeholder:text-text-muted resize-none text-right"
          ></textarea>
        </div>
        <p v-if="validationErrors?.notes" class="text-danger text-[10px] font-bold mt-0.5 pr-1">
          {{ validationErrors.notes[0] }}
        </p>
      </div>
    </div>

    <!-- أزرار التحكم -->
    <div class="flex flex-wrap justify-end items-center gap-2.5 border-t border-surface-border pt-3 mt-1">
      <AppButton
        type="button"
        variant="secondary"
        size="sm"
        @click="handleCancel"
        :disabled="isSaving"
      >
        إلغاء المعاملة
      </AppButton>
      <AppButton
        v-if="canSaveAsDraft"
        type="button"
        variant="outline"
        size="sm"
        class="!border-warning !text-warning hover:!bg-warning/10"
        @click="handleSubmit('draft')"
        :disabled="isSaving"
      >
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>{{ isEditingDraft ? 'تحديث المسودة' : 'حفظ كمسودة' }}</span>
      </AppButton>
      <AppButton
        v-if="canSaveConfirmed"
        type="button"
        size="sm"
        @click="handleSubmit('confirmed')"
        :disabled="isSaving"
      >
        <span v-if="isSaving">جاري ترحيل السند...</span>
        <span v-else>{{
          isEditingConfirmed ? 'تحديث السند المعتمد' : 'حفظ واعتماد المستند المالي'
        }}</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch, onMounted, computed } from 'vue'
import { storeToRefs } from 'pinia'

import { useTreasuryStore } from '@/stores/treasuryStore'
import { useBankStore } from '@/stores/bankStore'
import { useSettingStore } from '@/stores/settingStore'
import { useInstallmentStore } from '@/stores/installmentStore'
import { useAuthStore } from '@/stores/authStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useCustomerStore } from '@/stores/customerStore'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import { formatCurrency } from '@/utils/formatters'

import TreasuriesDropdown from '@/components/forms/TreasuriesDropdown.vue'
import BanksDropdown from '@/components/forms/BanksDropdown.vue'
import CostCentersDropdown from '@/components/forms/CostCentersDropdown.vue'
import SalesRepresentativesDropdown from '@/components/forms/SalesRepresentativesDropdown.vue'
import VoucherSubLedgerDropdown from '@/components/forms/VoucherSubLedgerDropdown.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  initialData: {
    type: Object,
    default: null,
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
  accounts: {
    type: Array,
    required: true,
  },
  validationErrors: {
    type: Object,
    default: null,
  },
  isTypeDisabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['submit', 'cancel'])

const treasuryStore = useTreasuryStore()
const bankStore = useBankStore()
const settingStore = useSettingStore()
const installmentStore = useInstallmentStore()
const authStore = useAuthStore()
const costCenterStore = useCostCenterStore()
const customerStore = useCustomerStore()
const salesRepStore = useSalesRepresentativeStore()

const { banks } = storeToRefs(bankStore)
const { treasuries } = storeToRefs(treasuryStore)
const { customerOpenInstallments } = storeToRefs(installmentStore)

const permissionPrefix = computed(() =>
  form.value.voucher_type === 'receipt' ? 'receipt_voucher' : 'payment_voucher',
)

const isEditingDraft = computed(
  () => Boolean(form.value.id) && props.initialData?.status === 'draft',
)

const isEditingConfirmed = computed(
  () => Boolean(form.value.id) && props.initialData?.status !== 'draft',
)

const canSaveAsDraft = computed(() => {
  const prefix = permissionPrefix.value
  if (!form.value.id) {
    return (
      authStore.can(`${prefix}.draft`) ||
      authStore.can(`${prefix}.create`) ||
      authStore.can(`${prefix}.confirm`)
    )
  }
  if (isEditingDraft.value) {
    return (
      authStore.can(`${prefix}.draft`) ||
      authStore.can(`${prefix}.confirm`) ||
      authStore.can(`${prefix}.update`)
    )
  }
  return false
})

const canSaveConfirmed = computed(() => {
  const prefix = permissionPrefix.value
  if (!form.value.id) {
    return authStore.can(`${prefix}.create`) || authStore.can(`${prefix}.confirm`)
  }
  if (isEditingDraft.value) {
    return authStore.can(`${prefix}.confirm`)
  }
  return authStore.can(`${prefix}.update`)
})

const showCustomerInstallmentsPreview = ref(false)

const fundAccountLabel = computed(() => {
  const isCash = form.value.payment_method === 'cash'
  if (form.value.voucher_type === 'payment') {
    return isCash ? 'صرف من الخزنة *' : 'صرف من البنك *'
  } else {
    return isCash ? 'إيراد للخزنة *' : 'إيراد للبنك *'
  }
})

const targetAccountLabel = computed(() => {
  return form.value.voucher_type === 'payment' ? 'إلى حساب *' : 'من حساب *'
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

const resolveDefaultPaymentMethod = () =>
  authStore.isTreasuryLocked && !authStore.isBankLocked ? 'cash' : 'bank'

const createFreshForm = () => {
  const today = new Date().toISOString().split('T')[0]
  const defaultMethod = resolveDefaultPaymentMethod()
  const defaultTreasuryId =
    defaultMethod === 'cash' && authStore.isTreasuryLocked ? authStore.userTreasuryId : null
  const defaultBankId =
    defaultMethod === 'bank' && authStore.isBankLocked ? authStore.userBankId : null
  return {
    id: null,
    voucher_type: 'payment',
    account_id: '',
    cost_center_id: authStore.isBranchLocked ? authStore.userCostCenterId : null,
    sales_representative_id: null,
    sub_ledger_type: '',
    sub_ledger_id: null,
    payment_method: defaultMethod,
    fund_account_id: defaultTreasuryId || defaultBankId || '',
    treasury_id: defaultTreasuryId,
    bank_id: defaultBankId,
    amount: '',
    voucher_date: today,
    notes: '',
    auto_settle_installments: false,
  }
}

const form = ref(createFreshForm())

const isCustomerTarget = computed(() => {
  const normalized = String(form.value.sub_ledger_type || '').toLowerCase()
  return normalized === 'customer' || normalized === 'client' || normalized.endsWith('\\customer')
})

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

const showInstallmentSettlementBox = computed(() => {
  if (!settingStore.isInstallmentsEnabled) return false
  if (form.value.voucher_type !== 'receipt') return false
  if (!isCustomerTarget.value || !form.value.sub_ledger_id) return false
  return customerOpenInstallments.value.length > 0 || Boolean(form.value.auto_settle_installments)
})

const totalCustomerOpenInstallments = computed(() => {
  const sum = customerOpenInstallments.value.reduce(
    (acc, item) => acc + (Number(item.remaining_amount) || 0),
    0,
  )
  return Math.round(sum * 100) / 100
})

onMounted(async () => {
  try {
    const promises = [
      settingStore.fetchRuntimeSettings(),
      costCenterStore.fetchLeafCostCenters().catch(() => []),
    ]
    if (treasuries.value.length === 0)
      promises.push(treasuryStore.fetchTreasuries(1, { per_page: 1000 }))
    if (banks.value.length === 0) promises.push(bankStore.fetchBanks(1, { per_page: 1000 }))

    await Promise.all(promises)
  } catch (err) {
    console.error('Failed to load fund account data for voucher form:', err)
  }
})

watch(
  () => [
    form.value.voucher_type,
    settingStore.isRepresentativesEnabled,
    isCustomerTarget.value,
    form.value.sub_ledger_id,
  ],
  ([voucherType, repsEnabled, isCustomer, subLedgerId]) => {
    if (!repsEnabled || voucherType !== 'receipt' || !isCustomer || !subLedgerId) {
      if (!form.value.id) {
        form.value.sales_representative_id = null
      }
      return
    }

    if (!form.value.id) {
      const cust = customerStore.customers?.find((c) => Number(c.id) === Number(subLedgerId))
      form.value.sales_representative_id = cust?.sales_representative_id || null
    }
  },
)

watch(
  () => [
    form.value.voucher_type,
    settingStore.isInstallmentsEnabled,
    isCustomerTarget.value,
    form.value.sub_ledger_id,
  ],
  async ([voucherType, enabled, isCustomer, subLedgerId]) => {
    showCustomerInstallmentsPreview.value = false

    if (!enabled || voucherType !== 'receipt' || !isCustomer || !subLedgerId) {
      customerOpenInstallments.value = []
      if (!form.value.id) {
        form.value.auto_settle_installments = false
      }
      return
    }

    const list = await installmentStore.fetchCustomerInstallments(subLedgerId)
    if (!form.value.id) {
      form.value.auto_settle_installments = Array.isArray(list) && list.length > 0
    }
  },
)

watch(
  () => form.value.fund_account_id,
  (newVal) => {
    if (!newVal) {
      form.value.treasury_id = null
      form.value.bank_id = null
      return
    }

    if (form.value.payment_method === 'cash') {
      const target = treasuries.value.find((t) => t.account_id == newVal || t.id == newVal)
      if (target) {
        form.value.treasury_id = target.id
        if (form.value.fund_account_id == target.account_id && target.id !== target.account_id) {
          form.value.fund_account_id = target.id
        }
      }
    } else if (form.value.payment_method === 'bank') {
      const target = banks.value.find((b) => b.account_id == newVal || b.id == newVal)
      if (target) {
        form.value.bank_id = target.id
        if (form.value.fund_account_id == target.account_id && target.id !== target.account_id) {
          form.value.fund_account_id = target.id
        }
      }
    }
  },
)

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      let formattedDate = ''
      if (newData.voucher_date) {
        formattedDate = newData.voucher_date.split(' ')[0]
      }

      const resolvedPaymentMethod = newData.payment_method || resolveDefaultPaymentMethod()
      let fundAccountId = newData.fund_account_id || ''
      let resolvedTreasuryId = newData.treasury_id || null
      let resolvedBankId = newData.bank_id || null

      if (resolvedPaymentMethod === 'cash') {
        if (authStore.isTreasuryLocked) {
          resolvedTreasuryId = authStore.userTreasuryId
          fundAccountId = authStore.userTreasuryId
        } else if (newData.treasury_id) {
          fundAccountId = newData.treasury_id
        }
      } else if (resolvedPaymentMethod === 'bank') {
        if (authStore.isBankLocked) {
          resolvedBankId = authStore.userBankId
          fundAccountId = authStore.userBankId
        } else if (newData.bank_id) {
          fundAccountId = newData.bank_id
        }
      }

      const hasLinkedPayments =
        Array.isArray(newData.installment_payments) && newData.installment_payments.length > 0

      form.value = {
        id: newData.id,
        voucher_type: newData.voucher_type || 'payment',
        status: newData.status || 'confirmed',
        account_id: newData.account_id || '',
        cost_center_id: authStore.isBranchLocked
          ? authStore.userCostCenterId
          : newData.cost_center_id
            ? Number(newData.cost_center_id)
            : null,
        sales_representative_id: newData.sales_representative_id || null,
        sub_ledger_type: newData.sub_ledger_type || '',
        sub_ledger_id: newData.sub_ledger_id || null,
        payment_method: resolvedPaymentMethod,
        fund_account_id: fundAccountId,
        treasury_id: resolvedTreasuryId,
        bank_id: resolvedBankId,
        amount: newData.amount !== undefined ? newData.amount : '',
        voucher_date: formattedDate || createFreshForm().voucher_date,
        notes: newData.notes || '',
        auto_settle_installments: hasLinkedPayments || Boolean(newData.auto_settle_installments),
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handlePaymentMethodChange = () => {
  if (form.value.payment_method === 'cash' && authStore.isTreasuryLocked) {
    form.value.fund_account_id = authStore.userTreasuryId
    form.value.treasury_id = authStore.userTreasuryId
    form.value.bank_id = null
    return
  }
  if (form.value.payment_method === 'bank' && authStore.isBankLocked) {
    form.value.fund_account_id = authStore.userBankId
    form.value.bank_id = authStore.userBankId
    form.value.treasury_id = null
    return
  }
  form.value.fund_account_id = ''
  form.value.treasury_id = null
  form.value.bank_id = null
}

const handleSubmit = (requestedStatus = null) => {
  const targetStatus =
    requestedStatus || (canSaveConfirmed.value ? 'confirmed' : canSaveAsDraft.value ? 'draft' : null)

  if (!targetStatus) return
  if (targetStatus === 'draft' && !canSaveAsDraft.value) return
  if (targetStatus === 'confirmed' && !canSaveConfirmed.value) return

  const submissionData = {
    ...form.value,
    status: targetStatus,
    cost_center_id: authStore.isBranchLocked
      ? authStore.userCostCenterId
      : form.value.cost_center_id
        ? Number(form.value.cost_center_id)
        : null,
  }

  if (form.value.payment_method === 'cash') {
    const resolvedTreasuryId = authStore.isTreasuryLocked
      ? authStore.userTreasuryId
      : form.value.fund_account_id
    submissionData.treasury_id = authStore.isTreasuryLocked
      ? authStore.userTreasuryId
      : submissionData.treasury_id
    const target = treasuries.value.find(
      (t) => t.id == resolvedTreasuryId || t.account_id == resolvedTreasuryId,
    )
    if (target) submissionData.fund_account_id = target.account_id
  } else if (form.value.payment_method === 'bank') {
    const resolvedBankId = authStore.isBankLocked
      ? authStore.userBankId
      : form.value.fund_account_id
    submissionData.bank_id = authStore.isBankLocked
      ? authStore.userBankId
      : submissionData.bank_id
    const target = banks.value.find(
      (b) => b.id == resolvedBankId || b.account_id == resolvedBankId,
    )
    if (target) submissionData.fund_account_id = target.account_id
  }

  if (settingStore.isInstallmentsEnabled && form.value.voucher_type === 'receipt') {
    submissionData.auto_settle_installments = Boolean(form.value.auto_settle_installments)
  } else {
    delete submissionData.auto_settle_installments
  }

  if (
    !settingStore.isRepresentativesEnabled ||
    form.value.voucher_type !== 'receipt' ||
    !isCustomerTarget.value
  ) {
    delete submissionData.sales_representative_id
  }

  emit('submit', submissionData)
}

const handleCancel = () => {
  emit('cancel')
}
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}

input[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.6;
}

:deep(.header-embedded-dropdown .p-dropdown),
:deep(.header-embedded-dropdown [data-pc-name='dropdown']),
:deep(.header-embedded-dropdown [data-pc-section='root']),
:deep(.header-embedded-dropdown div.inline-flex) {
  background: transparent !important;
  background-color: transparent !important;
  border: none !important;
  box-shadow: none !important;
  outline: none !important;
  height: 36px !important;
  min-height: 36px !important;
}

:deep(.header-embedded-dropdown .p-dropdown-label),
:deep(.header-embedded-dropdown [data-pc-section='input']) {
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  padding: 0 0.25rem !important;
  display: flex !important;
  align-items: center !important;
}
</style>
