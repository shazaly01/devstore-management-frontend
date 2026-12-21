<!--src/views/fiscal-years/FiscalYearForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-4 text-right">
      <div
        v-if="generalError"
        class="p-3 bg-danger/10 border border-danger/30 text-danger rounded-lg text-xs font-bold"
      >
        {{ generalError }}
      </div>

      <div>
        <AppInput
          id="fiscal-year-name"
          label="اسم السنة المالية *"
          v-model="form.name"
          placeholder="مثال: السنة المالية 2026"
          required
        />
        <p v-if="localErrors.name || getFieldError('name')" class="text-danger text-xs mt-1 font-bold">
          {{ getFieldError('name') || 'اسم السنة المالية مطلوب.' }}
        </p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            for="fiscal-year-start-date"
            class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
          >
            تاريخ البداية *
          </label>
          <input
            id="fiscal-year-start-date"
            type="date"
            v-model="form.start_date"
            :disabled="isClosedYear"
            required
            class="block w-full rounded-md py-2 px-3 bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 text-sm font-bold font-mono text-text-primary shadow-inner hover:border-primary/50 focus:bg-surface-section focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          />
          <p
            v-if="localErrors.start_date || getFieldError('start_date')"
            class="text-danger text-xs mt-1 font-bold"
          >
            {{ getFieldError('start_date') || 'تاريخ بداية السنة المالية مطلوب.' }}
          </p>
        </div>

        <div>
          <label
            for="fiscal-year-end-date"
            class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5"
          >
            تاريخ النهاية *
          </label>
          <input
            id="fiscal-year-end-date"
            type="date"
            v-model="form.end_date"
            :disabled="isClosedYear"
            required
            class="block w-full rounded-md py-2 px-3 bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 text-sm font-bold font-mono text-text-primary shadow-inner hover:border-primary/50 focus:bg-surface-section focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          />
          <p
            v-if="localErrors.end_date || getFieldError('end_date')"
            class="text-danger text-xs mt-1 font-bold"
          >
            {{
              getFieldError('end_date') ||
              'تاريخ النهاية مطلوب ويجب أن يكون مساوياً أو لاحقاً لتاريخ البداية.'
            }}
          </p>
        </div>
      </div>

      <div
        v-if="isClosedYear"
        class="p-2.5 bg-warning/10 border border-warning/30 text-warning rounded-lg text-xs font-semibold"
      >
        لا يمكن تعديل نطاق تواريخ سنة مالية مغلقة؛ لتعديل التواريخ يرجى إعادة فتحها أولاً. يمكنك تعديل الاسم والملاحظات فقط.
      </div>

      <div>
        <AppTextarea
          id="fiscal-year-notes"
          label="ملاحظات"
          v-model="form.notes"
          placeholder="أي تفاصيل أو ملاحظات إضافية حول هذه الفترة المالية..."
          :rows="3"
          :error="getFieldError('notes') || ''"
        />
      </div>
    </div>

    <div class="mt-6 flex justify-end space-x-3 space-x-reverse">
      <AppButton type="button" variant="secondary" @click="emit('cancel')"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ السنة المالية</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, reactive, watch, computed } from 'vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppTextarea from '@/components/ui/AppTextarea.vue'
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
  validationErrors: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['submit', 'cancel'])

const localErrors = reactive({
  name: false,
  start_date: false,
  end_date: false,
})

const currentYear = new Date().getFullYear()

const createFreshForm = () => ({
  id: null,
  name: `السنة المالية ${currentYear}`,
  start_date: `${currentYear}-01-01`,
  end_date: `${currentYear}-12-31`,
  status: 'open',
  notes: '',
})

const form = ref(createFreshForm())

const isClosedYear = computed(() => Boolean(form.value.id && form.value.status === 'closed'))

watch(
  () => props.initialData,
  (newData) => {
    localErrors.name = false
    localErrors.start_date = false
    localErrors.end_date = false

    if (newData && (newData.id || newData.name)) {
      form.value = {
        id: newData.id || null,
        name: newData.name || '',
        start_date: newData.start_date || '',
        end_date: newData.end_date || '',
        status: newData.status || 'open',
        notes: newData.notes || '',
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const getFieldError = (field) => {
  return props.validationErrors?.[field]?.[0] || null
}

const generalError = computed(() => {
  return getFieldError('fiscal_year') || getFieldError('status') || null
})

const handleSubmit = () => {
  localErrors.name = false
  localErrors.start_date = false
  localErrors.end_date = false

  if (!form.value.name || !form.value.name.trim()) {
    localErrors.name = true
    return
  }

  if (!form.value.start_date) {
    localErrors.start_date = true
    return
  }

  if (!form.value.end_date || form.value.end_date < form.value.start_date) {
    localErrors.end_date = true
    return
  }

  emit('submit', {
    id: form.value.id,
    name: form.value.name.trim(),
    start_date: form.value.start_date,
    end_date: form.value.end_date,
    notes: form.value.notes?.trim() || null,
  })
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
</style>
