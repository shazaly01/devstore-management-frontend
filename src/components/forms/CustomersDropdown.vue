<template>
  <div>
    <AppDropdown
      :id="id"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="customers"
      option-label="display_label"
      :loading="loading"
      :required="required"
      :variant="variant"
      placeholder="اختر عميل..."
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCustomerStore } from '@/stores/customerStore'
import { useLookupStore } from '@/stores/lookupStore'
import { storeToRefs } from 'pinia'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: 'العميل' },
  modelValue: { type: [String, Number], default: '' },
  required: { type: Boolean, default: false },
  variant: { type: String, default: 'default' },
  useLookup: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const customerStore = useCustomerStore()
const lookupStore = useLookupStore()
const { customers: adminCustomers, loading: adminLoading } = storeToRefs(customerStore)
const { customers: lookupCustomers, customersLoading: lookupLoading } = storeToRefs(lookupStore)
const customers = computed(() => (props.useLookup ? lookupCustomers.value : adminCustomers.value))
const loading = computed(() => (props.useLookup ? lookupLoading.value : adminLoading.value))
const error = ref(null)

onMounted(async () => {
  if (customers.value.length === 0) {
    try {
      if (props.useLookup) {
        await lookupStore.fetchCustomers()
      } else {
        await customerStore.fetchCustomers(1, { per_page: 1000 })
      }
    } catch (err) {
      error.value = 'فشل تحميل قائمة العملاء.'
      console.error('Failed to fetch customers for dropdown:', err)
    }
  }
})
</script>
