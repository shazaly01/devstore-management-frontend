<!--src/views/items/components/ItemUnitBarcodes.vue-->
<!-- باركودات وحدة واحدة داخل سطرها في جدول الوحدات: الخانة تمسح أو تكتب، والمسجل يظهر تحتها -->
<template>
  <div class="space-y-1.5">
    <input
      :id="inputId"
      v-model="newBarcode"
      type="text"
      dir="ltr"
      autocomplete="off"
      placeholder="امسح أو اكتب"
      :aria-label="`باركود ${unitName}`"
      class="block w-full h-10 px-2.5 rounded-lg border border-surface-border bg-surface-card text-text-primary text-right text-xs font-mono font-bold placeholder:font-sans placeholder:font-normal placeholder:text-text-muted/60 focus:outline-none focus:border-primary"
      @keydown.enter.prevent="addBarcode"
      @blur="addBarcode"
    />
    <div v-if="modelValue.length > 0" class="flex flex-wrap gap-1">
      <span
        v-for="barcode in modelValue"
        :key="barcode"
        class="inline-flex items-center gap-1 max-w-full pr-2 rounded-md border border-surface-border bg-surface-section text-text-primary text-[11px] font-mono font-bold"
      >
        <span class="truncate" dir="ltr" :title="barcode">{{ barcode }}</span>
        <button
          type="button"
          class="w-6 h-6 shrink-0 text-text-muted hover:text-danger cursor-pointer"
          title="إزالة هذا الباركود"
          :aria-label="`إزالة الباركود ${barcode}`"
          @click="removeBarcode(barcode)"
        >
          ✕
        </button>
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useToast } from 'vue-toastification'

const props = defineProps({
  modelValue: { type: Array, default: () => [] },
  inputId: { type: String, required: true },
  unitName: { type: String, default: '' },
  // باركودات كل وحدات الصنف، فالباركود لا يتكرر بينها
  taken: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:modelValue'])

const toast = useToast()
const newBarcode = ref('')

/** الخروج من الخانة يضيف المكتوب أيضاً، فلا يضيع باركود كُتب بدون Enter */
const addBarcode = () => {
  const code = newBarcode.value.trim()
  newBarcode.value = ''
  if (!code) return
  if (props.taken.includes(code)) {
    toast.warning(`الباركود ${code} مدرج مسبقاً في هذا الصنف.`)
    return
  }
  emit('update:modelValue', [...props.modelValue, code])
}

const removeBarcode = (barcode) => {
  emit(
    'update:modelValue',
    props.modelValue.filter((code) => code !== barcode),
  )
}
</script>
