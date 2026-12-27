<!--src/views/price-lists/PriceListForm.vue-->
<template>
  <form @submit.prevent="handleSubmit" dir="rtl">
    <div class="space-y-1.5 text-right">
      <AppInput
        id="price-list-name"
        label="اسم فئة السعر"
        v-model="form.name"
        placeholder="مثال: جملة، قطاعي، موزعين"
        required
      />
      <p v-if="nameMissing" class="text-danger text-xs font-bold">اسم فئة السعر مطلوب.</p>
      <p class="text-[11px] text-text-muted leading-relaxed">
        بعد الحفظ تُكتب أسعار الفئة من شاشة الصنف، تبويب "فئات الأسعار والخصومات".
      </p>
    </div>

    <div class="mt-8 flex justify-end space-x-3 space-x-reverse">
      <AppButton type="button" variant="secondary" @click="emit('cancel')"> إلغاء </AppButton>
      <AppButton type="submit" :disabled="isSaving">
        <span v-if="isSaving">جاري الحفظ...</span>
        <span v-else>حفظ الفئة</span>
      </AppButton>
    </div>
  </form>
</template>

<script setup>
import { ref, watch } from 'vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  initialData: { type: Object, default: null },
  isSaving: { type: Boolean, default: false },
})

const emit = defineEmits(['submit', 'cancel'])

const nameMissing = ref(false)
const form = ref({ id: null, name: '' })

watch(
  () => props.initialData,
  (data) => {
    form.value = { id: data?.id ?? null, name: data?.name || '' }
    nameMissing.value = false
  },
  { immediate: true },
)

const handleSubmit = () => {
  const name = form.value.name.trim()
  nameMissing.value = !name
  if (!name) return

  emit('submit', { id: form.value.id, name })
}
</script>
