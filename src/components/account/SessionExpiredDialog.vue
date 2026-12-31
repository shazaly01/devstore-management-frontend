<!-- src/components/account/SessionExpiredDialog.vue -->
<!-- تنبيه انتهاء الجلسة: لا يغادر الصفحة تلقائياً حتى لا تضيع فاتورة لم تُحفظ -->
<template>
  <AppDialog
    :model-value="authStore.sessionExpiredNotice"
    title="انتهت جلستك"
    size-class="max-w-sm"
    dir="rtl"
    @update:model-value="authStore.sessionExpiredNotice = false"
  >
    <div class="space-y-5 text-right">
      <p class="text-sm leading-relaxed text-text-secondary">
        تم الدخول بحسابك من جهاز آخر أو تغيرت كلمة المرور. سجّل الدخول من جديد للمتابعة.
      </p>
      <p class="text-xs leading-relaxed text-text-muted">
        إن كان أمامك عمل لم يُحفظ، ابقَ في الصفحة وانسخ بياناته أولاً.
      </p>
      <div class="flex justify-end gap-3">
        <AppButton
          type="button"
          variant="secondary"
          size="sm"
          @click="authStore.sessionExpiredNotice = false"
        >
          البقاء في الصفحة
        </AppButton>
        <AppButton type="button" size="sm" @click="authStore.endLocalSession()">
          تسجيل الدخول
        </AppButton>
      </div>
    </div>
  </AppDialog>
</template>

<script setup>
import { useAuthStore } from '@/stores/authStore'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppButton from '@/components/ui/AppButton.vue'

const authStore = useAuthStore()
</script>
