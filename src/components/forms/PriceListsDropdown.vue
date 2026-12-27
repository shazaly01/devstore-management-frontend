<!--src/components/forms/PriceListsDropdown.vue-->
<template>
  <div class="w-full">
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="priceLists"
      :loading="loading"
      :placeholder="placeholder"
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { usePriceListStore } from '@/stores/priceListStore'
import AppDropdown from '@/components/ui/AppDropdown.vue'

defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number, null], default: null },
  placeholder: { type: String, default: 'اختر فئة السعر...' },
})

defineEmits(['update:modelValue'])

const priceListStore = usePriceListStore()
const { priceLists, loading } = storeToRefs(priceListStore)
const error = ref(null)

onMounted(async () => {
  try {
    await priceListStore.fetchPriceLists()
  } catch {
    error.value = 'فشل تحميل فئات الأسعار.'
  }
})
</script>
