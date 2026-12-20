<!--src\components\ui\AppDialog.vue--->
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
      class="fixed inset-0 bg-black/60 z-40 flex items-center justify-center p-4"
      @click.self="close"
    >
      <Transition
        enter-active-class="transition ease-out duration-300"
        enter-from-class="opacity-0 scale-95"
        enter-to-class="opacity-100 scale-100"
        leave-active-class="transition ease-in duration-200"
        leave-from-class="opacity-100 scale-100"
        leave-to-class="opacity-0 scale-95"
      >
        <div
          v-if="modelValue"
          class="w-full max-h-[90vh] flex flex-col bg-surface-section rounded-xl border border-surface-border shadow-2xl overflow-hidden transition-colors duration-200"
          :class="sizeClass"
        >
          <div
            class="flex justify-between items-center px-6 py-4 border-b border-surface-border shrink-0 bg-surface-section"
          >
            <h3 class="text-lg font-bold text-text-primary">{{ title }}</h3>
            <button
              @click="close"
              type="button"
              class="w-8 h-8 inline-flex items-center justify-center rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-ground text-2xl leading-none transition-colors duration-150 cursor-pointer"
              aria-label="إغلاق"
            >
              &times;
            </button>
          </div>
          <div class="px-6 py-5 overflow-y-auto flex-1 min-h-0 custom-scrollbar">
            <slot />
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<script setup>
defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, required: true },
  sizeClass: { type: String, default: 'max-w-2xl' },
})

const emit = defineEmits(['update:modelValue'])

const close = () => {
  emit('update:modelValue', false)
}
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgb(var(--color-surface-border));
  border-radius: 20px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background-color: rgb(var(--color-text-muted));
}
</style>
