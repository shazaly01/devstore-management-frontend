<!-- src/views/account/ForcePasswordChangeView.vue -->
<!-- صفحة إلزامية لمن دخل بكلمة مرور مؤقتة: مستقلة عن تخطيط النظام فلا تطلب أي بيانات محجوبة عنه -->
<template>
  <div
    class="min-h-screen bg-surface-ground text-text-primary flex items-center justify-center p-4 font-sans"
    dir="rtl"
  >
    <div
      class="w-full max-w-md rounded-xl border border-surface-border bg-surface-section shadow-2xl p-6 space-y-5"
    >
      <div class="text-center space-y-2">
        <img src="/PandaRep.png" alt="" class="h-16 w-16 mx-auto object-contain" />
        <h1 class="text-xl font-black">اختر كلمة مرورك الجديدة</h1>
        <p class="text-xs text-text-muted leading-relaxed">
          مرحباً {{ authStore.user?.full_name }}، دخلت بكلمة مرور مؤقتة. اختر كلمة خاصة بك لا يعرفها
          غيرك ثم تابع عملك.
        </p>
      </div>

      <ChangePasswordForm :require-current="false" @success="handleSuccess">
        <template #secondary-action="{ isSaving }">
          <AppButton
            type="button"
            variant="secondary"
            :disabled="isSaving"
            @click="authStore.logout()"
          >
            خروج
          </AppButton>
        </template>
      </ChangePasswordForm>
    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from 'vue-toastification'
import { useAuthStore } from '@/stores/authStore'
import AppButton from '@/components/ui/AppButton.vue'
import ChangePasswordForm from '@/components/account/ChangePasswordForm.vue'

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()

const continueToSystem = () => router.replace(authStore.returnUrl || { name: 'Dashboard' })

const handleSuccess = () => {
  toast.success('تم تغيير كلمة المرور بنجاح.')
  continueToSystem()
}

// قد تكون الكلمة تغيّرت بالفعل من نافذة أخرى والبيانات المحفوظة هنا قديمة
onMounted(async () => {
  await authStore.refreshCurrentUser()
  if (authStore.user && !authStore.user.must_change_password) {
    continueToSystem()
  }
})
</script>
