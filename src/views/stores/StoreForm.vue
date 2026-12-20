<!--src/views/stores/StoreForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-5 text-right">
      <div>
        <AppInput
          id="store-name"
          label="اسم المخزن"
          v-model="form.name"
          placeholder="ادخل اسم المخزن (مثال: مخزن المواد الخام، المخزن الرئيسي)"
          required
        />
        <p v-if="errors.name" class="text-danger text-xs mt-1 font-bold">
          اسم المخزن مطلوب وإلزامي.
        </p>
      </div>

      <div>
        <AppInput
          id="store-location"
          label="الموقع / العنوان"
          v-model="form.location"
          placeholder="ادخل موقع أو عنوان المخزن (اختياري)"
        />
      </div>

      <div v-if="showCostCenterField" class="space-y-1">
        <CostCentersDropdown
          id="store-cost-center"
          label="مركز التكلفة / الفرع (اختياري)"
          v-model="form.cost_center_id"
          placeholder="بدون ربط بمركز تكلفة (عام)"
          :leaf-only="true"
          :show-clear="true"
        />
        <p class="text-[11px] text-text-muted pr-1">
          يُستنتج تلقائياً في قيود التحويل بين المخازن دون الحاجة لإدخاله في كل تحويل.
        </p>
      </div>
    </div>

    <div class="mt-8 flex justify-end space-x-3 space-x-reverse">
      <AppButton type="button" variant="secondary" @click="handleCancel"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ المخزن</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, computed, watch, reactive, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { useCostCenterStore } from '@/stores/costCenterStore'

import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'
import CostCentersDropdown from '@/components/forms/CostCentersDropdown.vue'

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

const authStore = useAuthStore()
const costCenterStore = useCostCenterStore()
const canViewCostCenters = computed(() => authStore.can('cost_center.view'))

const errors = reactive({
  name: false,
})

const createFreshForm = () => ({
  id: null,
  name: '',
  location: '',
  cost_center_id: null,
})

const form = ref(createFreshForm())

const showCostCenterField = computed(
  () =>
    canViewCostCenters.value &&
    (costCenterStore.hasActiveLeafCenters || Boolean(form.value.cost_center_id)),
)

onMounted(async () => {
  if (canViewCostCenters.value) {
    try {
      await costCenterStore.fetchLeafCostCenters()
    } catch {
      // تجاهل الخطأ بصمت حتى لا يتعطل نموذج المخزن للعملاء الذين لا يستخدمون مراكز التكلفة
    }
  }
})

watch(
  () => props.initialData,
  (newData) => {
    if (newData) {
      form.value = {
        id: newData.id,
        name: newData.name || '',
        location: newData.location || '',
        cost_center_id: newData.cost_center_id ?? null,
      }
    } else {
      form.value = createFreshForm()
    }
  },
  { immediate: true, deep: true },
)

const handleSubmit = () => {
  errors.name = false

  if (!form.value.name || !form.value.name.trim()) {
    errors.name = true
    return
  }

  emit('submit', { ...form.value })
}

const handleCancel = () => {
  emit('cancel')
}
</script>
