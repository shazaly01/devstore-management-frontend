<!-- src/components/forms/RolesDropdown.vue -->
<template>
  <div class="w-full">
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="availableRoles"
      option-label="name"
      option-value="name"
      :loading="loading"
      :required="required"
      :show-clear="showClear"
      :variant="variant"
      :placeholder="placeholder"
    />
    <p v-if="error" class="text-xs text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRoleStore } from '@/stores/roleStore'
import { storeToRefs } from 'pinia'
import AppDropdown from '@/components/ui/AppDropdown.vue'

defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: String, default: '' },
  required: { type: Boolean, default: false },
  showClear: { type: Boolean, default: false },
  variant: { type: String, default: 'default' },
  placeholder: { type: String, default: 'اختر دوراً...' },
})

defineEmits(['update:modelValue'])

const roleStore = useRoleStore()
const { roles, loading } = storeToRefs(roleStore)
const error = ref(null)

const availableRoles = computed(() => {
  return roles.value.filter((role) => role.name !== 'Super Admin')
})

onMounted(async () => {
  if (roles.value.length === 0) {
    try {
      await roleStore.fetchRoles()
    } catch (err) {
      error.value = 'فشل تحميل قائمة الأدوار.'
    }
  }
})
</script>
