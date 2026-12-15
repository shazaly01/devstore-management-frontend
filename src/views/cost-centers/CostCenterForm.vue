<template>
  <form @submit.prevent="handleSubmit" class="space-y-5 text-right font-sans" dir="rtl">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <AppInput
          id="cost-center-code"
          label="كود مركز التكلفة"
          v-model="form.code"
          placeholder="مثال: CC-101"
          required
        />
        <p v-if="errors.code" class="text-danger text-xs mt-1 font-bold">
          كود مركز التكلفة مطلوب.
        </p>
        <p
          v-else-if="getServerValidationError('code')"
          class="text-danger text-xs mt-1 font-bold"
        >
          {{ getServerValidationError('code') }}
        </p>
      </div>

      <div>
        <AppInput
          id="cost-center-name"
          label="اسم مركز التكلفة"
          v-model="form.name"
          placeholder="مثال: فرع الخرطوم"
          required
        />
        <p v-if="errors.name" class="text-danger text-xs mt-1 font-bold">
          اسم مركز التكلفة مطلوب.
        </p>
        <p
          v-else-if="getServerValidationError('name')"
          class="text-danger text-xs mt-1 font-bold"
        >
          {{ getServerValidationError('name') }}
        </p>
      </div>
    </div>

    <div>
      <AppDropdown
        id="cost-center-parent"
        label="مركز التكلفة الرئيسي (الأب) — اختياري"
        v-model="form.parent_id"
        :options="parentOptions"
        option-label="label"
        option-value="id"
        placeholder="مركز رئيسي جذر (بدون أب)"
        :show-clear="true"
      />
      <p
        v-if="getServerValidationError('parent_id')"
        class="text-danger text-xs mt-1 font-bold"
      >
        {{ getServerValidationError('parent_id') }}
      </p>
    </div>

    <div>
      <AppTextarea
        id="cost-center-description"
        label="الوصف / الملاحظات (اختياري)"
        v-model="form.description"
        placeholder="وصف مختصر لدور هذا المركز أو الفرع..."
        :rows="3"
      />
      <p
        v-if="getServerValidationError('description')"
        class="text-danger text-xs mt-1 font-bold"
      >
        {{ getServerValidationError('description') }}
      </p>
    </div>

    <div class="pt-2 border-t border-surface-border/60">
      <label class="flex items-center space-x-3 space-x-reverse cursor-pointer select-none">
        <input
          type="checkbox"
          id="cost-center-active"
          v-model="form.is_active"
          class="w-4 h-4 rounded border-surface-border bg-surface-ground text-primary focus:ring-primary/20 cursor-pointer accent-primary"
        />
        <div class="flex flex-col pr-2">
          <span class="text-sm font-bold text-text-primary">مركز التكلفة نشط ومفعّل</span>
          <span class="text-xs text-text-muted mt-0.5">
            عند الإيقاف، لن يظهر المركز للربط في الفواتير والسندات والقيود الجديدة مع بقاء تقاريره
            التاريخية محفوظة.
          </span>
        </div>
      </label>
    </div>

    <div class="mt-6 flex justify-end space-x-3 space-x-reverse pt-3 border-t border-surface-border">
      <AppButton type="button" variant="secondary" @click="$emit('cancel')" :disabled="isSaving">
        إلغاء
      </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ مركز التكلفة</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useCostCenterStore } from '@/stores/costCenterStore'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppTextarea from '@/components/ui/AppTextarea.vue'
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

const costCenterStore = useCostCenterStore()

const errors = reactive({
  code: false,
  name: false,
})

const createFreshForm = () => ({
  id: null,
  parent_id: null,
  code: '',
  name: '',
  description: '',
  is_active: true,
})

const form = ref(createFreshForm())

const getServerValidationError = (field) => {
  if (costCenterStore.validationErrors && costCenterStore.validationErrors[field]) {
    return costCenterStore.validationErrors[field][0]
  }
  return null
}

// تسوية شجرة المراكز مع استبعاد المركز الحالي وفروعه لتفادي الحلقات المفرغة
const parentOptions = computed(() => {
  const excludedIds = new Set()

  const collectDescendants = (list, targetId) => {
    for (const item of list) {
      if (item.id === targetId) {
        const markAll = (node) => {
          excludedIds.add(node.id)
          if (Array.isArray(node.children)) {
            node.children.forEach(markAll)
          }
        }
        markAll(item)
        return true
      }
      if (Array.isArray(item.children) && collectDescendants(item.children, targetId)) {
        return true
      }
    }
    return false
  }

  if (form.value.id) {
    collectDescendants(costCenterStore.costCenters, form.value.id)
  }

  const flatten = (list, depth = 0, result = []) => {
    list.forEach((cc) => {
      if (!excludedIds.has(cc.id)) {
        const prefix = depth > 0 ? '— '.repeat(depth) : ''
        result.push({
          id: cc.id,
          label: `${prefix}${cc.code} - ${cc.name}`,
        })
        if (Array.isArray(cc.children) && cc.children.length > 0) {
          flatten(cc.children, depth + 1, result)
        }
      }
    })
    return result
  }

  return flatten(costCenterStore.costCenters)
})

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      form.value = {
        id: newData.id || null,
        parent_id: newData.parent_id ? Number(newData.parent_id) : null,
        code: newData.code || '',
        name: newData.name || '',
        description: newData.description || '',
        is_active: newData.is_active !== undefined ? Boolean(newData.is_active) : true,
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  errors.code = false
  errors.name = false
  costCenterStore.clearErrors()

  if (!form.value.code || !form.value.code.trim()) {
    errors.code = true
    return
  }

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = true
    return
  }

  emit('submit', {
    id: form.value.id,
    parent_id: form.value.parent_id ? Number(form.value.parent_id) : null,
    code: form.value.code.trim(),
    name: form.value.name.trim(),
    description: form.value.description?.trim() || null,
    is_active: Boolean(form.value.is_active),
  })
}
</script>
