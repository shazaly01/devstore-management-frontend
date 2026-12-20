<!---src\components\forms\TreasuriesDropdown.vue-->
<template>
  <div>
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="treasuries"
      :loading="loading"
      :required="required"
      :disabled="disabled"
      :show-clear="showClear"
      :variant="variant"
      placeholder="اختر خزنة مالية..."
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useTreasuryStore } from '@/stores/treasuryStore'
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

const treasuryStore = useTreasuryStore()
const lookupStore = useLookupStore()
const { treasuries: adminTreasuries, loading: adminLoading } = storeToRefs(treasuryStore)
const { treasuries: lookupTreasuries, treasuriesLoading: lookupLoading } = storeToRefs(lookupStore)
const treasuries = computed(() => (props.useLookup ? lookupTreasuries.value : adminTreasuries.value))
const loading = computed(() => (props.useLookup ? lookupLoading.value : adminLoading.value))
const error = ref(null)

onMounted(async () => {
  if (treasuries.value.length === 0) {
    try {
      if (props.useLookup) {
        await lookupStore.fetchTreasuries()
      } else {
        // تمرير الصفحة الأولى وفلتر جلب عدد كافي للمنسدلة
        await treasuryStore.fetchTreasuries(1, { per_page: 1000 })
      }
    } catch (err) {
      error.value = 'فشل تحميل قائمة الخزائن المالية.'
      console.error('Failed to fetch treasuries for dropdown:', err)
    }
  }
})
</script>
