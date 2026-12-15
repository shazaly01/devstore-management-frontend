<template>
  <AppCard class="overflow-hidden">
    <div v-if="loading" class="p-12 flex flex-col items-center justify-center space-y-3">
      <div
        class="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"
      ></div>
      <span class="text-sm text-text-secondary font-medium">جاري تحميل شجرة مراكز التكلفة...</span>
    </div>

    <div v-else-if="costCenters && costCenters.length > 0" class="p-5 overflow-x-auto min-h-[360px]">
      <div class="min-w-[600px] border-r-2 border-dashed border-surface-border/40 pr-2">
        <CostCenterNode
          v-for="rootCenter in costCenters"
          :key="rootCenter.id"
          :node="rootCenter"
          @add-child="$emit('add-child', $event)"
          @edit-node="$emit('edit-node', $event)"
          @delete-node="$emit('delete-node', $event)"
        />
      </div>
    </div>

    <div v-else class="p-12 text-center flex flex-col items-center justify-center space-y-4">
      <div class="p-4 bg-surface-ground rounded-full text-text-muted">
        <svg class="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.5"
            d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
          />
        </svg>
      </div>
      <div class="max-w-sm">
        <h3 class="text-base font-bold text-text-primary mb-1">لا توجد مراكز تكلفة مضافة بعد</h3>
        <p class="text-xs text-text-muted">
          يمكنك إضافة مراكز تكلفة رئيسية وفرعية لتتبع ربحية ومصروفات كل فرع أو قسم بدقة.
        </p>
      </div>
    </div>
  </AppCard>
</template>

<script setup>
import AppCard from '@/components/ui/AppCard.vue'
import CostCenterNode from './CostCenterNode.vue'

defineProps({
  costCenters: {
    type: Array,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['add-child', 'edit-node', 'delete-node'])
</script>
