<!--src/views/employees/EmployeeForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-4 text-right">
      <!-- الاسم -->
      <div>
        <AppInput
          id="emp-name"
          label="اسم الموظف"
          v-model="form.name"
          placeholder="ادخل اسم الموظف بالكامل"
          required
        />
        <p v-if="fieldError('name')" class="text-danger text-xs mt-1 font-bold">
          {{ fieldError('name') }}
        </p>
      </div>

      <!-- الهاتف والمسمى الوظيفي -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AppInput id="emp-phone" label="رقم الهاتف" v-model="form.phone" placeholder="اختياري" />
        <AppInput
          id="emp-job-title"
          label="المسمى الوظيفي"
          v-model="form.job_title"
          placeholder="مثال: محاسب، أمين مخزن"
        />
      </div>

      <!-- الفرع (مركز التكلفة) -->
      <div v-if="authStore.isBranchLocked || costCenterStore.hasActiveLeafCenters || form.cost_center_id">
        <label class="block text-sm font-medium text-text-secondary mb-1">
          الفرع / مركز التكلفة
          <span
            v-if="!authStore.isBranchLocked && costCenterStore.hasActiveLeafCenters"
            class="text-danger"
            >*</span
          >
        </label>
        <div
          v-if="authStore.isBranchLocked"
          class="flex items-center w-full h-11 px-3 bg-surface-ground/60 border border-dashed border-surface-border rounded-lg text-text-primary font-bold text-sm select-none cursor-not-allowed"
        >
          {{ authStore.userCostCenter?.name || 'فرع المستخدم' }}
          <span class="text-[11px] text-text-muted font-medium mr-auto">مثبت تلقائياً</span>
        </div>
        <CostCentersDropdown
          v-else
          id="emp-cost-center"
          v-model="form.cost_center_id"
          label=""
          :required="costCenterStore.hasActiveLeafCenters"
          :show-clear="!costCenterStore.hasActiveLeafCenters"
          placeholder="اختر فرع الموظف..."
        />
        <p class="text-[11px] text-text-muted mt-1">يُحمَّل مصروف راتب الموظف على هذا الفرع.</p>
        <p v-if="fieldError('cost_center_id')" class="text-danger text-xs mt-1 font-bold">
          {{ fieldError('cost_center_id') }}
        </p>
      </div>

      <!-- الراتب وتاريخ التعيين -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label for="emp-salary" class="block text-sm font-medium text-text-secondary mb-1">
            الراتب الشهري
          </label>
          <input
            id="emp-salary"
            type="number"
            step="0.01"
            min="0"
            v-model="form.basic_salary"
            placeholder="0.00"
            class="block w-full h-11 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono font-bold text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
          <p v-if="fieldError('basic_salary')" class="text-danger text-xs mt-1 font-bold">
            {{ fieldError('basic_salary') }}
          </p>
        </div>

        <div>
          <label for="emp-hire-date" class="block text-sm font-medium text-text-secondary mb-1">
            تاريخ التعيين
          </label>
          <input
            id="emp-hire-date"
            type="date"
            v-model="form.hire_date"
            class="block w-full h-11 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
        </div>
      </div>

      <!-- الرصيد الافتتاحي: مبلغ + له / عليه -->
      <div class="p-3 rounded-xl bg-surface-ground border border-surface-border space-y-2">
        <label for="emp-opening" class="block text-sm font-medium text-text-secondary">
          الرصيد الافتتاحي (اختياري)
        </label>
        <div class="flex flex-wrap items-center gap-3">
          <input
            id="emp-opening"
            type="number"
            step="0.01"
            min="0"
            v-model="form.opening_balance"
            placeholder="0.00"
            class="flex-1 min-w-[140px] h-10 px-3 bg-surface-section border border-surface-border rounded-lg text-text-primary font-mono font-bold text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
          <div class="flex gap-1 p-1 bg-surface-section border border-surface-border rounded-lg">
            <button
              v-for="opt in openingSides"
              :key="opt.value"
              type="button"
              @click="form.opening_balance_side = opt.value"
              :class="[
                'px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer',
                form.opening_balance_side === opt.value
                  ? opt.activeClass
                  : 'text-text-secondary hover:text-text-primary',
              ]"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
        <p class="text-[11px] text-text-muted">
          "له" = مستحقات سابقة للموظف، "عليه" = سلفة سابقة على الموظف.
        </p>
      </div>

      <!-- الشراء على حساب الموظف: عميل مرتبط تُخصم مشترياته الآجلة من الراتب عند الترحيل -->
      <div class="p-3 rounded-xl bg-surface-ground border border-surface-border space-y-2">
        <div class="flex items-center gap-2">
          <input
            id="emp-can-purchase"
            type="checkbox"
            v-model="canPurchase"
            class="w-4 h-4 rounded border-surface-border text-primary accent-primary cursor-pointer"
          />
          <label for="emp-can-purchase" class="text-sm font-bold text-text-primary cursor-pointer select-none">
            يشتري من المحل على حسابه
          </label>
        </div>
        <p class="text-[11px] text-text-muted">ما يشتريه بالآجل يُخصم من راتبه تلقائياً آخر الشهر.</p>

        <!-- إنشاء عميل تلقائياً -->
        <div v-if="form.purchase_mode === 'create'" class="space-y-1.5">
          <label for="emp-price-list" class="block text-xs font-medium text-text-secondary">
            قائمة أسعار الموظف
          </label>
          <select
            id="emp-price-list"
            v-model="form.customer_price_list_id"
            class="block w-full h-10 px-3 bg-surface-section border border-surface-border rounded-lg text-text-primary text-xs font-bold focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none cursor-pointer"
          >
            <option :value="null">بدون قائمة مخصصة (السعر الافتراضي)</option>
            <option v-for="list in priceLists" :key="list.id" :value="list.id">{{ list.name }}</option>
          </select>
          <p class="text-[11px] text-text-muted">
            عند البيع له اختر العميل «{{ form.name?.trim() || 'الموظف' }} (موظف)» في الفاتورة. يُجهَّز تلقائياً عند
            الحفظ.
          </p>
          <button
            type="button"
            class="text-xs font-bold text-primary hover:underline cursor-pointer"
            @click="form.purchase_mode = 'link'"
          >
            له حساب عميل من قبل؟ اختره
          </button>
        </div>

        <!-- ربط عميل موجود -->
        <div v-if="form.purchase_mode === 'link'" class="space-y-1.5">
          <label for="emp-customer" class="block text-xs font-medium text-text-secondary">
            العميل الذي تُسجَّل عليه مشترياته
          </label>
          <CustomersDropdown id="emp-customer" v-model="form.customer_id" />
          <button
            v-if="!linkedCustomer"
            type="button"
            class="text-xs font-bold text-primary hover:underline cursor-pointer"
            @click="form.purchase_mode = 'create'"
          >
            ليس له حساب عميل، جهّزه تلقائياً
          </button>
          <p
            v-if="linkedCustomer && Number(form.customer_id) === Number(linkedCustomer.id)"
            class="text-[11px] text-text-muted"
          >
            مشتريات لم تُخصم بعد:
            <span class="font-mono font-bold text-text-primary">{{ formatCurrency(linkedCustomerBalance) }}</span>
          </p>
        </div>

        <p v-if="fieldError('customer_id')" class="text-danger text-xs font-bold">
          {{ fieldError('customer_id') }}
        </p>
        <p
          v-if="form.purchase_mode === 'none' && linkedCustomer && linkedCustomerBalance > 0"
          class="text-xs font-bold text-warning bg-warning/10 border border-warning/30 rounded-lg px-3 py-2"
        >
          تنبيه: على الموظف مشتريات غير مخصومة {{ formatCurrency(linkedCustomerBalance) }}؛ عند فك الربط لن تُخصم
          من راتبه تلقائياً.
        </p>
        <p v-if="form.purchase_mode !== 'none'" class="text-[11px] text-text-muted">
          لا تستخدم البيع بالأقساط لهذا العميل.
        </p>
      </div>

      <!-- الملاحظات -->
      <div>
        <label for="emp-notes" class="block text-sm font-medium text-text-secondary mb-1">
          ملاحظات (اختياري)
        </label>
        <textarea
          id="emp-notes"
          v-model="form.notes"
          rows="2"
          class="block w-full p-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-xs resize-none"
        ></textarea>
      </div>

      <!-- حالة التفعيل -->
      <div class="space-y-1.5 pt-1">
        <div class="flex items-center gap-2">
          <input
            id="emp-is-active"
            type="checkbox"
            v-model="form.is_active"
            class="w-4 h-4 rounded border-surface-border text-primary accent-primary cursor-pointer"
          />
          <label for="emp-is-active" class="text-sm font-bold text-text-primary cursor-pointer select-none">
            موظف نشط (يظهر في ترحيل الرواتب والسندات)
          </label>
        </div>
        <p
          v-if="isEditing && !form.is_active && currentBalance !== 0"
          class="text-xs font-bold text-warning bg-warning/10 border border-warning/30 rounded-lg px-3 py-2"
        >
          تنبيه: للموظف رصيد {{ currentBalance > 0 ? 'له' : 'عليه' }}
          {{ formatCurrency(Math.abs(currentBalance)) }}؛ يُفضّل تسويته قبل التعطيل.
        </p>
      </div>
    </div>

    <!-- أزرار التحكم -->
    <div class="mt-6 flex justify-end space-x-3 space-x-reverse border-t border-surface-border pt-4">
      <AppButton type="button" variant="secondary" @click="$emit('cancel')"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ الموظف</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { formatCurrency } from '@/utils/formatters'
import priceListService from '@/services/priceListService'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'
import CostCentersDropdown from '@/components/forms/CostCentersDropdown.vue'
import CustomersDropdown from '@/components/forms/CustomersDropdown.vue'

const props = defineProps({
  initialData: { type: Object, default: null },
  isSaving: { type: Boolean, default: false },
  validationErrors: { type: Object, default: null },
})

const emit = defineEmits(['submit', 'cancel'])

const authStore = useAuthStore()
const costCenterStore = useCostCenterStore()

const localErrors = ref({})

const openingSides = [
  { value: 'credit', label: 'له', activeClass: 'bg-success text-white shadow-xs' },
  { value: 'debit', label: 'عليه', activeClass: 'bg-danger text-white shadow-xs' },
]

const createFreshForm = () => ({
  id: null,
  name: '',
  phone: '',
  job_title: '',
  cost_center_id: authStore.isBranchLocked ? authStore.userCostCenterId : null,
  basic_salary: '',
  hire_date: '',
  opening_balance: '',
  opening_balance_side: 'credit',
  is_active: true,
  notes: '',
  purchase_mode: 'none',
  customer_id: null,
  customer_price_list_id: null,
})

const form = ref(createFreshForm())
const isEditing = computed(() => Boolean(form.value.id))
const currentBalance = computed(() => Number(props.initialData?.current_balance || 0))
const priceLists = ref([])

// العميل المرتبط حالياً (من بيانات الموظف المحفوظة)
const linkedCustomer = computed(() => props.initialData?.customer || null)
const linkedCustomerBalance = computed(() => Number(linkedCustomer.value?.current_balance || 0))

// تفعيل الشراء على الحساب: يعود للعميل المرتبط إن وجد، وإلا يُجهَّز عميل جديد تلقائياً عند الحفظ
const canPurchase = computed({
  get: () => form.value.purchase_mode !== 'none',
  set: (enabled) => {
    if (!enabled) {
      form.value.purchase_mode = 'none'
      return
    }
    form.value.purchase_mode = linkedCustomer.value ? 'link' : 'create'
    if (linkedCustomer.value) form.value.customer_id = Number(linkedCustomer.value.id)
  },
})

const fieldError = (key) => localErrors.value[key] || props.validationErrors?.[key]?.[0] || ''

onMounted(() => {
  costCenterStore.fetchLeafCostCenters().catch(() => [])
  priceListService
    .get()
    .then((response) => {
      priceLists.value = response.data?.data || response.data || []
    })
    .catch(() => {
      priceLists.value = []
    })
})

watch(
  () => props.initialData,
  (data) => {
    if (!data) {
      form.value = createFreshForm()
      return
    }
    const opening = Number(data.opening_balance || 0)
    form.value = {
      id: data.id,
      name: data.name || '',
      phone: data.phone || '',
      job_title: data.job_title || '',
      cost_center_id: data.cost_center_id ? Number(data.cost_center_id) : null,
      basic_salary: data.basic_salary ?? '',
      hire_date: data.hire_date || '',
      opening_balance: opening !== 0 ? Math.abs(opening) : '',
      opening_balance_side: opening < 0 ? 'debit' : 'credit',
      is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
      notes: data.notes || '',
      purchase_mode: data.customer_id ? 'link' : 'none',
      customer_id: data.customer_id ? Number(data.customer_id) : null,
      customer_price_list_id: null,
    }
  },
  { immediate: true },
)

const handleSubmit = () => {
  localErrors.value = {}

  if (!form.value.name || !form.value.name.trim()) {
    localErrors.value.name = 'اسم الموظف مطلوب.'
    return
  }

  const salary = form.value.basic_salary === '' ? 0 : Number(form.value.basic_salary)
  if (!Number.isFinite(salary) || salary < 0) {
    localErrors.value.basic_salary = 'الراتب يجب أن يكون رقماً موجباً.'
    return
  }

  const opening = form.value.opening_balance === '' ? 0 : Math.abs(Number(form.value.opening_balance))

  if (form.value.purchase_mode === 'link' && !form.value.customer_id) {
    localErrors.value.customer_id = 'اختر العميل المرتبط بمشتريات الموظف.'
    return
  }

  // none = فك الربط، create = إنشاء عميل تلقائياً، link = ربط العميل المختار
  const purchasePayload =
    form.value.purchase_mode === 'create'
      ? { create_customer: true, customer_price_list_id: form.value.customer_price_list_id || null }
      : { customer_id: form.value.purchase_mode === 'link' ? Number(form.value.customer_id) : null }

  emit('submit', {
    ...purchasePayload,
    id: form.value.id,
    name: form.value.name.trim(),
    phone: form.value.phone ? String(form.value.phone).trim() : null,
    job_title: form.value.job_title ? String(form.value.job_title).trim() : null,
    cost_center_id: authStore.isBranchLocked
      ? authStore.userCostCenterId
      : form.value.cost_center_id
        ? Number(form.value.cost_center_id)
        : null,
    basic_salary: salary,
    hire_date: form.value.hire_date || null,
    opening_balance: Number.isFinite(opening) ? opening : 0,
    opening_balance_side: form.value.opening_balance_side,
    is_active: Boolean(form.value.is_active),
    notes: form.value.notes ? String(form.value.notes).trim() : null,
  })
}
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}
</style>
