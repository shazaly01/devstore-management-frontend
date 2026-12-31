<!-- src/components/account/ChangePasswordDialog.vue -->
<!-- نافذة «تغيير كلمة المرور» لصاحب الحساب: مشتركة بين ترويسة النظام وتطبيق المندوب -->
<template>
  <!-- النقل إلى body يمنع احتجاز النافذة تحت محتوى الصفحة بسبب طبقة الترويسة -->
  <Teleport to="body">
    <AppDialog
      :model-value="modelValue"
      title="تغيير كلمة المرور"
      size-class="max-w-md"
      dir="rtl"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <ChangePasswordForm @success="handleSuccess">
        <template #secondary-action="{ isSaving }">
          <AppButton
            type="button"
            variant="secondary"
            :disabled="isSaving"
            @click="emit('update:modelValue', false)"
          >
            تراجع
          </AppButton>
        </template>
      </ChangePasswordForm>
    </AppDialog>
  </Teleport>
</template>

<script setup>
import { useToast } from 'vue-toastification'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppButton from '@/components/ui/AppButton.vue'
import ChangePasswordForm from './ChangePasswordForm.vue'

defineProps({
  modelValue: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])
const toast = useToast()

const handleSuccess = () => {
  emit('update:modelValue', false)
  toast.success('تم تغيير كلمة المرور بنجاح.')
}
</script>
