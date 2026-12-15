<!--src/views/fiscal-years/FiscalYearModal.vue-->
<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="modelValue"
      class="fixed inset-0 bg-black/60 flex items-center justify-center z-40 p-4"
      @click.self="close"
    >
      <Transition
        appear
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div
          class="bg-surface-section border border-surface-border rounded-xl shadow-2xl p-6 w-full max-w-2xl transform text-right font-sans"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="title"
          dir="rtl"
        >
          <div class="flex justify-between items-center border-b border-surface-border pb-3 mb-5">
            <h3 id="modal-title" class="text-lg font-bold text-text-primary">
              {{ title }}
            </h3>
            <button
              type="button"
              @click="close"
              class="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-ground transition-colors cursor-pointer"
              aria-label="Close"
            >
              <svg
                class="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M6 18L18 6M6 6l12 12"
                ></path>
              </svg>
            </button>
          </div>

          <FiscalYearForm
            :initial-data="fiscalYear"
            :is-saving="isSaving"
            :validation-errors="validationErrors"
            @submit="handleFormSubmit"
            @cancel="close"
          />
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import FiscalYearForm from './FiscalYearForm.vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  fiscalYear: {
    type: Object,
    default: null,
  },
  isSaving: {
    type: Boolean,
    default: false,
  },
  validationErrors: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['update:modelValue', 'save'])

const title = computed(() =>
  props.fiscalYear && props.fiscalYear.id ? 'تعديل بيانات السنة المالية' : 'إضافة سنة مالية جديدة',
)

const close = () => {
  emit('update:modelValue', false)
}

const handleFormSubmit = (formData) => {
  emit('save', formData)
}
</script>
