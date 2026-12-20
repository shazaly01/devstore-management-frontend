<template>
  <div>
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="filteredOptions"
      option-label="display_label"
      :loading="loading"
      :required="required"
      :show-clear="showClear"
      :variant="variant"
      :placeholder="placeholder"
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number], default: null },
  required: { type: Boolean, default: false },
  showClear: { type: Boolean, default: true },
  activeOnly: { type: Boolean, default: true },
  variant: { type: String, default: 'default' },
  placeholder: { type: String, default: 'اختر مندوب المبيعات (اختياري)...' },
})

defineEmits(['update:modelValue'])

const repStore = useSalesRepresentativeStore()
const { salesRepresentatives, loading } = storeToRefs(repStore)
const error = ref(null)

const filteredOptions = computed(() => {
  if (!props.activeOnly) {
    return salesRepresentatives.value
  }

  return salesRepresentatives.value.filter(
    (rep) => rep.is_active || (props.modelValue !== null && rep.id == props.modelValue),
  )
})

onMounted(async () => {
  if (salesRepresentatives.value.length === 0) {
    try {
      await repStore.fetchSalesRepresentatives(1, { per_page: 100 })
    } catch (err) {
      error.value = 'فشل تحميل قائمة المناديب.'
      console.error('Failed to fetch sales representatives for dropdown:', err)
    }
  }
})
</script>
