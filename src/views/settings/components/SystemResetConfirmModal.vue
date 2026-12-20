<!-- src/views/settings/components/SystemResetConfirmModal.vue -->
<template>
  <AppDialog
    :model-value="modelValue"
    :title="modalTitle"
    size-class="max-w-2xl"
    @update:model-value="handleDialogToggle"
  >
    <div class="space-y-4 font-sans text-right" dir="rtl">
      <!-- 1. شاشة النجاح بعد تنفيذ التصفير -->
      <div v-if="resetResult" class="space-y-4">
        <div
          class="p-4 rounded-xl bg-success/10 border border-success/30 flex items-start gap-3"
        >
          <div
            class="w-9 h-9 rounded-lg bg-success/15 text-success flex items-center justify-center shrink-0"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <div class="space-y-1">
            <h4 class="text-sm font-black text-text-primary">
              {{
                resetResult.mode === 'full'
                  ? 'تم تصفير النظام بالكامل بنجاح'
                  : 'تم تصفير الحركات والأرصدة بنجاح'
              }}
            </h4>
            <p class="text-xs text-text-secondary leading-relaxed">
              تم حذف
              <span class="font-mono font-black text-text-primary">
                {{ formatNumber(resetResult.summary?.total_deleted ?? 0) }}
              </span>
              سجل وتصفير
              <span class="font-mono font-black text-text-primary">
                {{ formatNumber(resetResult.summary?.total_reset ?? 0) }}
              </span>
              سجل بعد حفظ نسخة احتياطية كاملة تلقائياً.
            </p>
          </div>
        </div>

        <!-- اسم ملف النسخة الاحتياطية الإجبارية -->
        <div
          class="p-3.5 rounded-xl bg-surface-card border border-surface-border space-y-2"
        >
          <label class="block text-[11px] font-bold text-text-muted">
            ملف النسخة الاحتياطية المُنشأ قبل التصفير (يمكنك استعادته عند الحاجة):
          </label>
          <div class="flex items-center gap-2">
            <div
              dir="ltr"
              class="flex-1 px-3 py-2 rounded-lg bg-surface-ground border border-surface-border text-text-primary font-mono text-xs font-bold truncate"
            >
              {{ resetResult.backup_file || 'غير متوفر' }}
            </div>
            <AppButton
              v-if="resetResult.backup_file"
              variant="secondary"
              size="sm"
              type="button"
              @click="copyBackupFilename"
            >
              نسخ الاسم
            </AppButton>
          </div>
        </div>

        <p
          class="text-[11px] text-text-muted bg-surface-ground/70 border border-surface-border rounded-lg p-3 leading-relaxed"
        >
          ملاحظة مهمة: سيتم إعادة تحميل النظام لتحديث جميع القوائم والذاكرة المؤقتة ومنع بقاء أي
          بيانات قديمة في الشاشات.
        </p>

        <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-surface-border">
          <AppButton
            v-if="canViewBackups"
            variant="outline"
            size="sm"
            type="button"
            @click="goToBackups"
          >
            فتح النسخ الاحتياطية
          </AppButton>
          <AppButton variant="primary" size="sm" type="button" @click="reloadSystem">
            إعادة تحميل النظام
          </AppButton>
        </div>
      </div>

      <!-- 2. شاشة تحميل المعاينة -->
      <div v-else-if="loadingPreview" class="py-10 text-center space-y-3">
        <div
          class="inline-block animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full"
        ></div>
        <p class="text-xs font-bold text-text-muted">
          جارٍ حساب أعداد السجلات المتأثرة قبل التنفيذ...
        </p>
      </div>

      <!-- 3. خطأ أثناء جلب المعاينة -->
      <div v-else-if="previewError" class="space-y-4 py-4">
        <div class="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-bold">
          {{ previewError }}
        </div>
        <div class="flex items-center justify-end gap-2">
          <AppButton variant="secondary" size="sm" type="button" @click="closeModal">
            إغلاق
          </AppButton>
          <AppButton variant="primary" size="sm" type="button" @click="loadPreview">
            إعادة المحاولة
          </AppButton>
        </div>
      </div>

      <!-- 4. شاشة المعاينة والتأكيد الثلاثي -->
      <form v-else-if="preview" class="space-y-4" @submit.prevent="submitReset">
        <!-- تنبيه شديد بحسب الوضع -->
        <div
          class="p-3.5 rounded-xl border flex items-start gap-2.5"
          :class="
            isFullMode
              ? 'bg-danger/10 border-danger/40 text-danger'
              : 'bg-warning/10 border-warning/40 text-warning'
          "
        >
          <svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
          <div class="space-y-1 text-xs leading-relaxed">
            <p class="font-black text-text-primary">
              {{
                isFullMode
                  ? 'تحذير حرج: سيتم مسح جميع الحركات والبيانات الأساسية والمستخدمين الآخرين.'
                  : 'تحذير شديد: سيتم مسح جميع الحركات والأرصدة مع الإبقاء على الدليل الأساسي.'
              }}
            </p>
            <p class="text-text-secondary font-medium">
              لا يمكن التراجع عن الحذف من داخل الشاشة، ولكن النظام سيُنشئ تلقائياً
              <strong>نسخة احتياطية كاملة إجبارية</strong> قبل لمس أي سجل، وسيتوقف التصفير فوراً
              إذا فشل النسخ الاحتياطي.
            </p>
          </div>
        </div>

        <!-- ملخص رقمي سريع -->
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3 rounded-xl bg-danger/10 border border-danger/25 text-center space-y-1">
            <span class="block text-[11px] font-bold text-text-muted">إجمالي السجلات التي ستُحذف</span>
            <span class="block text-xl font-black font-mono text-danger">
              {{ formatNumber(preview.summary?.total_records_to_delete ?? 0) }}
            </span>
          </div>
          <div class="p-3 rounded-xl bg-warning/10 border border-warning/25 text-center space-y-1">
            <span class="block text-[11px] font-bold text-text-muted">إجمالي السجلات التي ستُصفَّر</span>
            <span class="block text-xl font-black font-mono text-warning">
              {{ formatNumber(preview.summary?.total_records_to_reset ?? 0) }}
            </span>
          </div>
        </div>

        <!-- تفاصيل الجداول المتأثرة -->
        <div class="rounded-xl bg-surface-card border border-surface-border overflow-hidden">
          <div
            class="px-3.5 py-2.5 bg-surface-ground/70 border-b border-surface-border flex items-center justify-between gap-2"
          >
            <span class="text-xs font-extrabold text-text-primary">تفاصيل الأثر المتوقع</span>
            <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-text-muted cursor-pointer select-none">
              <input
                v-model="showZeroTables"
                type="checkbox"
                class="rounded border-surface-border text-primary focus:ring-primary/30 cursor-pointer"
              />
              <span>إظهار الجداول الفارغة (0)</span>
            </label>
          </div>

          <div class="max-h-48 overflow-y-auto divide-y divide-surface-border/60">
            <div
              v-for="item in displayedDeleteItems"
              :key="'del-' + item.table"
              class="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
            >
              <span class="text-text-secondary font-semibold">{{ item.label }}</span>
              <span
                class="px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0"
                :class="
                  item.count > 0
                    ? 'bg-danger/15 text-danger border border-danger/25'
                    : 'bg-surface-ground text-text-muted border border-surface-border'
                "
              >
                حذف: {{ formatNumber(item.count) }}
              </span>
            </div>

            <div
              v-for="item in displayedResetItems"
              :key="'rst-' + item.table"
              class="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
            >
              <span class="text-text-secondary font-semibold">{{ item.label }}</span>
              <span
                class="px-2 py-0.5 rounded-full font-mono text-[11px] font-bold shrink-0"
                :class="
                  item.count > 0
                    ? 'bg-warning/15 text-warning border border-warning/25'
                    : 'bg-surface-ground text-text-muted border border-surface-border'
                "
              >
                تصفير: {{ formatNumber(item.count) }}
              </span>
            </div>

            <div
              v-if="displayedDeleteItems.length === 0 && displayedResetItems.length === 0"
              class="px-3.5 py-6 text-center text-xs text-text-muted font-medium"
            >
              لا توجد سجلات غير فارغة متأثرة حالياً.
            </div>
          </div>
        </div>

        <!-- العناصر المحمية -->
        <div
          v-if="preview.protected?.length"
          class="p-3 rounded-xl bg-success/10 border border-success/25 space-y-1.5"
        >
          <span class="block text-[11px] font-extrabold text-success">
            العناصر المحمية التي لن يتم المساس بها:
          </span>
          <div class="flex flex-wrap gap-1.5">
            <span
              v-for="label in preview.protected"
              :key="label"
              class="px-2 py-0.5 rounded-md bg-surface-section border border-surface-border text-[10px] font-bold text-text-secondary"
            >
              {{ label }}
            </span>
          </div>
        </div>

        <!-- خطأ التنفيذ أو التحقق من الباك إند -->
        <div
          v-if="submitError"
          class="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-bold leading-relaxed"
        >
          {{ submitError }}
        </div>

        <!-- حقول التأكيد الثلاثي -->
        <div class="space-y-3 pt-1 border-t border-surface-border">
          <div>
            <AppInput
              id="system-reset-password"
              v-model="password"
              type="password"
              label="1. أدخل كلمة المرور الحالية لتأكيد هويتك"
              placeholder="كلمة مرور حسابك الحالي"
              :disabled="submitting"
            />
            <p v-if="fieldErrors.password" class="text-danger text-[11px] font-bold mt-1">
              {{ fieldErrors.password }}
            </p>
          </div>

          <div class="space-y-1.5">
            <AppInput
              id="system-reset-phrase"
              v-model="confirmationPhrase"
              type="text"
              dir="ltr"
              label="2. اكتب عبارة التأكيد التالية حرفياً"
              :placeholder="expectedPhrase"
              :disabled="submitting"
              input-class="font-mono tracking-wide"
            />
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="text-text-muted">
                العبارة المطلوبة:
                <code
                  dir="ltr"
                  class="inline-block px-2 py-0.5 rounded bg-surface-ground border border-surface-border text-text-primary font-mono font-black select-all"
                >
                  {{ expectedPhrase }}
                </code>
              </span>
              <span
                v-if="confirmationPhrase.length > 0"
                class="font-bold"
                :class="phraseMatches ? 'text-success' : 'text-danger'"
              >
                {{ phraseMatches ? 'مطابقة' : 'غير مطابقة' }}
              </span>
            </div>
            <p v-if="fieldErrors.confirmation_phrase" class="text-danger text-[11px] font-bold">
              {{ fieldErrors.confirmation_phrase }}
            </p>
          </div>
        </div>

        <!-- أزرار التحكم مع العدّاد التنازلي -->
        <div
          class="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-surface-border"
        >
          <span class="text-[11px] font-bold text-text-muted">
            <template v-if="countdown > 0">
              قفل الحماية الزمني: سيتفعّل الزر بعد
              <span class="font-mono font-black text-danger">{{ countdown }}</span>
              ثوانٍ
            </template>
            <template v-else-if="!canSubmit && !submitting">
              أكمل كلمة المرور وعبارة التأكيد الحرفية لتفعيل زر التنفيذ.
            </template>
            <template v-else-if="submitting">
              جارٍ إنشاء النسخة الاحتياطية ثم تنفيذ التصفير... لا تغلق الصفحة.
            </template>
          </span>

          <div class="flex items-center justify-end gap-2">
            <AppButton
              variant="secondary"
              size="sm"
              type="button"
              :disabled="submitting"
              @click="closeModal"
            >
              إلغاء
            </AppButton>

            <AppButton
              :variant="isFullMode ? 'danger' : 'warning'"
              size="sm"
              type="submit"
              :disabled="!canSubmit"
            >
              <svg
                v-if="submitting"
                class="animate-spin w-4 h-4 ml-1.5 text-white"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  class="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  stroke-width="4"
                ></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
              </svg>
              <span>{{ executeButtonLabel }}</span>
            </AppButton>
          </div>
        </div>
      </form>
    </div>
  </AppDialog>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useToast } from 'vue-toastification'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import settingService from '@/services/settingService'
import AppDialog from '@/components/ui/AppDialog.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    required: true,
    validator: (value) => ['transactions_only', 'full'].includes(value),
  },
})

const emit = defineEmits(['update:modelValue', 'reset-completed'])

const toast = useToast()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const loadingPreview = ref(false)
const previewError = ref('')
const preview = ref(null)
const showZeroTables = ref(false)

const password = ref('')
const confirmationPhrase = ref('')
const submitting = ref(false)
const submitError = ref('')
const fieldErrors = ref({
  password: '',
  confirmation_phrase: '',
})
const resetResult = ref(null)

const countdown = ref(5)
let countdownTimer = null

const isFullMode = computed(() => props.mode === 'full')

const expectedPhrase = computed(() => {
  if (preview.value?.confirmation_phrase) return preview.value.confirmation_phrase
  return isFullMode.value ? 'RESET-ALL-SYSTEM' : 'RESET-TRANSACTIONS'
})

const phraseMatches = computed(() => confirmationPhrase.value === expectedPhrase.value)

const modalTitle = computed(() => {
  if (resetResult.value) return 'اكتملت عملية التصفير'
  return isFullMode.value
    ? 'تأكيد تصفير النظام بالكامل'
    : 'تأكيد تصفير الحركات وإبقاء البيانات الأساسية'
})

const canViewBackups = computed(() => authStore.can('backup.view'))

const displayedDeleteItems = computed(() => {
  const list = preview.value?.will_delete || []
  return showZeroTables.value ? list : list.filter((item) => Number(item.count) > 0)
})

const displayedResetItems = computed(() => {
  const list = preview.value?.will_reset || []
  return showZeroTables.value ? list : list.filter((item) => Number(item.count) > 0)
})

const canSubmit = computed(() => {
  return (
    !loadingPreview.value &&
    !previewError.value &&
    !submitting.value &&
    !resetResult.value &&
    countdown.value === 0 &&
    password.value.length > 0 &&
    phraseMatches.value
  )
})

const executeButtonLabel = computed(() => {
  if (submitting.value) return 'جارٍ التصفير...'
  if (countdown.value > 0) return `انتظر (${countdown.value})`
  return isFullMode.value ? 'تأكيد التصفير الكامل' : 'تأكيد تصفير الحركات'
})

const formatNumber = (value) => {
  return Number(value || 0).toLocaleString('en-US')
}

const stopCountdown = () => {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
}

const startCountdown = () => {
  stopCountdown()
  countdown.value = 5
  countdownTimer = setInterval(() => {
    if (countdown.value <= 1) {
      countdown.value = 0
      stopCountdown()
    } else {
      countdown.value -= 1
    }
  }, 1000)
}

const resetLocalState = () => {
  stopCountdown()
  preview.value = null
  previewError.value = ''
  showZeroTables.value = false
  password.value = ''
  confirmationPhrase.value = ''
  submitError.value = ''
  fieldErrors.value = { password: '', confirmation_phrase: '' }
  resetResult.value = null
  countdown.value = 5
}

const loadPreview = async () => {
  loadingPreview.value = true
  previewError.value = ''
  stopCountdown()

  try {
    const response = await settingService.previewSystemReset(props.mode)
    preview.value = response.data?.data || null
    startCountdown()
  } catch (err) {
    previewError.value =
      err.response?.data?.message || 'تعذر جلب معاينة السجلات المتأثرة من الخادم.'
  } finally {
    loadingPreview.value = false
  }
}

const submitReset = async () => {
  if (!canSubmit.value) return

  submitting.value = true
  submitError.value = ''
  fieldErrors.value = { password: '', confirmation_phrase: '' }

  try {
    const response = await settingService.executeSystemReset({
      mode: props.mode,
      password: password.value,
      confirmation_phrase: confirmationPhrase.value,
    })

    resetResult.value = response.data?.data || null
    password.value = ''
    confirmationPhrase.value = ''
    stopCountdown()

    await Promise.allSettled([
      authStore.refreshCurrentUser(),
      settingStore.fetchSettings(),
      settingStore.fetchRuntimeSettings(true),
    ])

    emit('reset-completed', resetResult.value)
    toast.success(response.data?.message || 'تم تنفيذ عملية تصفير النظام بنجاح.')
  } catch (err) {
    const status = err.response?.status
    const errors = err.response?.data?.errors || {}

    if (status === 422) {
      fieldErrors.value = {
        password: errors.password?.[0] || '',
        confirmation_phrase: errors.confirmation_phrase?.[0] || '',
      }
      submitError.value =
        err.response?.data?.message || 'يرجى مراجعة كلمة المرور وعبارة التأكيد الحرفية.'
    } else if (status === 409) {
      submitError.value =
        err.response?.data?.message || 'توجد عملية تصفير أخرى قيد التنفيذ حالياً.'
    } else if (status === 403) {
      submitError.value = 'ليست لديك صلاحية تنفيذ عملية تصفير النظام.'
    } else {
      submitError.value =
        err.response?.data?.message ||
        'تعذر تنفيذ التصفير. تأكد من سلامة خدمة النسخ الاحتياطي ثم أعد المحاولة.'
    }

    toast.error(submitError.value)
  } finally {
    submitting.value = false
  }
}

const copyBackupFilename = async () => {
  const filename = resetResult.value?.backup_file
  if (!filename) return

  try {
    await navigator.clipboard.writeText(filename)
    toast.success('تم نسخ اسم ملف النسخة الاحتياطية.')
  } catch {
    toast.info(`اسم الملف: ${filename}`)
  }
}

const reloadSystem = () => {
  window.location.href = '/app/dashboard'
}

const goToBackups = () => {
  window.location.href = '/app/settings/backups'
}

const closeModal = () => {
  if (submitting.value) return
  if (resetResult.value) {
    reloadSystem()
    return
  }
  emit('update:modelValue', false)
}

const handleDialogToggle = (nextValue) => {
  if (!nextValue) {
    closeModal()
  }
}

watch(
  () => [props.modelValue, props.mode],
  ([isOpen]) => {
    if (isOpen) {
      resetLocalState()
      loadPreview()
    } else {
      stopCountdown()
    }
  },
)

onBeforeUnmount(() => {
  stopCountdown()
})
</script>
