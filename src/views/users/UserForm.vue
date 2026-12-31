<!--src/views/users/UserForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" class="text-right font-sans" dir="rtl">
    <div class="space-y-4">
      <!-- 1. البيانات الأساسية والصلاحية -->
      <section class="rounded-xl border border-surface-border/70 bg-surface-ground/35 p-4 space-y-3.5">
        <h4 class="text-xs font-bold text-primary tracking-wide">
          البيانات الأساسية والصلاحية
        </h4>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <AppInput
            id="user-full-name"
            label="الاسم الكامل"
            v-model="form.full_name"
            placeholder="ادخل الاسم الكامل"
            required
          />

          <AppInput
            id="user-username"
            label="اسم المستخدم"
            v-model="form.username"
            placeholder="مثال: ahmed.ali"
            dir="ltr"
            input-class="text-left font-mono"
            required
          />

          <AppInput
            id="user-phone"
            label="رقم الهاتف / واتساب (اختياري)"
            v-model="form.phone"
            placeholder="مثال: 249922621110"
            dir="ltr"
            input-class="text-left font-mono"
          />

          <RolesDropdown
            id="user-role"
            label="الدور"
            v-model="form.roles[0]"
            placeholder="اختر دوراً..."
            required
          />

          <div class="md:col-span-2">
            <AppDropdown
              id="user-type"
              label="نوع المستخدم الوظيفي"
              v-model="form.type"
              :options="userTypes"
              option-label="name"
              option-value="id"
              placeholder="اختر نوع المستخدم الوظيفي..."
              :show-clear="false"
              required
            />
          </div>
        </div>
      </section>

      <!-- 2. إعدادات الربط الافتراضي -->
      <section class="rounded-xl border border-surface-border/70 bg-surface-ground/35 p-4 space-y-3.5">
        <h4 class="text-xs font-bold text-primary tracking-wide">
          إعدادات الربط الافتراضي ونطاق الصلاحية (اختياري)
        </h4>
        <p class="text-[11px] text-text-muted leading-relaxed -mt-2">
          ترك أي حقل فارغاً يمنح المستخدم صلاحية مفتوحة للاختيار والتعامل مع جميع السجلات، بينما
          تحديد قيمة له يُقيّد المستخدم بالعمل عليها فقط (مع السماح بالتحويل المالي لخزنة أو بنك آخر
          دون الاطلاع على رصيده أو كشف حسابه).
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <StoresDropdown
            id="user-store"
            label="المخزن الافتراضي"
            v-model="form.store_id"
          />

          <TreasuriesDropdown
            id="user-treasury"
            label="الخزنة الافتراضية"
            v-model="form.treasury_id"
          />

          <BanksDropdown
            id="user-bank"
            label="البنك الافتراضي"
            v-model="form.bank_id"
          />

          <CostCentersDropdown
            id="user-cost-center"
            label="مركز التكلفة / الفرع"
            v-model="form.cost_center_id"
            placeholder="عام / كل الفروع (مدير أو محاسب)"
          />

          <div v-if="settingStore.isRepresentativesEnabled" class="md:col-span-2">
            <SalesRepresentativesDropdown
              id="user-sales-rep"
              label="مندوب المبيعات المرتبط (اختياري)"
              v-model="form.sales_representative_id"
              placeholder="بدون ربط بمندوب مبيعات..."
            />
          </div>
        </div>

        <div class="space-y-1">
          <PriceListsDropdown
            id="user-price-list"
            label="سعر البيع الافتراضي"
            v-model="form.price_list_id"
            placeholder="بدون تحديد (حسب العميل ثم السعر الأساسي)"
          />
          <p class="text-[11px] text-text-muted leading-relaxed pr-1">
            عند التحديد ينزل سعر هذه الفئة وحده في فواتير المستخدم، ويمكنه تعديله داخل الفاتورة.
            والصنف الذي لا سعر له في الفئة يُباع بالسعر الأساسي.
          </p>
        </div>

        <div v-if="canLinkEmployee" class="space-y-1">
          <EmployeesDropdown
            id="user-employee"
            label="الموظف المرتبط (اختياري)"
            v-model="form.employee_id"
            :current-employee="initialData?.employee || null"
            placeholder="بدون ربط بموظف..."
          />
          <p class="text-[11px] text-text-muted leading-relaxed pr-1">
            عند الربط تظهر للمستخدم شاشة «حسابي» وفيها راتبه وسلفه ومشترياته هو فقط. ولإخفاء حسابات
            بقية الموظفين عنه تأكد أن دوره لا يملك صلاحية عرض الموظفين.
          </p>
        </div>

        <!-- خيار تفعيل الرقابة المخزنية -->
        <label
          for="user-stock-control"
          class="flex items-start gap-3 p-3 rounded-lg border border-surface-border/70 bg-surface-section/60 hover:border-primary/40 transition-colors cursor-pointer select-none"
        >
          <input
            type="checkbox"
            id="user-stock-control"
            v-model="form.stock_control"
            class="mt-0.5 w-4 h-4 rounded border-surface-border bg-surface-ground text-primary accent-primary focus:ring-primary/20 cursor-pointer shrink-0"
          />
          <div class="flex flex-col">
            <span class="text-xs font-bold text-text-primary">
              تفعيل الرقابة على المخزون (التحكم بالمخزون)
            </span>
            <span class="text-[11px] text-text-muted mt-0.5 leading-relaxed">
              عند التفعيل، لن يتمكن المستخدم من إتمام عمليات البيع إذا كان رصيد الصنف غير كافٍ أو
              مصفراً في المخزن.
            </span>
          </div>
        </label>
      </section>

      <!-- 3. كلمة المرور الأولى (للمستخدم الجديد فقط؛ وبعدها «إعادة تعيين كلمة المرور» من القائمة) -->
      <section
        v-if="!form.id"
        class="rounded-xl border border-surface-border/70 bg-surface-ground/35 p-4 space-y-3.5"
      >
        <h4 class="text-xs font-bold text-primary tracking-wide">كلمة المرور الأولى</h4>
        <p class="text-[11px] text-text-muted leading-relaxed -mt-2">
          سيختار المستخدم كلمته الخاصة عند أول دخول.
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <AppInput
            id="user-password"
            label="كلمة المرور"
            type="password"
            v-model="form.password"
            placeholder="••••••••"
            required
            autocomplete="new-password"
          />
          <AppInput
            id="user-password-confirmation"
            label="تأكيد كلمة المرور"
            type="password"
            v-model="form.password_confirmation"
            placeholder="••••••••"
            required
            autocomplete="new-password"
          />
        </div>
      </section>
    </div>

    <!-- شريط الأزرار الثابت أسفل النافذة -->
    <div
      class="sticky -bottom-5 -mx-6 mt-5 px-6 py-3.5 bg-surface-section border-t border-surface-border flex justify-end gap-3 z-10"
    >
      <AppButton type="button" variant="secondary" @click="$emit('cancel')" :disabled="isSaving">
        تراجع
      </AppButton>

      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>{{ form.id ? 'حفظ التعديلات' : 'حفظ المستخدم' }}</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useSettingStore } from '@/stores/settingStore'
import { useAuthStore } from '@/stores/authStore'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import RolesDropdown from '@/components/forms/RolesDropdown.vue'
import StoresDropdown from '@/components/forms/StoresDropdown.vue'
import TreasuriesDropdown from '@/components/forms/TreasuriesDropdown.vue'
import BanksDropdown from '@/components/forms/BanksDropdown.vue'
import CostCentersDropdown from '@/components/forms/CostCentersDropdown.vue'
import SalesRepresentativesDropdown from '@/components/forms/SalesRepresentativesDropdown.vue'
import PriceListsDropdown from '@/components/forms/PriceListsDropdown.vue'
import EmployeesDropdown from '@/components/forms/EmployeesDropdown.vue'

const settingStore = useSettingStore()
const authStore = useAuthStore()

// قائمة الموظفين تتطلب صلاحية عرضهم؛ بدونها يُخفى الحقل ويبقى الربط القائم كما هو
const canLinkEmployee = computed(() => authStore.can('employee.view'))

const props = defineProps({
  initialData: {
    type: Object,
    default: () => ({}),
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['submit', 'cancel'])

const userTypes = [
  { id: 'regular', name: 'مستخدم عادي / إداري' },
  { id: 'designer', name: 'مصمم' },
  { id: 'technician', name: 'فني تنفيذ' },
]

const form = ref({
  id: null,
  full_name: '',
  username: '',
  phone: '',
  password: '',
  password_confirmation: '',
  roles: [],
  type: 'regular',
  store_id: null,
  treasury_id: null,
  bank_id: null,
  cost_center_id: null,
  sales_representative_id: null,
  employee_id: null,
  price_list_id: null,
  stock_control: false,
})

watch(
  () => props.initialData,
  (newData) => {
    if (newData && newData.id) {
      form.value = {
        id: newData.id,
        full_name: newData.full_name,
        username: newData.username,
        phone: newData.phone || '',
        password: '',
        password_confirmation: '',
        roles: newData.roles ? newData.roles.map((r) => r.name) : [],
        type: newData.type || 'regular',
        store_id: newData.store_id || null,
        treasury_id: newData.treasury_id || null,
        bank_id: newData.bank_id || null,
        cost_center_id: newData.cost_center_id ? Number(newData.cost_center_id) : null,
        sales_representative_id: newData.sales_representative_id
          ? Number(newData.sales_representative_id)
          : null,
        employee_id: newData.employee_id ? Number(newData.employee_id) : null,
        price_list_id: newData.price_list_id ? Number(newData.price_list_id) : null,
        stock_control: Boolean(newData.stock_control),
      }
    } else {
      form.value = {
        id: null,
        full_name: '',
        username: '',
        phone: '',
        password: '',
        password_confirmation: '',
        roles: [],
        type: 'regular',
        store_id: null,
        treasury_id: null,
        bank_id: null,
        cost_center_id: null,
        sales_representative_id: null,
        employee_id: null,
        price_list_id: null,
        stock_control: false,
      }
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  const payload = {
    ...form.value,
    phone: form.value.phone ? String(form.value.phone).trim() : null,
    cost_center_id: form.value.cost_center_id ? Number(form.value.cost_center_id) : null,
    price_list_id: form.value.price_list_id ? Number(form.value.price_list_id) : null,
  }

  if (settingStore.isRepresentativesEnabled) {
    payload.sales_representative_id = form.value.sales_representative_id
      ? Number(form.value.sales_representative_id)
      : null
  } else {
    delete payload.sales_representative_id
  }

  if (canLinkEmployee.value) {
    payload.employee_id = form.value.employee_id ? Number(form.value.employee_id) : null
  } else {
    delete payload.employee_id
  }

  if (payload.id && !payload.password) {
    delete payload.password
    delete payload.password_confirmation
  }

  emit('submit', payload)
}
</script>
