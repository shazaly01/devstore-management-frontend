<!--src/components/forms/CostCentersDropdown.vue-->
<template>
  <div class="w-full">
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="formattedOptions"
      option-label="display_name"
      option-value="id"
      :loading="isLoading"
      :required="required"
      :disabled="disabled"
      :show-clear="showClear"
      :variant="variant"
      :placeholder="placeholder"
    />

    <p v-if="error" class="text-xs text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCostCenterStore } from '@/stores/costCenterStore'
import { useLookupStore } from '@/stores/lookupStore'
import { storeToRefs } from 'pinia'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number, null], default: null },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  showClear: { type: Boolean, default: true },
  variant: { type: String, default: 'default' },
  placeholder: { type: String, default: 'اختر مركز التكلفة...' },
  /**
   * leafOnly = true: المراكز الطرفية النشطة فقط (للفواتير، السندات، القيود، المستخدمين)
   * leafOnly = false: جميع المراكز بما فيها الرئيسية (للتقارير المالية)
   */
  leafOnly: { type: Boolean, default: true },
  useLookup: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const costCenterStore = useCostCenterStore()
const lookupStore = useLookupStore()
const { leafCostCenters: adminLeaf, flatCostCenters: adminFlat } = storeToRefs(costCenterStore)
const { leafCostCenters: lookupLeaf, flatCostCenters: lookupFlat } = storeToRefs(lookupStore)
const isLoading = ref(false)
const error = ref(null)

const formattedOptions = computed(() => {
  const source = props.useLookup
    ? props.leafOnly
      ? lookupLeaf.value
      : lookupFlat.value
    : props.leafOnly
      ? adminLeaf.value
      : adminFlat.value
  return source.map((cc) => ({
    ...cc,
    display_name: cc.code ? `${cc.code} - ${cc.name}` : cc.name,
  }))
})

onMounted(async () => {
  isLoading.value = true
  error.value = null
  try {
    if (props.useLookup) {
      if (props.leafOnly) {
        await lookupStore.fetchLeafCostCenters()
      } else {
        await lookupStore.fetchFlatCostCenters()
      }
    } else if (props.leafOnly) {
      await costCenterStore.fetchLeafCostCenters()
    } else {
      await costCenterStore.fetchFlatCostCenters()
    }
  } catch (err) {
    error.value = 'فشل تحميل قائمة مراكز التكلفة.'
    console.error('Failed to fetch cost centers for dropdown:', err)
  } finally {
    isLoading.value = false
  }
})
</script>
