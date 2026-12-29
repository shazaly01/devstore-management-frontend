<template>
  <AppDropdown
    :id="id"
    :label="label"
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :options="options"
    option-label="name"
    :loading="activeLoading"
    :placeholder="placeholder"
  />
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useEmployeeStore } from '@/stores/employeeStore'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number], default: null },
  placeholder: { type: String, default: 'اختر موظفاً...' },
  // الموظف المرتبط حالياً { id, name }: يبقى ظاهراً في القائمة حتى لو أصبح غير نشط
  currentEmployee: { type: Object, default: null },
})

defineEmits(['update:modelValue'])

const employeeStore = useEmployeeStore()
const { activeEmployees, activeLoading } = storeToRefs(employeeStore)

const options = computed(() => {
  const current = props.currentEmployee
  if (!current || activeEmployees.value.some((e) => Number(e.id) === Number(current.id))) {
    return activeEmployees.value
  }
  return [current, ...activeEmployees.value]
})

// تُجلب القائمة في كل فتح حتى يظهر الموظف المضاف حديثاً
onMounted(() => employeeStore.fetchActiveEmployees())
</script>
