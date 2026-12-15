<!--src/views/sales-representatives/SalesRepresentativeForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-4 text-right">
      <!-- الكود والاسم -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <AppInput
            id="rep-code"
            label="كود المندوب"
            v-model="form.code"
            placeholder="مثال: REP-001"
            required
          />
          <p v-if="errors.code" class="text-danger text-xs mt-1 font-bold">
            {{ errors.code }}
          </p>
        </div>

        <div class="md:col-span-2">
          <AppInput
            id="rep-name"
            label="اسم المندوب"
            v-model="form.name"
            placeholder="ادخل اسم المندوب بالكامل"
            required
          />
          <p v-if="errors.name" class="text-danger text-xs mt-1 font-bold">
            {{ errors.name }}
          </p>
        </div>
      </div>

      <!-- الهاتف والبريد والمنطقة -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AppInput
          id="rep-phone"
          label="رقم الهاتف"
          v-model="form.phone"
          placeholder="رقم الهاتف (اختياري)"
        />

        <AppInput
          id="rep-email"
          label="البريد الإلكتروني"
          v-model="form.email"
          type="email"
          placeholder="example@domain.com (اختياري)"
        />

        <AppInput
          id="rep-territory"
          label="المنطقة / خط السير"
          v-model="form.territory"
          placeholder="مثال: الخرطوم شرق"
        />
      </div>

      <!-- نسبة العمولة والرصيد الافتتاحي -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label for="rep-commission-rate" class="block text-sm font-medium text-text-secondary mb-1">
            نسبة العمولة على التحصيل (%)
          </label>
          <input
            id="rep-commission-rate"
            type="number"
            step="0.01"
            min="0"
            max="100"
            v-model="form.commission_rate"
            placeholder="0.00"
            class="block w-full h-11 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono font-bold text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
          <p v-if="errors.commission_rate" class="text-danger text-xs mt-1 font-bold">
            {{ errors.commission_rate }}
          </p>
        </div>

        <div>
          <label for="rep-opening-balance" class="block text-sm font-medium text-text-secondary mb-1">
            الرصيد الافتتاحي (موجب: له / سالب: عليه)
          </label>
          <input
            id="rep-opening-balance"
            type="number"
            step="0.01"
            v-model="form.opening_balance"
            placeholder="0.00"
            class="block w-full h-11 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono font-bold text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all"
          />
        </div>
      </div>

      <!-- الملاحظات -->
      <div>
        <label for="rep-notes" class="block text-sm font-medium text-text-secondary mb-1">
          ملاحظات (اختياري)
        </label>
        <textarea
          id="rep-notes"
          v-model="form.notes"
          rows="2"
          placeholder="أي تفاصيل أو شروط خاصة بالمندوب..."
          class="block w-full p-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-xs resize-none"
        ></textarea>
      </div>

      <!-- حالة التفعيل -->
      <div class="flex items-center gap-2 pt-1">
        <input
          id="rep-is-active"
          type="checkbox"
          v-model="form.is_active"
          class="w-4 h-4 rounded border-surface-border text-primary accent-primary cursor-pointer"
        />
        <label for="rep-is-active" class="text-sm font-bold text-text-primary cursor-pointer select-none">
          مندوب نشط ومفعّل في شاشات البيع والتحصيل
        </label>
      </div>
    </div>

    <!-- أزرار التحكم -->
    <div class="mt-6 flex justify-end space-x-3 space-x-reverse border-t border-surface-border pt-4">
      <AppButton type="button" variant="secondary" @click="$emit('cancel')"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ المندوب</span>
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
  code: '',
  name: '',
  commission_rate: '',
})

const createFreshForm = () => ({
  id: null,
  code: '',
  name: '',
  phone: '',
  email: '',
  territory: '',
  commission_rate: 0,
  opening_balance: 0,
  is_active: true,
  notes: '',
})

const form = ref(createFreshForm())

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      form.value = {
        id: newData.id,
        code: newData.code || '',
        name: newData.name || '',
        phone: newData.phone || '',
        email: newData.email || '',
        territory: newData.territory || '',
        commission_rate: newData.commission_rate ?? 0,
        opening_balance: newData.opening_balance ?? 0,
        is_active: newData.is_active !== undefined ? Boolean(newData.is_active) : true,
        notes: newData.notes || '',
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  errors.code = ''
  errors.name = ''
  errors.commission_rate = ''

  if (!form.value.code || !form.value.code.trim()) {
    errors.code = 'كود المندوب مطلوب وإلزامي.'
    return
  }

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = 'اسم المندوب مطلوب وإلزامي.'
    return
  }

  const rate = Number(form.value.commission_rate || 0)
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    errors.commission_rate = 'نسبة العمولة يجب أن تكون بين 0 و 100.'
    return
  }

  emit('submit', {
    ...form.value,
    code: form.value.code.trim(),
    name: form.value.name.trim(),
    phone: form.value.phone ? String(form.value.phone).trim() : null,
    email: form.value.email ? String(form.value.email).trim() : null,
    territory: form.value.territory ? String(form.value.territory).trim() : null,
    commission_rate: rate,
    opening_balance:
      form.value.opening_balance !== '' && form.value.opening_balance !== null
        ? Number(form.value.opening_balance)
        : 0,
    is_active: Boolean(form.value.is_active),
    notes: form.value.notes ? String(form.value.notes).trim() : null,
  })
}
</script>
