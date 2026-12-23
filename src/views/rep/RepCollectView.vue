<!-- src/views/rep/RepCollectView.vue -->
<!-- تسجيل تحصيل من عميل (أو تعديل مسودة تحصيل): الفاتورة ← المبلغ ← طريقة الدفع ← مراجعة وإرسال للمحاسب -->
<template>
  <div class="space-y-3">
    <!-- تحميل -->
    <div v-if="loading" class="space-y-3">
      <SkeletonCard class="h-20" />
      <SkeletonCard class="h-40" />
    </div>

    <!-- خطأ تحميل -->
    <div
      v-else-if="loadError"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ loadError }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="load"
      >
        إعادة المحاولة
      </button>
    </div>

    <!-- تم الإرسال -->
    <section
      v-else-if="step === 'done'"
      class="rounded-xl border border-surface-border bg-surface-section p-6 text-center space-y-4"
    >
      <div
        class="mx-auto h-16 w-16 rounded-full bg-success/15 text-success flex items-center justify-center"
      >
        <CheckIcon class="h-9 w-9" />
      </div>
      <div>
        <p class="text-lg font-black">{{ isEdit ? 'تم تعديل التحصيل' : 'تم إرسال التحصيل' }}</p>
        <p class="text-2xl font-black text-success mt-1">
          {{ formatCurrency(savedReceipt?.amount) }}
        </p>
        <p class="text-xs text-text-muted mt-1">
          {{ customer?.name }}
          <template v-if="savedReceipt?.target_sale_number">
            · فاتورة {{ savedReceipt.target_sale_number }}</template
          >
        </p>
        <AppBadge variant="warning" size="md" pill class="mt-3">بانتظار تأكيد المحاسب</AppBadge>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <RouterLink
          :to="{ name: 'RepCustomerDetails', params: { id: customerId } }"
          class="py-3 rounded-xl border border-surface-border font-bold text-sm"
        >
          بطاقة العميل
        </RouterLink>
        <RouterLink
          :to="{ name: 'RepReceipts' }"
          class="py-3 rounded-xl bg-primary text-white font-bold text-sm"
        >
          تحصيلاتي
        </RouterLink>
      </div>
    </section>

    <template v-else-if="details">
      <!-- تحصيل سابق لم يكتمل إرساله (انقطاع الشبكة) -->
      <div
        v-if="pendingRestore"
        class="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-2"
      >
        <p class="text-sm font-bold">
          لديك تحصيل بمبلغ {{ formatCurrency(pendingRestore.form.amount) }} لم يتأكد إرساله.
        </p>
        <div class="flex gap-2">
          <button
            type="button"
            class="flex-1 py-2 rounded-lg bg-primary text-white text-sm font-bold"
            @click="restorePending"
          >
            استكماله
          </button>
          <button
            type="button"
            class="flex-1 py-2 rounded-lg border border-surface-border text-sm font-bold"
            @click="discardPending"
          >
            تجاهله
          </button>
        </div>
      </div>

      <!-- العميل -->
      <section
        class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
      >
        <div
          class="h-10 w-10 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black"
        >
          {{ customer.name.charAt(0) }}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-black truncate">{{ customer.name }}</p>
          <p class="text-[11px] text-text-muted">
            الرصيد {{ formatCurrency(customer.current_balance) }}
          </p>
        </div>
      </section>

      <!-- لا توجد طريقة تحصيل متاحة لحساب المندوب -->
      <div
        v-if="!methods.cash && !methods.bank"
        class="rounded-xl border border-danger/40 bg-danger/10 p-4 text-sm font-bold text-danger"
      >
        لم تُحدَّد خزينة أو حساب بنكي لحسابك لاستلام التحصيلات. تواصل مع مدير النظام.
      </div>

      <template v-else>
        <!-- 1. الفاتورة -->
        <section v-if="details.installments_enabled && invoices.length > 0" class="space-y-2">
          <h2 class="text-xs font-black text-text-muted px-1">1. عن أي فاتورة حصّلت؟</h2>
          <button
            v-for="invoice in invoices"
            :key="invoice.id"
            type="button"
            :disabled="invoice.available <= 0"
            class="w-full text-right rounded-xl border-2 bg-surface-section p-3 flex items-center gap-3 transition-colors disabled:opacity-50"
            :class="form.target_sale_id === invoice.id ? 'border-primary' : 'border-surface-border'"
            @click="selectInvoice(invoice)"
          >
            <span
              class="h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center"
              :class="
                form.target_sale_id === invoice.id ? 'border-primary' : 'border-surface-border'
              "
            >
              <span
                v-if="form.target_sale_id === invoice.id"
                class="h-2.5 w-2.5 rounded-full bg-primary"
              ></span>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-sm font-black">فاتورة {{ invoice.invoice_number }}</span>
              <span class="block text-[11px] text-text-muted">
                {{ invoice.invoice_date }}
                <template v-if="invoice.next_due_date">
                  · القسط القادم {{ invoice.next_due_date }}</template
                >
              </span>
              <span
                v-if="invoice.pendingOthers > 0"
                class="block text-[11px] text-warning font-bold"
              >
                بانتظار التأكيد {{ formatCurrency(invoice.pendingOthers) }}
              </span>
            </span>
            <span class="text-left shrink-0">
              <span class="block text-sm font-black">{{ formatCurrency(invoice.available) }}</span>
              <AppBadge v-if="invoice.overdue_amount > 0" variant="danger" size="xs" pill>
                متأخر {{ formatCurrency(invoice.overdue_amount) }}
              </AppBadge>
              <span v-else-if="invoice.available <= 0" class="block text-[10px] text-text-muted"
                >مغطاة</span
              >
            </span>
          </button>
          <p v-if="errors.target_sale_id" class="text-xs font-bold text-danger px-1">
            {{ errors.target_sale_id }}
          </p>
        </section>

        <!-- 2. المبلغ -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3 space-y-2">
          <h2 class="text-xs font-black text-text-muted">
            {{ requireInvoice ? '2.' : '1.' }} المبلغ المستلم
          </h2>
          <div class="relative">
            <input
              ref="amountInput"
              v-model="amountText"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              placeholder="0"
              class="w-full rounded-xl border border-surface-border bg-surface-card text-text-primary text-3xl font-black text-center py-4 pl-16 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/40"
              :class="{ 'border-danger': errors.amount }"
            />
            <span
              class="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-text-muted"
            >
              {{ DEFAULT_CURRENCY }}
            </span>
          </div>

          <div v-if="selectedInvoice" class="flex gap-2 overflow-x-auto no-scrollbar">
            <button
              v-for="chip in amountChips"
              :key="chip.key"
              type="button"
              class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border border-surface-border bg-surface-card text-text-secondary"
              @click="setAmount(chip.value)"
            >
              {{ chip.label }} {{ formatCurrency(chip.value) }}
            </button>
          </div>

          <p v-if="selectedInvoice" class="text-[11px] text-text-muted">
            الحد الأقصى لهذه الفاتورة {{ formatCurrency(selectedInvoice.available) }}
          </p>
          <p v-if="errors.amount" class="text-xs font-bold text-danger">{{ errors.amount }}</p>
        </section>

        <!-- 3. طريقة الدفع -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3 space-y-2">
          <h2 class="text-xs font-black text-text-muted">
            {{ requireInvoice ? '3.' : '2.' }} طريقة الدفع
          </h2>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="method in paymentMethods"
              :key="method.key"
              type="button"
              :disabled="!method.enabled"
              class="py-3 rounded-xl border-2 font-bold text-sm flex flex-col items-center gap-0.5 disabled:opacity-40"
              :class="
                form.payment_method === method.key
                  ? 'border-primary text-primary bg-primary/10'
                  : 'border-surface-border'
              "
              @click="form.payment_method = method.key"
            >
              <component :is="method.icon" class="h-5 w-5" />
              {{ method.label }}
              <span class="text-[10px] font-normal text-text-muted">{{ method.hint }}</span>
            </button>
          </div>
          <p v-if="errors.payment_method" class="text-xs font-bold text-danger">
            {{ errors.payment_method }}
          </p>
        </section>

        <!-- ملاحظة -->
        <section class="rounded-xl border border-surface-border bg-surface-section p-3">
          <label for="receipt-notes" class="text-xs font-black text-text-muted"
            >ملاحظة (اختياري)</label
          >
          <textarea
            id="receipt-notes"
            v-model="form.notes"
            rows="2"
            maxlength="500"
            placeholder="مثال: رقم إشعار التحويل"
            class="mt-1 w-full rounded-xl border border-surface-border bg-surface-card text-text-primary text-sm p-2.5 focus:outline-none focus:ring-2 focus:ring-primary/40"
          ></textarea>
        </section>

        <p
          v-if="generalError"
          class="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-bold text-danger"
        >
          {{ generalError }}
        </p>

        <!-- زر المتابعة الثابت -->
        <div class="fixed inset-x-0 bottom-16 z-20 px-3 pb-[env(safe-area-inset-bottom)]">
          <div class="mx-auto max-w-md">
            <button
              type="button"
              class="w-full py-3.5 rounded-xl bg-primary text-white font-black text-base shadow-lg disabled:opacity-50"
              :disabled="submitting"
              @click="openReview"
            >
              مراجعة التحصيل {{ amountValue > 0 ? formatCurrency(amountValue) : '' }}
            </button>
          </div>
        </div>
        <div class="h-16"></div>
      </template>
    </template>

    <!-- نافذة المراجعة قبل الإرسال -->
    <div
      v-if="step === 'review'"
      class="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
      @click.self="step = 'form'"
    >
      <div
        class="w-full max-w-md rounded-t-2xl bg-surface-section border-t border-surface-border p-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <p class="text-base font-black text-center">تأكيد التحصيل</p>
        <dl class="rounded-xl bg-surface-ground p-3 space-y-2 text-sm">
          <div class="flex justify-between gap-2">
            <dt class="text-text-muted">العميل</dt>
            <dd class="font-bold text-left">{{ customer.name }}</dd>
          </div>
          <div v-if="selectedInvoice" class="flex justify-between gap-2">
            <dt class="text-text-muted">الفاتورة</dt>
            <dd class="font-bold">{{ selectedInvoice.invoice_number }}</dd>
          </div>
          <div v-else class="flex justify-between gap-2">
            <dt class="text-text-muted">النوع</dt>
            <dd class="font-bold">دفعة على الحساب</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-text-muted">طريقة الدفع</dt>
            <dd class="font-bold">{{ form.payment_method === 'bank' ? 'تحويل بنكي' : 'نقداً' }}</dd>
          </div>
          <div class="flex justify-between gap-2 border-t border-surface-border pt-2">
            <dt class="text-text-muted">المبلغ</dt>
            <dd class="text-lg font-black text-success">{{ formatCurrency(amountValue) }}</dd>
          </div>
        </dl>
        <p class="text-[11px] text-text-muted text-center">
          يُرسل للمحاسب كمسودة، ولا يُخصم من رصيد العميل إلا بعد تأكيده.
        </p>
        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            class="py-3 rounded-xl border border-surface-border font-bold"
            :disabled="submitting"
            @click="step = 'form'"
          >
            رجوع
          </button>
          <button
            type="button"
            class="py-3 rounded-xl bg-primary text-white font-black flex items-center justify-center gap-2 disabled:opacity-60"
            :disabled="submitting"
            @click="submit"
          >
            <ArrowPathIcon v-if="submitting" class="h-5 w-5 animate-spin" />
            {{ isEdit ? 'حفظ التعديل' : 'إرسال' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRepPortalStore } from '@/stores/repPortalStore'
import repPortalService from '@/services/repPortalService'
import { formatCurrency, DEFAULT_CURRENCY } from '@/utils/formatters'
import { generateRequestId } from '@/utils/requestId'
import { parseDecimalInput } from '@/utils/numberInput'
import AppBadge from '@/components/ui/AppBadge.vue'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import {
  CheckIcon,
  ArrowPathIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
} from '@heroicons/vue/24/outline'

const route = useRoute()
const repStore = useRepPortalStore()
const { customerDetails: details } = storeToRefs(repStore)

const isEdit = computed(() => Boolean(route.params.voucherId))
const customerId = ref(route.params.id ? Number(route.params.id) : null)

const loading = ref(true)
const loadError = ref('')
const editingVoucher = ref(null)
const step = ref('form')
const submitting = ref(false)
const generalError = ref('')
const savedReceipt = ref(null)
const pendingRestore = ref(null)
const amountInput = ref(null)

const requestId = ref(generateRequestId())
const amountText = ref('')
const form = reactive({ target_sale_id: null, payment_method: null, notes: '' })
const errors = reactive({ target_sale_id: '', amount: '', payment_method: '' })

const customer = computed(() => details.value?.customer)
const methods = computed(() => repStore.collectionMethods)

const pendingKey = computed(() => `rep_receipt_pending_${customerId.value}`)

const amountValue = computed(() => parseDecimalInput(amountText.value))

// الفواتير المفتوحة مع المتاح للتحصيل = المتبقي - التحصيلات المعلقة الأخرى (يُستثنى السند الجاري تعديله)
const invoices = computed(() =>
  (details.value?.open_invoices ?? []).map((invoice) => {
    const pending = Number(invoice.pending_collection_amount ?? 0)
    const ownAmount =
      isEdit.value && editingVoucher.value?.target_sale_id === invoice.id
        ? Number(editingVoucher.value.amount)
        : 0
    const pendingOthers = Math.max(0, Math.round((pending - ownAmount) * 100) / 100)
    const available = Math.max(
      0,
      Math.round((Number(invoice.remaining_amount) - pendingOthers) * 100) / 100,
    )
    return { ...invoice, pendingOthers, available }
  }),
)

const requireInvoice = computed(
  () => Boolean(details.value?.installments_enabled) && invoices.value.length > 0,
)
const selectedInvoice = computed(
  () => invoices.value.find((i) => i.id === form.target_sale_id) || null,
)

const amountChips = computed(() => {
  const invoice = selectedInvoice.value
  if (!invoice) return []
  const chips = []
  const nextOpen = (invoice.installments ?? []).find(
    (i) => ['pending', 'partial'].includes(i.status) && Number(i.remaining_amount) > 0,
  )
  if (invoice.overdue_amount > 0) {
    chips.push({
      key: 'overdue',
      label: 'المتأخر',
      value: Math.min(invoice.overdue_amount, invoice.available),
    })
  } else if (nextOpen) {
    chips.push({
      key: 'next',
      label: 'القسط القادم',
      value: Math.min(Number(nextOpen.remaining_amount), invoice.available),
    })
  }
  chips.push({ key: 'all', label: 'كامل المتبقي', value: invoice.available })
  return chips.filter(
    (c, idx, arr) => c.value > 0 && arr.findIndex((x) => x.value === c.value) === idx,
  )
})

const paymentMethods = computed(() => [
  {
    key: 'cash',
    label: 'نقداً',
    hint: methods.value.treasury_name || 'غير متاح',
    icon: BanknotesIcon,
    enabled: methods.value.cash,
  },
  {
    key: 'bank',
    label: 'تحويل بنكي',
    hint: methods.value.bank_name || 'غير متاح',
    icon: BuildingLibraryIcon,
    enabled: methods.value.bank,
  },
])

const setAmount = (value) => {
  amountText.value = String(value)
  errors.amount = ''
}

const selectInvoice = (invoice) => {
  form.target_sale_id = invoice.id
  errors.target_sale_id = ''
  // تعبئة المبلغ المقترح عند الاختيار (المتأخر ثم القسط القادم) مع ترك حرية التعديل
  if (!amountText.value || amountValue.value > invoice.available) {
    const suggestion = amountChips.value[0]?.value
    if (suggestion) setAmount(suggestion)
  }
}

const clearErrors = () => {
  errors.target_sale_id = ''
  errors.amount = ''
  errors.payment_method = ''
  generalError.value = ''
}

const validate = () => {
  clearErrors()
  if (requireInvoice.value && !selectedInvoice.value) {
    errors.target_sale_id = 'اختر الفاتورة التي حصّلت عنها.'
  }
  if (amountValue.value <= 0) {
    errors.amount = 'أدخل المبلغ المستلم.'
  } else if (selectedInvoice.value && amountValue.value - selectedInvoice.value.available > 0.009) {
    errors.amount = `المتاح لهذه الفاتورة ${formatCurrency(selectedInvoice.value.available)} فقط.`
  }
  if (!form.payment_method) {
    errors.payment_method = 'اختر طريقة الدفع.'
  }
  return !errors.target_sale_id && !errors.amount && !errors.payment_method
}

const openReview = () => {
  if (validate()) step.value = 'review'
}

const buildPayload = () => ({
  target_sale_id: selectedInvoice.value?.id ?? null,
  amount: amountValue.value,
  payment_method: form.payment_method,
  notes: form.notes?.trim() || null,
})

const submit = async () => {
  submitting.value = true
  generalError.value = ''
  const payload = buildPayload()

  // حفظ الطلب محلياً قبل الإرسال: إن انقطعت الشبكة يُستكمل بنفس المعرّف دون تكرار عند الخادم
  if (!isEdit.value) {
    localStorage.setItem(
      pendingKey.value,
      JSON.stringify({ uuid: requestId.value, form: { ...payload, amount: amountValue.value } }),
    )
  }

  try {
    const result = isEdit.value
      ? await repStore.saveReceipt(payload, editingVoucher.value.id)
      : await repStore.saveReceipt({
          ...payload,
          uuid: requestId.value,
          customer_id: customerId.value,
        })
    savedReceipt.value = result.data
    localStorage.removeItem(pendingKey.value)
    step.value = 'done'
  } catch (error) {
    step.value = 'form'
    const response = error?.response
    if (response?.status === 422) {
      localStorage.removeItem(pendingKey.value)
      const fieldErrors = response.data?.errors || {}
      errors.target_sale_id = fieldErrors.target_sale_id?.[0] || ''
      errors.amount = fieldErrors.amount?.[0] || ''
      errors.payment_method = fieldErrors.payment_method?.[0] || ''
      if (!errors.target_sale_id && !errors.amount && !errors.payment_method) {
        generalError.value = response.data?.message || 'تعذر حفظ التحصيل.'
      }
      // تحديث المتاح على الفواتير (قد يكون تغيّر من المكتب)
      repStore.fetchCustomer(customerId.value)
    } else if (response?.status === 403) {
      localStorage.removeItem(pendingKey.value)
      generalError.value = response.data?.message || 'لا يمكن تعديل هذا التحصيل بعد تأكيده.'
    } else {
      generalError.value =
        'تعذر الاتصال بالخادم. التحصيل محفوظ على جهازك، أعد المحاولة عند توفر الشبكة.'
    }
  } finally {
    submitting.value = false
  }
}

const applyFormValues = (values) => {
  form.target_sale_id = values.target_sale_id ?? null
  form.payment_method = values.payment_method ?? form.payment_method
  form.notes = values.notes ?? ''
  amountText.value = values.amount ? String(values.amount) : ''
}

const restorePending = () => {
  requestId.value = pendingRestore.value.uuid
  applyFormValues(pendingRestore.value.form)
  pendingRestore.value = null
}

const discardPending = () => {
  localStorage.removeItem(pendingKey.value)
  pendingRestore.value = null
}

const defaultMethod = () => {
  if (methods.value.cash) return 'cash'
  if (methods.value.bank) return 'bank'
  return null
}

const load = async () => {
  loading.value = true
  loadError.value = ''
  try {
    if (!repStore.summary) await repStore.fetchSummary()

    if (isEdit.value) {
      const response = await repPortalService.getReceipt(route.params.voucherId)
      editingVoucher.value = response.data.data
      customerId.value = editingVoucher.value.customer?.id
      if (!editingVoucher.value.can_edit) {
        loadError.value = 'تم تأكيد هذا التحصيل من المحاسب ولا يمكن تعديله.'
        return
      }
    }

    await repStore.fetchCustomer(customerId.value)
    if (!details.value) {
      loadError.value = repStore.error || 'تعذر تحميل بيانات العميل.'
      return
    }

    form.payment_method = defaultMethod()

    if (isEdit.value) {
      applyFormValues(editingVoucher.value)
    } else {
      const stored = localStorage.getItem(pendingKey.value)
      pendingRestore.value = stored ? JSON.parse(stored) : null

      // اختيار الفاتورة القادمة من بطاقة العميل، أو الوحيدة المتاحة تلقائياً
      const presetId = route.query.sale ? Number(route.query.sale) : null
      const preset =
        invoices.value.find((i) => i.id === presetId && i.available > 0) ||
        (invoices.value.filter((i) => i.available > 0).length === 1
          ? invoices.value.find((i) => i.available > 0)
          : null)
      if (preset) selectInvoice(preset)
    }
  } catch (error) {
    loadError.value = error?.response?.data?.message || 'تعذر تحميل البيانات. تحقق من الشبكة.'
  } finally {
    loading.value = false
  }
}

watch(amountText, () => {
  if (errors.amount) errors.amount = ''
})

onMounted(load)
</script>
