<!-- src/views/accounts/AccountNode.vue -->
<template>
  <div
    class="relative transition-all"
    :class="level > 0 ? 'mr-4 sm:mr-6 pr-3 border-r-2 border-surface-border/60 mt-1.5' : 'mb-2.5'"
  >
    <div
      @click="$emit('select', node)"
      role="button"
      tabindex="0"
      @keydown.enter.prevent="$emit('select', node)"
      class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition-all duration-150 cursor-pointer group select-none"
      :class="nodeRowClasses"
    >
      <!-- الجانب الأيمن: زر التوسيع + الأيقونة + الكود + الاسم + الشارات -->
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <!-- زر الطي والتوسيع -->
        <button
          v-if="hasChildren"
          @click.stop="$emit('toggle', node.id)"
          type="button"
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-surface-ground transition-all"
          :title="isExpanded ? 'طي الفروع' : 'توسيع الفروع'"
        >
          <ChevronDownIcon
            class="w-4 h-4 transition-transform duration-200"
            :class="{ 'rotate-90': !isExpanded }"
          />
        </button>
        <span v-else class="w-6 shrink-0 flex items-center justify-center">
          <span class="w-1.5 h-1.5 rounded-full bg-surface-border"></span>
        </span>

        <!-- أيقونة الحساب -->
        <div
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors"
          :class="iconContainerClass"
        >
          <FolderOpenIcon v-if="hasChildren && isExpanded" class="w-4 h-4" />
          <FolderIcon v-else-if="hasChildren" class="w-4 h-4" />
          <DocumentTextIcon v-else class="w-4 h-4" />
        </div>

        <!-- الكود + الاسم + الشارات -->
        <div class="flex flex-col min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              class="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0"
              :class="
                isSelected
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface-ground text-text-secondary border-surface-border'
              "
            >
              {{ node.code }}
            </span>

            <span
              class="truncate"
              :class="
                level === 0
                  ? 'text-sm sm:text-base font-extrabold text-text-primary'
                  : hasChildren
                    ? 'text-sm font-bold text-text-primary'
                    : 'text-sm font-semibold text-text-primary'
              "
            >
              {{ node.name }}
            </span>

            <span
              v-if="hasChildren"
              class="text-[10px] font-bold text-text-muted bg-surface-ground px-1.5 py-0.5 rounded-full border border-surface-border/70 shrink-0"
            >
              {{ node.children.length }}
            </span>
          </div>

          <!-- صف الشارات الدلالية -->
          <div class="flex flex-wrap items-center gap-1 mt-1">
            <AppBadge :variant="typeBadgeVariant" size="xs" pill>
              {{ typeLabel }}
            </AppBadge>

            <AppBadge
              :variant="node.nature === 'credit' ? 'warning' : 'info'"
              size="xs"
              pill
            >
              {{ node.nature === 'credit' ? 'دائن' : 'مدين' }}
            </AppBadge>

            <AppBadge
              v-if="node.is_system"
              variant="neutral"
              size="xs"
              pill
              title="حساب قياسي مثبت في هيكل النظام لا يُعدّل ولا يُحذف"
            >
              <LockClosedIcon class="w-2.5 h-2.5 ml-1" />
              قياسي مثبت
            </AppBadge>

            <AppBadge
              v-if="node.is_control"
              variant="primary"
              size="xs"
              pill
              title="حساب حاكم لأستاذ مساعد يُدار من شاشته المخصصة"
            >
              حساب حاكم
            </AppBadge>

            <AppBadge
              v-if="node.requires_cost_center"
              variant="warning"
              size="xs"
              pill
              title="يلزم تحديد مركز تكلفة عند الترحيل على هذا الحساب"
            >
              مركز تكلفة إلزامي
            </AppBadge>
          </div>
        </div>
      </div>

      <!-- الجانب الأيسر: الرصيد + أزرار الإجراءات -->
      <div class="flex items-center gap-3 shrink-0">
        <div class="text-left font-mono">
          <div
            v-if="node.current_balance === null || node.current_balance === undefined"
            class="text-xs font-medium text-text-muted"
            title="الرصيد مخفي خارج نطاق صلاحياتك"
          >
            مخفي
          </div>
          <template v-else>
            <div
              class="text-xs sm:text-sm font-extrabold"
              :class="balanceTextClass"
            >
              {{ formatCurrency(node.current_balance) }}
            </div>
            <div class="text-[10px] text-text-muted hidden sm:block">
              {{ hasChildren ? 'إجمالي الفرع' : 'الرصيد الحالي' }}
            </div>
          </template>
        </div>

        <!-- أزرار الإجراءات السريعة -->
        <div
          class="flex items-center gap-1 transition-opacity"
          :class="isSelected ? 'opacity-100' : 'opacity-100 md:opacity-0 group-hover:opacity-100'"
        >
          <button
            v-if="authStore.can('account.create') && node.can_add_children"
            @click.stop="$emit('add-child', node)"
            type="button"
            class="p-1.5 rounded-lg text-success hover:bg-success/10 border border-transparent hover:border-success/25 transition-colors"
            title="إضافة حساب فرعي تحت هذا الحساب"
          >
            <PlusIcon class="w-4 h-4" />
          </button>

          <button
            v-if="authStore.can('account.update') && node.can_edit"
            @click.stop="$emit('edit-node', node)"
            type="button"
            class="p-1.5 rounded-lg text-info hover:bg-info/10 border border-transparent hover:border-info/25 transition-colors"
            title="تعديل الحساب المخصص"
          >
            <PencilSquareIcon class="w-4 h-4" />
          </button>

          <button
            v-if="authStore.can('account.delete') && node.can_delete"
            @click.stop="$emit('delete-node', node)"
            type="button"
            class="p-1.5 rounded-lg text-danger hover:bg-danger/10 border border-transparent hover:border-danger/25 transition-colors"
            title="حذف الحساب المخصص"
          >
            <TrashIcon class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>

    <!-- الأبناء المتداخلون -->
    <div v-if="hasChildren && isExpanded" class="mt-1">
      <AccountNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :level="level + 1"
        :selected-id="selectedId"
        :expanded-ids="expandedIds"
        @select="$emit('select', $event)"
        @toggle="$emit('toggle', $event)"
        @add-child="$emit('add-child', $event)"
        @edit-node="$emit('edit-node', $event)"
        @delete-node="$emit('delete-node', $event)"
      />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import {
  ChevronDownIcon,
  FolderIcon,
  FolderOpenIcon,
  DocumentTextIcon,
  LockClosedIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
} from '@heroicons/vue/24/outline'

const props = defineProps({
  node: {
    type: Object,
    required: true,
  },
  level: {
    type: Number,
    default: 0,
  },
  selectedId: {
    type: [Number, String, null],
    default: null,
  },
  expandedIds: {
    type: Object, // Set
    required: true,
  },
})

defineEmits(['select', 'toggle', 'add-child', 'edit-node', 'delete-node'])

const authStore = useAuthStore()

const hasChildren = computed(
  () => Array.isArray(props.node.children) && props.node.children.length > 0,
)
const isExpanded = computed(() => props.expandedIds.has(props.node.id))
const isSelected = computed(() => props.selectedId === props.node.id)

const rootDigit = computed(() => String(props.node.code || '').charAt(0))

const nodeRowClasses = computed(() => {
  if (isSelected.value) {
    return 'bg-primary/10 border-primary/60 ring-1 ring-primary/25 shadow-sm'
  }
  if (props.level === 0) {
    return 'bg-surface-section border-surface-border hover:border-primary/45 shadow-sm'
  }
  return 'bg-surface-ground/55 dark:bg-surface-ground/45 border-surface-border/60 hover:bg-surface-section hover:border-surface-border'
})

const iconContainerClass = computed(() => {
  if (props.level === 0) {
    switch (rootDigit.value) {
      case '1':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      case '2':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
      case '3':
        return 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30'
      case '4':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
    }
  }
  if (hasChildren.value) {
    return 'bg-primary/10 text-primary border-primary/25'
  }
  return 'bg-surface-section text-text-muted border-surface-border'
})

const balanceTextClass = computed(() => {
  const val = Number(props.node.current_balance || 0)
  if (val < 0) return 'text-danger'
  if (val > 0) return 'text-text-primary'
  return 'text-text-muted'
})

const typeLabel = computed(() => {
  const map = {
    system: 'هيكلي',
    cash: 'خزينة / نقدي',
    bank: 'بنكي',
    customer: 'عملاء',
    supplier: 'موردين',
    expense: 'مصروفات',
    income: 'إيرادات',
    normal: 'عام',
  }
  return map[props.node.type] || props.node.type
})

const typeBadgeVariant = computed(() => {
  const map = {
    system: 'neutral',
    cash: 'success',
    bank: 'info',
    customer: 'primary',
    supplier: 'warning',
    expense: 'danger',
    income: 'success',
    normal: 'neutral',
  }
  return map[props.node.type] || 'neutral'
})
</script>
