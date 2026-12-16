<!-- src/views/accounts/AccountForm.vue -->
<template>
  <form @submit.prevent="handleSubmit" class="text-right" dir="rtl">
    <div class="space-y-5">
      <!-- شريط الترقيم التلقائي ومعاينة الكود المقترح -->
      <div
        v-if="!isEditing"
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-primary/5 border border-primary/25"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary font-mono text-xs font-black"
          >
            #
          </span>
          <div class="min-w-0">
            <div class="text-xs font-bold text-text-primary">توليد الكود المحاسبي تلقائياً</div>
            <div class="text-[11px] text-text-muted truncate">
              يُنشئ النظام الكود التسلسلي تلقائياً تبعاً للحساب الأب المختار لضمان سلامة القوائم
              المالية.
            </div>
          </div>
        </div>
        <div
          v-if="previewNextCode"
          class="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-section border border-surface-border"
        >
          <span class="text-[10px] font-bold text-text-muted">الكود المتوقع:</span>
          <span class="font-mono text-xs font-black text-primary">{{ previewNextCode }}</span>
        </div>
      </div>

      <!-- الحساب الأب -->
      <div>
        <template v-if="!isEditing">
          <AppDropdown
            id="account-parent"
            label="الحساب الرئيسي (الأب) *"
            v-model="form.parent_id"
            :options="parentOptions"
            option-label="label"
            option-value="id"
            placeholder="اختر الحساب الأب للتفريع منه..."
            :show-clear="false"
            required
          />
          <p v-if="errors.parent_id" class="text-danger text-xs mt-1 font-bold">
            يجب اختيار الحساب الرئيسي (الأب) للتفريع منه داخل الشجرة القياسية.
          </p>
          <p
            v-else-if="getServerValidationError('parent_id')"
            class="text-danger text-xs mt-1 font-bold"
          >
            {{ getServerValidationError('parent_id') }}
          </p>
          <p class="text-[11px] text-text-muted mt-1">
            تظهر هنا الحسابات القابلة للتفريع فقط (تُستثنى الحسابات الحاكمة للخزائن والبنوك والعملاء
            أو الحسابات التي سُجّلت عليها قيود مالية).
          </p>
        </template>

        <div
          v-else
          class="p-3 rounded-lg bg-surface-ground border border-surface-border flex items-center justify-between gap-2"
        >
          <div class="text-xs text-text-muted font-semibold">الكود والموقع في الشجرة</div>
          <div class="flex items-center gap-2">
            <span
              class="font-mono text-xs font-bold px-2 py-0.5 rounded bg-surface-section border border-surface-border text-text-primary"
            >
              {{ initialData?.code }}
            </span>
            <span class="text-xs font-bold text-text-secondary">
              {{ selectedParentName || 'حساب فرعي' }}
            </span>
          </div>
        </div>
      </div>

      <!-- اسم الحساب -->
      <div>
        <AppInput
          id="account-name"
          label="اسم الحساب المالي *"
          v-model="form.name"
          placeholder="مثال: مصروفات الصيانة والتشغيل / أجهزة حاسوب ومعدات"
          required
        />
        <p v-if="errors.name" class="text-danger text-xs mt-1 font-bold">
          اسم الحساب المالي مطلوب ولا يمكن تركه فارغاً.
        </p>
        <p
          v-else-if="getServerValidationError('name')"
          class="text-danger text-xs mt-1 font-bold"
        >
          {{ getServerValidationError('name') }}
        </p>
      </div>

      <!-- الطبيعة والنوع -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-text-muted tracking-wide mb-1.5">
            طبيعة الحساب المحاسبية *
          </label>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              :aria-pressed="form.nature === 'debit'"
              @click="form.nature = 'debit'"
              class="px-3 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              :class="
                form.nature === 'debit'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-surface-border bg-surface-ground text-text-secondary hover:border-primary/40'
              "
            >
              <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
              مدين (Debit)
            </button>
            <button
              type="button"
              :aria-pressed="form.nature === 'credit'"
              @click="form.nature = 'credit'"
              class="px-3 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              :class="
                form.nature === 'credit'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-surface-border bg-surface-ground text-text-secondary hover:border-primary/40'
              "
            >
              <span class="w-2 h-2 rounded-full bg-amber-500"></span>
              دائن (Credit)
            </button>
          </div>
          <p
            v-if="getServerValidationError('nature')"
            class="text-danger text-xs mt-1 font-bold"
          >
            {{ getServerValidationError('nature') }}
          </p>
        </div>

        <div>
          <AppDropdown
            id="account-type"
            label="تصنيف الحساب *"
            v-model="form.type"
            :options="accountTypes"
            option-label="label"
            option-value="value"
            :show-clear="false"
            required
          />
          <p v-if="errors.type" class="text-danger text-xs mt-1 font-bold">
            نوع الحساب المختار غير صالح أو لم يتم تحديده.
          </p>
          <p
            v-else-if="getServerValidationError('type')"
            class="text-danger text-xs mt-1 font-bold"
          >
            {{ getServerValidationError('type') }}
          </p>
        </div>
      </div>

      <!-- إلزام مركز التكلفة -->
      <div class="pt-3 border-t border-surface-border/70">
        <label class="flex items-start gap-3 cursor-pointer select-none">
          <input
            type="checkbox"
            id="account-requires-cost-center"
            v-model="form.requires_cost_center"
            class="mt-0.5 w-4 h-4 rounded border-surface-border bg-surface-ground text-primary focus:ring-primary/20 cursor-pointer accent-primary"
          />
          <div class="flex flex-col">
            <span class="text-sm font-bold text-text-primary">
              إلزام تحديد مركز تكلفة عند الترحيل على هذا الحساب
            </span>
            <span class="text-xs text-text-muted mt-0.5">
              عند التفعيل، لن يُسمح بترحيل أي قيد يومية على هذا الحساب دون اختيار مركز تكلفة.
            </span>
          </div>
        </label>
      </div>

      <!-- ملاحظة الرصيد الافتتاحي -->
      <div
        v-if="!isEditing"
        class="p-3 rounded-lg bg-info/10 border border-info/25 text-xs text-text-secondary font-medium leading-relaxed"
      >
        ملاحظة محاسبية: يُنشأ الحساب برصيد صفري، ويتم إثبات الأرصدة الافتتاحية من شاشة
        <strong class="text-text-primary">دفتر القيود اليومية</strong> باختيار نوع
        <strong class="text-text-primary">قيد رصيد افتتاحي</strong> لضمان توازن القيد المزدوج.
      </div>
    </div>

    <div class="mt-7 pt-4 border-t border-surface-border/70 flex justify-end gap-3">
      <AppButton type="button" variant="secondary" @click="handleCancel"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>{{ isEditing ? 'حفظ التعديلات' : 'إضافة الحساب للشجرة' }}</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch, reactive, computed } from 'vue'
import { useAccountStore } from '@/stores/accountStore'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  initialData: {
    type: Object,
    default: null,
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['submit', 'cancel'])

const accountStore = useAccountStore()

const isEditing = computed(() => Boolean(props.initialData?.id))

const errors = reactive({
  name: false,
  parent_id: false,
  type: false,
})

const accountTypes = [
  { value: 'normal', label: 'عام / عادي' },
  { value: 'expense', label: 'مصروفات' },
  { value: 'income', label: 'إيرادات' },
  { value: 'cash', label: 'خزينة / نقدي' },
  { value: 'bank', label: 'بنكي' },
  { value: 'customer', label: 'عملاء' },
  { value: 'supplier', label: 'موردين' },
]

const createFreshForm = () => ({
  id: null,
  name: '',
  parent_id: '',
  type: 'normal',
  nature: 'debit',
  requires_cost_center: false,
})

const form = ref(createFreshForm())

const getServerValidationError = (field) => {
  if (accountStore.validationErrors && accountStore.validationErrors[field]) {
    return accountStore.validationErrors[field][0]
  }
  return null
}

// تسطيح شجرة الحسابات في خريطة سريعة للبحث وحساب الخيارات المسموح التفريع منها فقط
const flatAccountsMap = computed(() => {
  const map = new Map()
  const walk = (list, depth = 0) => {
    if (!Array.isArray(list)) return
    list.forEach((acc) => {
      map.set(acc.id, { ...acc, depth })
      if (acc.children && acc.children.length > 0) {
        walk(acc.children, depth + 1)
      }
    })
  }
  walk(accountStore.accounts)
  return map
})

const parentOptions = computed(() => {
  const result = []
  const walk = (list, depth = 0) => {
    if (!Array.isArray(list)) return
    list.forEach((acc) => {
      if (acc.can_add_children) {
        const prefix = depth > 0 ? `${'— '.repeat(depth)}` : ''
        result.push({
          id: acc.id,
          label: `${prefix}[${acc.code}] ${acc.name}`,
          code: acc.code,
          nature: acc.nature,
          type: acc.type,
        })
      }
      if (acc.children && acc.children.length > 0) {
        walk(acc.children, depth + 1)
      }
    })
  }
  walk(accountStore.accounts)
  return result
})

const selectedParentNode = computed(() => {
  if (!form.value.parent_id) return null
  return flatAccountsMap.value.get(Number(form.value.parent_id)) || null
})

const selectedParentName = computed(() => {
  const parent = selectedParentNode.value
  return parent ? `[${parent.code}] ${parent.name}` : ''
})

// معاينة تقريبية للكود التلقائي القادم لمساعدة المستخدم بصرياً
const previewNextCode = computed(() => {
  const parent = selectedParentNode.value
  if (!parent || !parent.code) return ''

  const parentCode = String(parent.code)
  const padLength = parentCode.length === 1 ? 1 : 2
  const children = Array.isArray(parent.children) ? parent.children : []

  let maxSuffix = 0
  children.forEach((child) => {
    const codeStr = String(child.code || '')
    if (codeStr.startsWith(parentCode)) {
      const suffix = codeStr.slice(parentCode.length)
      if (/^\d+$/.test(suffix)) {
        maxSuffix = Math.max(maxSuffix, Number(suffix))
      }
    }
  })

  const next = maxSuffix + 1
  const suffixStr = padLength > 1 ? String(next).padStart(padLength, '0') : String(next)
  return `${parentCode}${suffixStr}`
})

const inferTypeFromParent = (parent) => {
  if (!parent) return 'normal'
  const firstDigit = String(parent.code || '').charAt(0)
  if (firstDigit === '3') return 'income'
  if (firstDigit === '4') return 'expense'
  return parent.type && parent.type !== 'system' ? parent.type : 'normal'
}

// توريث الطبيعة والنوع تلقائياً عند تغيير الحساب الأب في وضع الإنشاء
watch(
  () => form.value.parent_id,
  (newParentId, oldParentId) => {
    if (isEditing.value || !newParentId || newParentId === oldParentId) return
    const parent = flatAccountsMap.value.get(Number(newParentId))
    if (parent) {
      form.value.nature = parent.nature || 'debit'
      form.value.type = inferTypeFromParent(parent)
    }
  },
)

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      const parentId = newData.parent_id ? Number(newData.parent_id) : ''
      const parent = parentId ? flatAccountsMap.value.get(parentId) : null
      form.value = {
        id: newData.id || null,
        name: newData.name || '',
        parent_id: parentId,
        type:
          newData.type && newData.type !== 'system'
            ? newData.type
            : inferTypeFromParent(parent),
        nature: newData.nature || parent?.nature || 'debit',
        requires_cost_center: Boolean(newData.requires_cost_center),
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  errors.name = false
  errors.parent_id = false
  errors.type = false
  accountStore.validationErrors = null

  if (!isEditing.value && !form.value.parent_id) {
    errors.parent_id = true
    return
  }

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = true
    return
  }

  const validTypes = ['cash', 'bank', 'customer', 'supplier', 'expense', 'income', 'normal']
  if (!form.value.type || !validTypes.includes(form.value.type)) {
    errors.type = true
    return
  }

  const payload = {
    id: form.value.id,
    name: form.value.name.trim(),
    type: form.value.type,
    nature: form.value.nature || 'debit',
    requires_cost_center: Boolean(form.value.requires_cost_center),
  }

  if (!isEditing.value) {
    payload.parent_id = Number(form.value.parent_id)
  }

  emit('submit', payload)
}

const handleCancel = () => {
  emit('cancel')
}
</script>
