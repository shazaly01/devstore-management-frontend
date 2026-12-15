<template>
  <form @submit.prevent="handleSubmit">
    <div class="space-y-5">
      <div>
        <AppInput
          id="account-name"
          label="اسم الحساب المالي"
          v-model="form.name"
          placeholder="أدخل اسم الحساب بالكامل (مثال: الأصول المتداولة)"
          required
        />
        <p v-if="errors.name" class="text-rose-500 text-xs mt-1 font-bold">
          اسم الحساب المالي مطلوب ولا يمكن تركه فارغاً.
        </p>
        <p
          v-else-if="getServerValidationError('name')"
          class="text-rose-500 text-xs mt-1 font-bold"
        >
          {{ getServerValidationError('name') }}
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <AppDropdown
            id="account-type"
            label="نوع الحساب"
            v-model="form.type"
            :options="accountTypes"
            required
          />
          <p v-if="errors.type" class="text-rose-500 text-xs mt-1 font-bold">
            نوع الحساب المختار غير صالح أو لم يتم تحديده.
          </p>
          <p
            v-else-if="getServerValidationError('type')"
            class="text-rose-500 text-xs mt-1 font-bold"
          >
            {{ getServerValidationError('type') }}
          </p>
        </div>

        <div>
          <AppDropdown
            id="account-parent"
            label="الحساب الرئيسي (الأب)"
            v-model="form.parent_id"
            :options="parentOptions"
            placeholder="حساب رئيسي جذر (بدون أب)"
          />
          <p
            v-if="getServerValidationError('parent_id')"
            class="text-rose-500 text-xs mt-1 font-bold"
          >
            {{ getServerValidationError('parent_id') }}
          </p>
        </div>
      </div>

      <div
        v-if="!form.id"
        class="p-3 rounded-lg bg-info/10 border border-info/25 text-xs text-text-secondary font-medium"
      >
        ملاحظة محاسبية: يتم إثبات الأرصدة الافتتاحية للحسابات العامة (كالأصول الثابتة ورأس المال) من
        شاشة <strong>دفتر القيود اليومية</strong> باختيار نوع
        <strong>قيد رصيد افتتاحي</strong> لضمان توازن القيد المزدوج.
      </div>

      <div class="pt-3 border-t border-surface-border/60">
        <label class="flex items-center space-x-3 space-x-reverse cursor-pointer select-none">
          <input
            type="checkbox"
            id="account-requires-cost-center"
            v-model="form.requires_cost_center"
            class="w-4 h-4 rounded border-surface-border bg-surface-ground text-primary focus:ring-primary/20 cursor-pointer accent-primary"
          />
          <div class="flex flex-col pr-2">
            <span class="text-sm font-bold text-text-primary">
              إلزام تحديد مركز تكلفة عند الترحيل على هذا الحساب
            </span>
            <span class="text-xs text-text-muted mt-0.5">
              عند التفعيل، لن يُسمح بترحيل أي قيد أو سند على هذا الحساب دون اختيار مركز تكلفة.
            </span>
          </div>
        </label>
      </div>
    </div>

    <div class="mt-8 flex justify-end space-x-3 space-x-reverse">
      <AppButton type="button" variant="secondary" @click="handleCancel"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ الحساب</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch, reactive, computed } from 'vue'
import { useAccountStore } from '@/stores/accountStore'

// استيراد مكونات النظام القياسية المعتمدة (تم استبعاد AppSelect المفقود)
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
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
})

const emit = defineEmits(['submit', 'cancel'])

const accountStore = useAccountStore()

// إدارة حالات الخطأ والتحقق اليدوي المتطابق مع رسائل Laravel الفردية
const errors = reactive({
  name: false,
  type: false,
})

// مصفوفة الخيارات الخاصة بأنواع الحسابات المعتمدة داخل الـ Request Rule
const accountTypes = ref([
  { value: 'normal', label: 'عام / عادي', name: 'عام / عادي' },
  { value: 'cash', label: 'خزينة / نقدي', name: 'خزينة / نقدي' },
  { value: 'bank', label: 'بنكي', name: 'بنكي' },
  { value: 'customer', label: 'عملاء', name: 'عملاء' },
  { value: 'supplier', label: 'موردين', name: 'موردين' },
  { value: 'expense', label: 'مصروفات', name: 'مصروفات' },
  { value: 'income', label: 'إيرادات', name: 'إيرادات' },
])

// تجهيز كائن البيانات النظيفة
const createFreshForm = () => ({
  id: null,
  name: '',
  parent_id: '',
  type: 'normal',
  requires_cost_center: false,
  opening_balance: 0,
})

const form = ref(createFreshForm())

// دالة لجلب أخطاء التحقق الواردة من السيرفر
const getServerValidationError = (field) => {
  if (accountStore.validationErrors && accountStore.validationErrors[field]) {
    return accountStore.validationErrors[field][0]
  }
  return null
}

// تسوية الحسابات المتاحة لشجرة الخيارات ومنع الحلقات اللانهائية
const parentOptions = computed(() => {
  const flattenAccounts = (list, result = []) => {
    list.forEach((acc) => {
      if (!form.value.id || acc.id !== form.value.id) {
        result.push({
          id: acc.id,
          value: acc.id,
          name: `${acc.code} - ${acc.name}`,
          label: `${acc.code} - ${acc.name}`,
        })
        if (acc.children && acc.children.length > 0) {
          flattenAccounts(acc.children, result)
        }
      }
    })
    return result
  }
  return flattenAccounts(accountStore.accounts)
})

// مراقبة التهيئة للتعديل أو الإضافة السريعة مع الفروع
watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      form.value = {
        id: newData.id || null,
        name: newData.name || '',
        parent_id: newData.parent_id || '',
        type: newData.type || 'normal',
        requires_cost_center: Boolean(newData.requires_cost_center),
        opening_balance: newData.opening_balance || 0,
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

// دالة الفحص اليدوي والإرسال النظيف
const handleSubmit = () => {
  errors.name = false
  errors.type = false

  accountStore.validationErrors = null

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = true
    return
  }

  const validTypes = ['cash', 'bank', 'customer', 'supplier', 'expense', 'income', 'normal']
  if (!form.value.type || !validTypes.includes(form.value.type)) {
    errors.type = true
    return
  }

  const payload = {
    ...form.value,
    parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
    requires_cost_center: Boolean(form.value.requires_cost_center),
    opening_balance: 0,
  }

  emit('submit', payload)
}

const handleCancel = () => {
  emit('cancel')
}
</script>
