<template>
  <div class="relative pl-2 border-r-2 border-surface-border/60 mr-4 my-2 transition-all">
    <div
      class="flex items-center justify-between p-3 rounded-lg bg-surface-ground hover:bg-surface-border/40 transition-colors group border border-surface-border/40"
    >
      <div class="flex items-center space-x-3 space-x-reverse min-w-0">
        <button
          v-if="hasChildren"
          @click="toggleExpand"
          class="p-1 rounded-md hover:bg-surface-section text-text-secondary focus:outline-none transition-transform duration-200"
          :class="{ '-rotate-90': !isExpanded }"
          type="button"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>

        <span v-else class="p-1 text-text-muted">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
            />
          </svg>
        </span>

        <div class="flex flex-col md:flex-row md:items-center gap-1 md:gap-2.5 min-w-0">
          <span
            class="font-mono text-xs text-text-muted bg-surface-section px-1.5 py-0.5 rounded border border-surface-border/60"
          >
            {{ node.code }}
          </span>
          <span class="font-bold text-text-primary text-sm truncate">
            {{ node.name }}
          </span>
          <span
            v-if="hasChildren"
            class="px-2 py-0.5 text-[10px] font-bold rounded-full border bg-info/10 text-info border-info/30"
          >
            رئيسي ({{ node.children.length }})
          </span>
          <span
            v-else
            class="px-2 py-0.5 text-[10px] font-bold rounded-full border bg-primary/10 text-primary border-primary/30"
          >
            فرعي / طرفي
          </span>
          <span
            :class="[
              'px-2 py-0.5 text-[10px] font-bold rounded-full border',
              node.is_active
                ? 'bg-success/10 text-success border-success/30'
                : 'bg-danger/10 text-danger border-danger/30',
            ]"
          >
            {{ node.is_active ? 'نشط' : 'موقوف' }}
          </span>
        </div>
      </div>

      <div class="flex items-center space-x-3 space-x-reverse">
        <span
          v-if="node.description"
          class="hidden lg:inline-block text-xs text-text-muted max-w-xs truncate pl-2 border-l border-surface-border/60"
          :title="node.description"
        >
          {{ node.description }}
        </span>

        <div
          class="flex items-center opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity space-x-1 space-x-reverse"
        >
          <button
            v-if="authStore.can('cost_center.create')"
            @click.stop="$emit('add-child', node)"
            class="p-1 text-success hover:bg-success/10 rounded transition-colors"
            title="إضافة مركز تكلفة فرعي"
            type="button"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 4v16m8-8H4"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('cost_center.update')"
            @click.stop="$emit('edit-node', node)"
            class="p-1 text-info hover:bg-info/10 rounded transition-colors"
            title="تعديل مركز التكلفة"
            type="button"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('cost_center.delete') && !hasChildren"
            @click.stop="$emit('delete-node', node)"
            class="p-1 text-danger hover:bg-danger/10 rounded transition-colors"
            title="حذف مركز التكلفة"
            type="button"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div v-if="isExpanded && hasChildren" class="mt-1">
      <CostCenterNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        @add-child="$emit('add-child', $event)"
        @edit-node="$emit('edit-node', $event)"
        @delete-node="$emit('delete-node', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'

const props = defineProps({
  node: {
    type: Object,
    required: true,
  },
})

defineEmits(['add-child', 'edit-node', 'delete-node'])

const authStore = useAuthStore()
const isExpanded = ref(true)

const hasChildren = computed(() => Array.isArray(props.node.children) && props.node.children.length > 0)

const toggleExpand = () => {
  isExpanded.value = !isExpanded.value
}
</script>
