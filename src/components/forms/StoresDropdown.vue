<!--src/components/forms/StoresDropdown.vue-->
<template>
  <div class="w-full">
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="stores"
      :loading="loading"
      :required="required"
      :disabled="disabled"
      :show-clear="showClear"
      :variant="variant"
      placeholder="اختر مخزن..."
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useStoreStore } from '@/stores/storeStore'
import { useLookupStore } from '@/stores/lookupStore'
import { storeToRefs } from 'pinia'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number, null], default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  showClear: { type: Boolean, default: true },
  variant: { type: String, default: 'default' },
  useLookup: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const storeStore = useStoreStore()
const lookupStore = useLookupStore()
const { stores: adminStores, loading: adminLoading } = storeToRefs(storeStore)
const { stores: lookupStores, storesLoading: lookupLoading } = storeToRefs(lookupStore)
const stores = computed(() => (props.useLookup ? lookupStores.value : adminStores.value))
const loading = computed(() => (props.useLookup ? lookupLoading.value : adminLoading.value))
const error = ref(null)

onMounted(async () => {
  if (stores.value.length === 0) {
    try {
      if (props.useLookup) {
        await lookupStore.fetchStores()
      } else {
        await storeStore.fetchStores(1, { per_page: 1000 })
      }
    } catch (err) {
      error.value = 'فشل تحميل قائمة المخازن.'
      console.error('Failed to fetch stores for dropdown:', err)
    }
  }
})
</script>
