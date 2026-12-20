<!--src\components\forms\BanksDropdown.vue--->
<template>
  <div>
    <AppDropdown
      :id="id"
      :label="label"
      :model-value="modelValue"
      @update:model-value="$emit('update:modelValue', $event)"
      :options="banks"
      :loading="loading"
      :required="required"
      :disabled="disabled"
      :show-clear="showClear"
      :variant="variant"
      placeholder="اختر بنك..."
    />

    <p v-if="error" class="text-sm text-danger mt-1">{{ error }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useBankStore } from '@/stores/bankStore'
import { useLookupStore } from '@/stores/lookupStore'
import { storeToRefs } from 'pinia'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: [String, Number, null], default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  showClear: { type: Boolean, default: true },
  variant: { type: String, default: 'default' },
  useLookup: { type: Boolean, default: false },
})

defineEmits(['update:modelValue'])

const bankStore = useBankStore()
const lookupStore = useLookupStore()
const { banks: adminBanks, loading: adminLoading } = storeToRefs(bankStore)
const { banks: lookupBanks, banksLoading: lookupLoading } = storeToRefs(lookupStore)
const banks = computed(() => (props.useLookup ? lookupBanks.value : adminBanks.value))
const loading = computed(() => (props.useLookup ? lookupLoading.value : adminLoading.value))
const error = ref(null)

onMounted(async () => {
  if (banks.value.length === 0) {
    try {
      if (props.useLookup) {
        await lookupStore.fetchBanks()
      } else {
        // تمرير الصفحة الأولى وفلتر جلب عدد كافي للمنسدلة
        await bankStore.fetchBanks(1, { per_page: 1000 })
      }
    } catch (err) {
      error.value = 'فشل تحميل قائمة البنوك.'
      console.error('Failed to fetch banks for dropdown:', err)
    }
  }
})
</script>
