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

      <label
        for="store-wholesale-only"
        class="flex items-start gap-3 p-3.5 rounded-xl border border-surface-border bg-surface-ground/40 hover:border-primary/40 transition-colors cursor-pointer select-none"
      >
        <input
          id="store-wholesale-only"
          type="checkbox"
          v-model="form.wholesale_only"
          class="mt-0.5 h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
        />
        <div class="space-y-0.5">
          <span class="block text-xs font-black text-text-primary">
            فرع جملة فقط (استبعاد الوحدة الصغرى / الحبة)
          </span>
          <span class="block text-[11px] text-text-muted leading-relaxed">
            عند التفعيل تُستبعد الوحدة الأساسية الصغرى (مثل الحبة/القطعة) ويُحصر البيع والشراء والتحويل والجرد في وحدات الجملة فقط (مثل الدستة والكرتونة)، وتُمنع التحويلات الواردة بكسور الوحدة الصغرى.
          </span>
        </div>
      </label>

      <!-- مخازن الجملة تعمل بأكبر وحدة تلقائياً، فلا داعي لعرض الخيار معها -->
      <label
        v-if="!form.wholesale_only"
        for="store-default-largest-unit"
        class="flex items-start gap-3 p-3.5 rounded-xl border border-surface-border bg-surface-ground/40 hover:border-primary/40 transition-colors cursor-pointer select-none"
      >
        <input
          id="store-default-largest-unit"
          type="checkbox"
          v-model="form.default_to_largest_unit"
          class="mt-0.5 h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
        />
        <div class="space-y-0.5">
          <span class="block text-xs font-black text-text-primary">
            الوحدة الافتراضية هي الأكبر (مثل الكرتونة)
          </span>
          <span class="block text-[11px] text-text-muted leading-relaxed">
            عند اختيار صنف في الشراء أو التحويل أو البيع أو الجرد تُختار أكبر وحدة تلقائياً، وتبقى بقية الوحدات متاحة بما فيها الحبة. مناسب للمخزن الرئيسي.
          </span>
        </div>
      </label>

      <label
        for="store-thermal-header"
        class="flex items-start gap-3 p-3.5 rounded-xl border border-surface-border bg-surface-ground/40 hover:border-primary/40 transition-colors cursor-pointer select-none"
      >
        <input
          id="store-thermal-header"
          type="checkbox"
          v-model="form.thermal_header_enabled"
          class="mt-0.5 h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
        />
        <div class="space-y-0.5">
          <span class="block text-xs font-black text-text-primary">
            طباعة الترويسة في الفاتورة الحرارية
          </span>
          <span class="block text-[11px] text-text-muted leading-relaxed">
            عند الإيقاف تطبع فواتير هذا المخزن الحرارية بدون الشعار واسم المنشأة والعنوان والهاتف والرقم الضريبي.
          </span>
        </div>
      </label>

      <label
        for="store-barcode-invoice"
        class="flex items-start gap-3 p-3.5 rounded-xl border border-surface-border bg-surface-ground/40 hover:border-primary/40 transition-colors cursor-pointer select-none"
      >
        <input
          id="store-barcode-invoice"
          type="checkbox"
          v-model="form.barcode_invoice_enabled"
          class="mt-0.5 h-4 w-4 rounded border-surface-border text-primary focus:ring-primary cursor-pointer"
        />
        <div class="space-y-0.5">
          <span class="block text-xs font-black text-text-primary">
            السماح بفاتورة حرارية بالباركود
          </span>
          <span class="block text-[11px] text-text-muted leading-relaxed">
            تظهر في شاشة البيع علامة «فاتورة بالباركود» لطباعة باركود الصنف بدل اسمه للعميل الذي تختاره.
          </span>
        </div>
      </label>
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
  wholesale_only: false,
  default_to_largest_unit: false,
  thermal_header_enabled: true,
  barcode_invoice_enabled: false,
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
        wholesale_only: Boolean(newData.wholesale_only),
        default_to_largest_unit: Boolean(newData.default_to_largest_unit),
        thermal_header_enabled: newData.thermal_header_enabled !== false,
        barcode_invoice_enabled: Boolean(newData.barcode_invoice_enabled),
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
