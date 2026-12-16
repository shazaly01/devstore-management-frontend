<!-- src/views/accounts/AccountModal.vue -->
<template>
  <AppDialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    :title="title"
    size-class="max-w-2xl"
  >
    <AccountForm
      :initial-data="account"
      :is-saving="isSaving"
      @submit="handleFormSubmit"
      @cancel="close"
    />
  </AppDialog>
</template>

<script setup>
import { computed } from 'vue'
import AppDialog from '@/components/ui/AppDialog.vue'
import AccountForm from './AccountForm.vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  account: {
    type: Object,
    default: null,
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'save'])

const title = computed(() =>
  props.account && props.account.id
    ? `تعديل الحساب المالي (${props.account.code})`
    : 'إضافة حساب فرعي جديد في شجرة الحسابات',
)

const close = () => {
  emit('update:modelValue', false)
}

const handleFormSubmit = (formData) => {
  emit('save', formData)
}
</script>
