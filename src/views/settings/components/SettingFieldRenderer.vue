<!-- src/views/settings/components/SettingFieldRenderer.vue -->
<template>
  <div class="font-sans text-right" dir="rtl">
    <!-- 1. نوع الحقل: صورة / شعار (Image Upload & Preview) -->
    <div
      v-if="setting.type === 'image'"
      class="p-4 bg-surface-card border border-surface-border rounded-xl space-y-3 transition-all hover:border-primary/40 shadow-2xs"
    >
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div class="space-y-0.5 pr-0.5">
          <div class="flex items-center gap-2">
            <label class="text-xs font-bold text-text-primary block">
              {{ setting.label || setting.key }}
            </label>
            <span
              class="text-[10px] font-bold px-2 py-0.5 rounded-full border"
              :class="
                currentImageUrl
                  ? 'bg-success/15 text-success border-success/30'
                  : 'bg-surface-ground text-text-muted border-surface-border'
              "
            >
              {{ currentImageUrl ? 'شعار مفعّل' : 'الشعار الافتراضي' }}
            </span>
          </div>
          <p v-if="setting.description" class="text-[11px] text-text-muted leading-relaxed">
            {{ setting.description }}
          </p>
        </div>

        <!-- أزرار التحكم بالشعار -->
        <div class="flex items-center gap-2 self-start sm:self-center shrink-0">
          <input
            ref="fileInputRef"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            class="hidden"
            @change="handleFileSelect"
          />

          <button
            type="button"
            @click="triggerFileInput"
            :disabled="settingStore.uploadingLogo"
            class="h-9 px-3.5 bg-primary hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <svg
              v-if="settingStore.uploadingLogo"
              class="animate-spin w-3.5 h-3.5 text-white"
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
            <svg v-else class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            <span>
              {{
                settingStore.uploadingLogo
                  ? 'جارٍ المعالجة والرفع...'
                  : currentImageUrl
                    ? 'تغيير الشعار'
                    : 'رفع شعار الشركة'
              }}
            </span>
          </button>

          <!-- زر حذف الشعار مع تأكيد فوري -->
          <template v-if="currentImageUrl && !settingStore.uploadingLogo">
            <button
              v-if="!confirmingDelete"
              type="button"
              @click="confirmingDelete = true"
              class="h-9 px-3 bg-surface-ground hover:bg-danger/10 text-text-secondary hover:text-danger border border-surface-border hover:border-danger/30 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
              title="حذف الشعار والعودة للشعار الافتراضي"
            >
              <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
              <span>حذف</span>
            </button>

            <div v-else class="flex items-center gap-1.5">
              <button
                type="button"
                @click="handleDeleteLogo"
                class="h-9 px-3 bg-danger hover:bg-danger/90 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                @click="confirmingDelete = false"
                class="h-9 px-2.5 bg-surface-ground hover:bg-surface-border/60 text-text-secondary border border-surface-border text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </template>
        </div>
      </div>

      <!-- منطقة معاينة الشعار -->
      <div
        class="flex flex-col sm:flex-row items-center gap-4 p-3 bg-surface-ground/70 border border-dashed border-surface-border rounded-xl"
      >
        <div
          class="w-full sm:w-56 h-24 bg-white rounded-lg border border-slate-200 flex items-center justify-center p-2 overflow-hidden shrink-0 shadow-2xs"
        >
          <img
            v-if="currentImageUrl && !imageLoadFailed"
            :key="currentImageUrl"
            :src="currentImageUrl"
            alt="معاينة شعار الشركة"
            class="max-h-full max-w-full object-contain"
            @error="imageLoadFailed = true"
            @load="imageLoadFailed = false"
          />
          <div v-else class="text-center text-slate-400 space-y-1">
            <svg
              class="w-7 h-7 mx-auto opacity-60"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.5"
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span class="text-[10px] font-bold block">لم يتم رفع شعار مخصص بعد</span>
          </div>
        </div>

        <div class="text-[11px] text-text-muted space-y-1 leading-relaxed">
          <p class="font-bold text-text-secondary">إرشادات الصورة المثالية للطباعة:</p>
          <ul class="list-disc list-inside space-y-0.5">
            <li>
              الصيغ المدعومة: <span class="font-mono font-bold">PNG, JPG, WEBP</span> (يفضل PNG
              بخلفية شفافة).
            </li>
            <li>الحد الأقصى لحجم الملف: <span class="font-mono font-bold">2 MB</span>.</li>
            <li>يتم فحص الصورة وإعادة معالجتها تلقائياً لضمان الأمان وجودة الطباعة على A4 و A5.</li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 2. نوع الحقل: قيمة منطقية (Boolean Switch) -->
    <div
      v-else-if="setting.type === 'boolean' || setting.type === 'bool'"
      class="flex items-center justify-between p-3.5 bg-surface-card border border-surface-border rounded-xl transition-all hover:border-primary/40 shadow-2xs"
    >
      <div class="space-y-1 pr-1 flex-1 pl-4">
        <div class="flex items-center gap-2">
          <label class="text-xs font-bold text-text-primary cursor-pointer select-none">
            {{ setting.label || setting.key }}
          </label>
          <span
            class="text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors"
            :class="
              modelValue
                ? 'bg-success/15 text-success border border-success/30'
                : 'bg-surface-ground text-text-muted border border-surface-border'
            "
          >
            {{ modelValue ? 'مفعّل' : 'معطّل' }}
          </span>
        </div>
        <p v-if="setting.description" class="text-[11px] text-text-muted leading-relaxed">
          {{ setting.description }}
        </p>
      </div>

      <!-- مفتاح التبديل المنزلق (Toggle Switch) -->
      <button
        type="button"
        dir="ltr"
        role="switch"
        :aria-checked="!!modelValue"
        @click="modelValue = !modelValue"
        :class="modelValue ? 'bg-primary' : 'bg-surface-border dark:bg-slate-700'"
        class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-2xs"
      >
        <span
          :class="modelValue ? 'translate-x-5' : 'translate-x-0'"
          class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
        />
      </button>
    </div>

    <!-- 3. نوع الحقل: مصفوفة / شرائح JSON (مثل أرقام الهواتف أو القوائم) -->
    <div
      v-else-if="setting.type === 'json' || setting.type === 'array'"
      class="p-3.5 bg-surface-card border border-surface-border rounded-xl space-y-3 transition-all hover:border-primary/40 shadow-2xs"
    >
      <div class="space-y-0.5 pr-0.5">
        <label class="text-xs font-bold text-text-primary block">
          {{ setting.label || setting.key }}
        </label>
        <p v-if="setting.description" class="text-[11px] text-text-muted leading-relaxed">
          {{ setting.description }}
        </p>
      </div>

      <!-- شريط عرض الشرائح الحالية -->
      <div
        class="flex flex-wrap gap-2 min-h-9 p-2 bg-surface-ground/70 border border-surface-border rounded-lg items-center"
      >
        <span
          v-for="(chip, idx) in chipsList"
          :key="idx"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface-card border border-surface-border text-primary font-mono text-xs font-bold rounded-lg shadow-2xs"
        >
          <span>{{ chip }}</span>
          <button
            type="button"
            @click="removeChip(idx)"
            class="text-text-muted hover:text-danger p-0.5 rounded transition-colors cursor-pointer"
            title="حذف هذا العنصر"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </span>

        <span
          v-if="chipsList.length === 0"
          class="text-text-muted text-[11px] font-medium pr-1 select-none"
        >
          لا توجد أرقام أو عناصر مضافة حالياً.
        </span>
      </div>

      <!-- حقل إدخال قيمة جديدة للشرائح -->
      <div class="flex items-center gap-2">
        <input
          type="text"
          v-model="newChipInput"
          @keydown.enter.prevent="addChip"
          placeholder="أدخل القيمة ثم اضغط Enter للإضافة..."
          class="flex-1 h-9 px-3 bg-surface-ground border border-surface-border focus:border-primary focus:bg-surface-card rounded-lg text-text-primary text-xs font-medium focus:ring-2 focus:ring-primary/20 outline-none transition-all shadow-2xs placeholder:text-text-muted"
        />
        <button
          type="button"
          @click="addChip"
          :disabled="!newChipInput.trim()"
          class="h-9 px-4 bg-primary hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shadow-2xs flex items-center gap-1"
        >
          <span>+</span>
          <span>إضافة</span>
        </button>
      </div>
    </div>

    <!-- نوع الحقل: لون (Color Picker) -->
    <div
      v-else-if="setting.type === 'color'"
      class="flex items-center justify-between gap-4 p-3.5 bg-surface-card border border-surface-border rounded-xl transition-all hover:border-primary/40 shadow-2xs"
    >
      <div class="space-y-1 pr-1 flex-1">
        <label :for="`setting-${setting.key}`" class="text-xs font-bold text-text-primary block">
          {{ setting.label || setting.key }}
        </label>
        <p v-if="setting.description" class="text-[11px] text-text-muted leading-relaxed">
          {{ setting.description }}
        </p>
      </div>

      <div class="flex items-center gap-2 shrink-0" dir="ltr">
        <span class="text-xs font-mono font-bold text-text-secondary">{{ modelValue }}</span>
        <input
          :id="`setting-${setting.key}`"
          type="color"
          v-model="modelValue"
          class="h-9 w-14 p-1 bg-surface-ground border border-surface-border focus:border-primary rounded-lg cursor-pointer focus:ring-2 focus:ring-primary/20 outline-none shadow-2xs"
        />
      </div>
    </div>

    <!-- 4. نوع الحقل: رقمي أو نصي (String / Integer / Textarea) -->
    <div
      v-else
      class="p-3.5 bg-surface-card border border-surface-border rounded-xl space-y-2 transition-all hover:border-primary/40 shadow-2xs"
    >
      <div class="space-y-0.5 pr-0.5">
        <label class="text-xs font-bold text-text-primary block">
          {{ setting.label || setting.key }}
        </label>
        <p v-if="setting.description" class="text-[11px] text-text-muted leading-relaxed">
          {{ setting.description }}
        </p>
      </div>

      <!-- نص طويل (Textarea) للترويسة أو التذييل والملاحظات -->
      <textarea
        v-if="isLongTextField"
        v-model="modelValue"
        rows="3"
        class="block w-full p-2.5 bg-surface-ground border border-surface-border focus:border-primary focus:bg-surface-card rounded-lg text-text-primary text-xs font-semibold focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none shadow-2xs placeholder:text-text-muted"
        placeholder="أدخل النص هنا..."
      ></textarea>

      <!-- حقل رقمي (Integer) -->
      <input
        v-else-if="setting.type === 'integer' || setting.type === 'int'"
        type="number"
        v-model.number="modelValue"
        class="block w-full h-9 px-3 bg-surface-ground border border-surface-border focus:border-primary focus:bg-surface-card rounded-lg text-text-primary font-mono text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none transition-all shadow-2xs"
      />

      <!-- حقل نصي قياسي (String) -->
      <input
        v-else
        type="text"
        v-model="modelValue"
        class="block w-full h-9 px-3 bg-surface-ground border border-surface-border focus:border-primary focus:bg-surface-card rounded-lg text-text-primary text-xs font-semibold focus:ring-2 focus:ring-primary/20 outline-none transition-all shadow-2xs"
      />
    </div>

    <!-- رسالة خطأ التحقق إن وجدت -->
    <p v-if="displayedError" class="text-danger text-[10px] font-bold mt-1 pr-2">
      {{ displayedError }}
    </p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useSettingStore } from '@/stores/settingStore'
import settingService from '@/services/settingService'
import { useToast } from 'vue-toastification'

const modelValue = defineModel({ required: true })

const props = defineProps({
  setting: {
    type: Object,
    required: true,
  },
  error: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['logo-updated'])

const settingStore = useSettingStore()
const toast = useToast()

// --- إدارة حقل الشعار (Image) ---
const fileInputRef = ref(null)
const localImageError = ref(null)
const imageLoadFailed = ref(false)
const confirmingDelete = ref(false)

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024

const currentImageUrl = computed(() => {
  if (props.setting.type !== 'image') return null
  return settingService.getLogoUrl(modelValue.value)
})

watch(currentImageUrl, () => {
  imageLoadFailed.value = false
})

const displayedError = computed(() => {
  if (props.error) return props.error
  if (props.setting.type === 'image') {
    return localImageError.value || settingStore.validationErrors?.logo?.[0] || null
  }
  return null
})

const triggerFileInput = () => {
  localImageError.value = null
  confirmingDelete.value = false
  fileInputRef.value?.click()
}

const handleFileSelect = async (event) => {
  const file = event.target.files?.[0]
  event.target.value = ''

  if (!file) return

  localImageError.value = null

  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    const msg = 'صيغة الصورة غير مدعومة. يرجى اختيار صورة بصيغة PNG أو JPG أو WEBP.'
    localImageError.value = msg
    toast.error(msg)
    return
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const msg = 'حجم صورة الشعار يجب ألا يتجاوز 2 ميجابايت.'
    localImageError.value = msg
    toast.error(msg)
    return
  }

  try {
    const response = await settingStore.uploadCompanyLogo(file)
    emit('logo-updated')
    toast.success(response.message || 'تم رفع وتحديث شعار الشركة بنجاح.')
  } catch (err) {
    const backendMsg =
      err.response?.data?.errors?.logo?.[0] ||
      err.response?.data?.message ||
      'تعذر رفع شعار الشركة.'
    localImageError.value = backendMsg
    toast.error(backendMsg)
  }
}

const handleDeleteLogo = async () => {
  localImageError.value = null
  confirmingDelete.value = false

  try {
    const response = await settingStore.deleteCompanyLogo()
    emit('logo-updated')
    toast.success(response.message || 'تم حذف شعار الشركة بنجاح.')
  } catch (err) {
    const backendMsg = err.response?.data?.message || 'تعذر حذف شعار الشركة.'
    localImageError.value = backendMsg
    toast.error(backendMsg)
  }
}

// --- تمييز ما إذا كان الحقل النصي يتطلب صندوق كتابة متعدد الأسطر ---
const isLongTextField = computed(() => {
  if (props.setting.type !== 'string') return false
  const key = props.setting.key?.toLowerCase() || ''
  return (
    key.includes('footer') ||
    key.includes('header') ||
    key.includes('notes') ||
    key.includes('address')
  )
})

// --- إدارة شرائح الـ JSON ---
const newChipInput = ref('')

const chipsList = computed(() => {
  if (Array.isArray(modelValue.value)) {
    return modelValue.value
  }
  if (typeof modelValue.value === 'string' && modelValue.value.trim().length > 0) {
    try {
      const parsed = JSON.parse(modelValue.value)
      return Array.isArray(parsed) ? parsed : [modelValue.value]
    } catch {
      return [modelValue.value]
    }
  }
  return []
})

const addChip = () => {
  const trimmed = newChipInput.value.trim()
  if (!trimmed) return

  const current = Array.isArray(chipsList.value) ? [...chipsList.value] : []
  if (!current.includes(trimmed)) {
    current.push(trimmed)
    modelValue.value = current
  }
  newChipInput.value = ''
}

const removeChip = (index) => {
  const current = [...chipsList.value]
  current.splice(index, 1)
  modelValue.value = current
}
</script>
