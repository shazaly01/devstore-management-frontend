<!--src/views/suppliers/SupplierForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-5 text-right">
      <div>
        <AppInput
          id="supplier-name"
          label="اسم المورد"
          v-model="form.name"
          placeholder="ادخل اسم المورد أو الشركة الموردة"
          required
        />
        <p v-if="errors.name" class="text-danger text-xs mt-1 font-bold">
          اسم المورد مطلوب وإلزامي.
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <AppInput
          id="supplier-phone"
          label="رقم الهاتف"
          v-model="form.phone"
          placeholder="ادخل رقم الهاتف (اختياري)"
        />

        <AppInput
          id="supplier-tax-number"
          label="الرقم الضريبي (Tax Number)"
          v-model="form.tax_number"
          placeholder="ادخل الرقم الضريبي للمورد (اختياري)"
        />
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label for="supplier-opening-balance" class="block text-xs font-semibold text-text-muted mb-1.5">
            الرصيد الافتتاحي (موجب: له / سالب: دفعة مقدمة لدينا)
          </label>
          <input
            id="supplier-opening-balance"
            type="number"
            step="0.01"
            v-model="form.opening_balance"
            placeholder="0.00 (اختياري)"
            class="block w-full h-11 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono font-bold text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
          <p v-if="errors.opening_balance" class="text-danger text-xs mt-1 font-bold">
            يجب أن يكون الرصيد الافتتاحي للمورد قيمة رقمية صالحة.
          </p>
        </div>
      </div>
    </div>

    <div class="mt-8 flex justify-end space-x-3 space-x-reverse">
      <AppButton type="button" variant="secondary" @click="handleCancel"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ المورد</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch, reactive } from 'vue'

import AppInput from '@/components/ui/AppInput.vue'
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

const errors = reactive({
  name: false,
  opening_balance: false,
})

const createFreshForm = () => ({
  id: null,
  name: '',
  phone: '',
  tax_number: '',
  opening_balance: '',
})

const form = ref(createFreshForm())

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      form.value = {
        id: newData.id,
        name: newData.name || '',
        phone: newData.phone || '',
        tax_number: newData.tax_number || '',
        opening_balance:
          newData.opening_balance !== null && newData.opening_balance !== undefined
            ? newData.opening_balance
            : '',
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  errors.name = false
  errors.opening_balance = false

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = true
    return
  }

  if (
    form.value.opening_balance !== '' &&
    form.value.opening_balance !== null &&
    !Number.isFinite(Number(form.value.opening_balance))
  ) {
    errors.opening_balance = true
    return
  }

  const payload = {
    ...form.value,
    opening_balance:
      form.value.opening_balance !== '' && form.value.opening_balance !== null
        ? Number(form.value.opening_balance)
        : null,
  }

  emit('submit', payload)
}

const handleCancel = () => {
  emit('cancel')
}
</script>
