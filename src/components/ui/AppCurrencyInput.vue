<!--src/components/ui/AppCurrencyInput.vue-->
<template>
  <div class="w-full">
    <div v-if="label" class="flex justify-between items-center mb-1.5">
      <label
        :for="id"
        :class="['block text-xs font-semibold text-text-muted tracking-wide', labelClass]"
      >
        {{ label }}
      </label>
      <slot name="label-append"></slot>
    </div>

    <div class="relative w-full flex items-center">
      <!-- شارة العملة المخصصة -->
      <div
        v-if="hasSymbol"
        class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none z-10 text-xs font-mono font-bold select-none text-text-muted"
      >
        <span>{{ displaySymbol }}</span>
      </div>

      <!-- حقل الإدخال الرقمي -->
      <input
        :id="id"
        ref="inputRef"
        type="text"
        :value="formattedValue"
        @input="onInput"
        @blur="onBlur"
        @focus="onFocus"
        @click="onClick"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        dir="ltr"
        inputmode="decimal"
        autocomplete="off"
        :class="[
          'block w-full rounded-md py-2 text-sm font-bold text-right font-mono text-text-primary placeholder:text-text-muted/60 placeholder:font-normal transition-all duration-200 focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed',
          hasSymbol ? 'pr-12 pl-3' : 'px-3',
          variant === 'sales'
            ? 'bg-transparent border-0 focus:ring-0 p-0'
            : 'bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 shadow-inner hover:border-primary/50 focus:bg-surface-section focus:border-primary focus:ring-2 focus:ring-primary/20 focus:shadow-sm',
          inputClass,
        ]"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { DEFAULT_CURRENCY } from '@/utils/formatters'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [Number, String], default: null },
  symbol: { type: String, default: '' },
  showSymbol: { type: Boolean, default: false },
  placeholder: { type: String, default: '0.00' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  precision: { type: Number, default: 4 },
  labelClass: { type: String, default: '' },
  inputClass: { type: String, default: '' },
  variant: { type: String, default: 'default' },
})

const emit = defineEmits(['update:modelValue', 'blur', 'focus', 'click'])

const inputRef = ref(null)
const formattedValue = ref('')
const isFocused = ref(false)

const hasSymbol = computed(() => props.showSymbol || !!props.symbol)
const displaySymbol = computed(() => props.symbol || DEFAULT_CURRENCY)

const formatNumberWithCommas = (val) => {
  if (val === null || val === undefined || val === '') return ''
  const str = val.toString().replace(/,/g, '')
  const parts = str.split('.')
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return parts.join('.')
}

watch(
  () => props.modelValue,
  (newVal) => {
    if (newVal === null || newVal === undefined || newVal === '') {
      formattedValue.value = ''
      return
    }
    const cleanCurrent = formattedValue.value.replace(/,/g, '')
    if (
      Number(cleanCurrent) !== Number(newVal) ||
      (!isFocused.value && cleanCurrent !== newVal.toString())
    ) {
      formattedValue.value = formatNumberWithCommas(newVal)
    }
  },
  { immediate: true },
)

/**
 * إخفاء وتفريغ الصفر فور النقر أو التركيز لتسهيل كتابة الرقم الجديد مباشرة
 */
const clearZeroOnInteraction = (target) => {
  const clean = String(formattedValue.value || '')
    .replace(/,/g, '')
    .trim()
  if (clean === '0' || clean === '0.00' || Number(clean) === 0) {
    formattedValue.value = ''
    if (target) {
      target.value = ''
    }
  } else {
    // تظليل الرقم بالكامل عند التركيز إذا كانت القيمة غير صفرية لسرعة الاستبدال
    nextTick(() => {
      target?.select()
    })
  }
}

const onFocus = (e) => {
  isFocused.value = true
  clearZeroOnInteraction(e.target)
  emit('focus', e)
}

const onClick = (e) => {
  clearZeroOnInteraction(e.target)
  emit('click', e)
}

const onBlur = (e) => {
  isFocused.value = false
  if (props.modelValue !== null && props.modelValue !== '' && props.modelValue !== undefined) {
    formattedValue.value = formatNumberWithCommas(props.modelValue)
  } else {
    formattedValue.value = ''
  }
  emit('blur', e)
}

const onInput = (event) => {
  let val = event.target.value
  val = val.replace(/[^0-9.]/g, '')

  // إزالة الصفر البادئ تلقائياً عند البدء بكتابة أرقام صحيحة (مثال: '05' تصبح '5')
  if (/^0+[1-9]/.test(val)) {
    val = val.replace(/^0+/, '')
  } else if (/^0{2,}$/.test(val)) {
    val = '0'
  }

  const parts = val.split('.')
  if (parts.length > 2) {
    val = parts[0] + '.' + parts.slice(1).join('')
  }

  if (parts.length === 2 && parts[1].length > props.precision) {
    val = parts[0] + '.' + parts[1].substring(0, props.precision)
  }

  const formatted = formatNumberWithCommas(val)
  formattedValue.value = formatted

  if (val === '' || val === '.') {
    emit('update:modelValue', null)
  } else {
    emit('update:modelValue', Number(val))
  }

  nextTick(() => {
    if (inputRef.value) {
      inputRef.value.value = formatted
    }
  })
}

// إتاحة نقل المؤشر إلى الحقل برمجياً من الشاشات التي تتنقل بين خاناتها بزر Enter
defineExpose({
  focus: () => inputRef.value?.focus(),
  select: () => inputRef.value?.select(),
})
</script>
