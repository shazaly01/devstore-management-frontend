<!-- src/components/account/ChangePasswordForm.vue -->
<!-- نموذج تغيير المستخدم لكلمة مروره: مشترك بين نافذة الحساب وصفحة التغيير الإلزامي -->
<template>
  <form class="space-y-4 text-right font-sans" dir="rtl" @submit.prevent="handleSubmit">
    <div v-if="requireCurrent">
      <AppInput
        id="account-current-password"
        v-model="form.current_password"
        label="كلمة المرور الحالية"
        :type="inputType"
        dir="ltr"
        required
        autocomplete="current-password"
      />
      <p v-if="errors.current_password" class="text-danger text-[11px] font-bold mt-1">
        {{ errors.current_password }}
      </p>
    </div>

    <div>
      <AppInput
        id="account-new-password"
        v-model="form.password"
        label="كلمة المرور الجديدة"
        :type="inputType"
        dir="ltr"
        required
        autocomplete="new-password"
      />
      <p v-if="errors.password" class="text-danger text-[11px] font-bold mt-1">
        {{ errors.password }}
      </p>
      <p v-else class="text-text-muted text-[11px] mt-1">8 أحرف أو أرقام على الأقل.</p>
    </div>

    <div>
      <AppInput
        id="account-new-password-confirmation"
        v-model="form.password_confirmation"
        label="تأكيد كلمة المرور الجديدة"
        :type="inputType"
        dir="ltr"
        required
        autocomplete="new-password"
      />
      <p v-if="isMismatched" class="text-danger text-[11px] font-bold mt-1">
        كلمتا المرور غير متطابقتين.
      </p>
    </div>

    <label
      class="flex items-center gap-2 text-xs font-bold text-text-secondary cursor-pointer select-none"
    >
      <input
        v-model="showPasswords"
        type="checkbox"
        class="w-4 h-4 rounded border-surface-border bg-surface-ground accent-primary cursor-pointer"
      />
      إظهار كلمة المرور
    </label>

    <p v-if="errors.general" class="text-danger text-xs font-bold">{{ errors.general }}</p>

    <div class="flex justify-end gap-3 pt-1">
      <slot name="secondary-action" :is-saving="isSaving" />
      <AppButton type="submit" :disabled="isSaving || isMismatched">
        {{ isSaving ? 'جاري الحفظ...' : 'حفظ كلمة المرور' }}
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  // صاحب الكلمة المؤقتة دخل بها للتو فلا تُطلب منه مرة ثانية
  requireCurrent: { type: Boolean, default: true },
})

const emit = defineEmits(['success'])

const authStore = useAuthStore()

const form = reactive({ current_password: '', password: '', password_confirmation: '' })
const errors = ref({})
const isSaving = ref(false)
const showPasswords = ref(false)

const inputType = computed(() => (showPasswords.value ? 'text' : 'password'))
const isMismatched = computed(
  () => form.password_confirmation !== '' && form.password !== form.password_confirmation,
)

const handleSubmit = async () => {
  isSaving.value = true
  errors.value = {}
  try {
    const payload = {
      password: form.password,
      password_confirmation: form.password_confirmation,
    }
    if (props.requireCurrent) {
      payload.current_password = form.current_password
    }
    await authStore.changePassword(payload)
    emit('success')
  } catch (error) {
    const fieldErrors = error.response?.data?.errors
    if (error.response?.status === 422 && fieldErrors) {
      errors.value = {
        current_password: fieldErrors.current_password?.[0],
        password: fieldErrors.password?.[0],
      }
    } else if (error.response?.status === 429) {
      errors.value = { general: 'محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.' }
    } else {
      errors.value = { general: 'تعذر تغيير كلمة المرور. تحقق من الاتصال وحاول مرة أخرى.' }
    }
  } finally {
    isSaving.value = false
  }
}
</script>
