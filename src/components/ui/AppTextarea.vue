<!--src/components/ui/AppTextarea.vue-->
<template>
  <div>
    <label
      v-if="label"
      :for="id"
      :class="[
        'block mb-1.5',
        variant === 'sales'
          ? 'text-sm font-medium text-gray-300'
          : 'text-xs font-semibold text-text-muted tracking-wide',
      ]"
    >
      {{ label }}
      <span v-if="required" class="text-danger">*</span>
    </label>
    <textarea
      :id="id"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
      :placeholder="placeholder"
      :required="required"
      :rows="rows"
      :class="[
        'block w-full rounded-md transition-all duration-200 p-3 focus:outline-none text-sm font-bold',
        variant === 'sales'
          ? 'bg-[#25272e] border border-[#383b45] text-white placeholder:text-gray-500 placeholder:font-normal shadow-sm focus:border-[#e05e2b] focus:ring-1 focus:ring-[#e05e2b] focus:shadow-[0_0_10px_rgba(224,94,43,0.3)]'
          : 'bg-surface-ground/75 dark:bg-surface-ground/90 border border-surface-border/90 text-text-primary placeholder:text-text-muted/60 placeholder:font-normal shadow-inner hover:border-primary/50 focus:bg-surface-section focus:border-primary focus:ring-2 focus:ring-primary/20 focus:shadow-sm',
      ]"
    ></textarea>
    <p v-if="error" class="mt-1 text-xs font-bold text-danger">{{ error }}</p>
  </div>
</template>

<script setup>
defineProps({
  id: { type: String, required: true },
  label: { type: String, default: '' },
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  required: { type: Boolean, default: false },
  error: { type: String, default: '' },
  rows: { type: [String, Number], default: 3 },
  variant: { type: String, default: 'default' },
})

defineEmits(['update:modelValue'])
</script>
