<!-- src/views/accounts/AccountsTree.vue -->
<template>
  <AppCard class="!p-0 overflow-hidden">
    <!-- شريط البحث والتحكم العلوي المدمج -->
    <div
      class="px-4 py-3 border-b border-surface-border bg-surface-ground/40 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
    >
      <!-- حقل البحث الفوري -->
      <div class="relative flex-1 max-w-md">
        <MagnifyingGlassIcon
          class="w-4 h-4 text-text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="ابحث بالاسم أو الكود المحاسبي..."
          class="w-full h-9 pr-9 pl-8 rounded-lg border border-surface-border bg-surface-section text-sm text-text-primary placeholder:text-text-muted/70 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
        />
        <button
          v-if="searchQuery"
          @click="searchQuery = ''"
          type="button"
          class="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary p-0.5 rounded cursor-pointer"
          title="مسح البحث"
        >
          <XMarkIcon class="w-4 h-4" />
        </button>
      </div>

      <!-- أزرار التحكم + عدّاد الحسابات -->
      <div class="flex items-center justify-between sm:justify-end gap-2">
        <span class="text-xs text-text-muted font-medium ml-1">
          الإجمالي: <strong class="font-mono text-text-primary">{{ totalCount }}</strong> حساب
        </span>

        <button
          type="button"
          @click="expandAll"
          class="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-surface-border bg-surface-section text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary/50 transition-colors cursor-pointer"
        >
          <ArrowsPointingOutIcon class="w-3.5 h-3.5" />
          توسيع الكل
        </button>

        <button
          type="button"
          @click="collapseAll"
          class="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-surface-border bg-surface-section text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-primary/50 transition-colors cursor-pointer"
        >
          <ArrowsPointingInIcon class="w-3.5 h-3.5" />
          طي الكل
        </button>
      </div>
    </div>

    <!-- حالة التحميل -->
    <div v-if="loading" class="p-14 flex flex-col items-center justify-center space-y-3">
      <div
        class="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin"
      ></div>
      <span class="text-sm text-text-secondary font-medium">جاري تحميل شجرة الحسابات...</span>
    </div>

    <!-- جدول الشجرة الموحّد (أعمدة متوازية تماماً) -->
    <div v-else-if="visibleRows.length > 0" class="overflow-x-auto">
      <table class="w-full text-right border-collapse">
        <thead>
          <tr
            class="border-b border-surface-border bg-surface-ground/70 text-[11px] font-bold text-text-muted uppercase tracking-wide"
          >
            <th class="py-3 pr-4 pl-3 w-auto">الحساب المحاسبي</th>
            <th class="py-3 px-3 w-36 hidden md:table-cell">التصنيف</th>
            <th class="py-3 px-3 w-24 text-center hidden sm:table-cell">الطبيعة</th>
            <th class="py-3 px-4 w-40 text-left">الرصيد</th>
            <th class="py-3 pl-4 pr-2 w-32 text-center">إجراءات</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-surface-border/50">
          <tr
            v-for="row in visibleRows"
            :key="row.node.id"
            @click="row.hasChildren ? toggleNode(row.node.id) : null"
            class="group transition-colors duration-150"
            :class="[
              row.level === 0
                ? 'bg-surface-ground/35 hover:bg-surface-ground/70'
                : 'bg-surface-section hover:bg-primary/[0.04]',
              row.hasChildren ? 'cursor-pointer' : '',
            ]"
          >
            <!-- عمود الكود واسم الحساب مع إزاحة شجرية نظيفة -->
            <td
              class="py-3 pl-3"
              :style="{ paddingRight: `${row.level * 26 + 16}px` }"
            >
              <div class="flex items-center gap-2.5 min-w-0">
                <!-- سهم الطي/التوسيع -->
                <button
                  v-if="row.hasChildren"
                  type="button"
                  @click.stop="toggleNode(row.node.id)"
                  class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-text-muted hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                  :title="row.isExpanded ? 'طي الفرع' : 'توسيع الفرع'"
                >
                  <ChevronDownIcon
                    class="w-4 h-4 transition-transform duration-200"
                    :class="{ 'rotate-90': !row.isExpanded }"
                  />
                </button>
                <span
                  v-else
                  class="flex h-6 w-6 shrink-0 items-center justify-center text-surface-border"
                >
                  <span class="w-1.5 h-1.5 rounded-full bg-text-muted/40"></span>
                </span>

                <!-- أيقونة هادئة للمجلد أو الحساب الطرفي -->
                <FolderOpenIcon
                  v-if="row.hasChildren && row.isExpanded"
                  class="w-4 h-4 shrink-0 text-primary"
                />
                <FolderIcon
                  v-else-if="row.hasChildren"
                  class="w-4 h-4 shrink-0"
                  :class="row.level === 0 ? 'text-primary' : 'text-text-muted'"
                />
                <DocumentTextIcon v-else class="w-4 h-4 shrink-0 text-text-muted/70" />

                <!-- الكود -->
                <span
                  class="font-mono text-xs font-bold shrink-0 min-w-[3.25rem]"
                  :class="row.level === 0 ? 'text-primary' : 'text-text-secondary'"
                >
                  {{ row.node.code }}
                </span>

                <!-- اسم الحساب -->
                <span
                  class="truncate"
                  :class="
                    row.level === 0
                      ? 'text-sm font-extrabold text-text-primary'
                      : row.hasChildren
                        ? 'text-sm font-bold text-text-primary'
                        : 'text-sm font-medium text-text-primary'
                  "
                  :title="row.node.name"
                >
                  {{ row.node.name }}
                </span>

                <!-- عدّاد الأبناء الهادئ -->
                <span
                  v-if="row.hasChildren"
                  class="text-[11px] font-mono text-text-muted shrink-0"
                >
                  ({{ row.node.children.length }})
                </span>

                <!-- أيقونة قفل هادئة للحسابات القياسية المثبتة -->
                <LockClosedIcon
                  v-if="row.node.is_system"
                  class="w-3.5 h-3.5 shrink-0 text-text-muted/50"
                  title="حساب قياسي مثبّت في هيكل النظام (محمي من التعديل والحذف)"
                />

                <!-- مؤشر صغير فقط إذا كان الحساب ملزماً بمركز تكلفة -->
                <span
                  v-if="row.node.requires_cost_center"
                  class="hidden lg:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-warning/10 text-warning border border-warning/25 shrink-0"
                  title="يلزم تحديد مركز تكلفة عند الترحيل على هذا الحساب"
                >
                  مركز تكلفة
                </span>
              </div>
            </td>

            <!-- عمود التصنيف -->
            <td class="py-3 px-3 hidden md:table-cell whitespace-nowrap">
              <span class="text-xs text-text-secondary">
                {{ getTypeLabel(row.node.type) }}
              </span>
              <span
                v-if="row.node.is_control"
                class="mr-1.5 text-[10px] font-semibold text-primary"
                title="حساب حاكم لأستاذ مساعد يُدار من شاشته المخصصة"
              >
                • حاكم
              </span>
            </td>

            <!-- عمود الطبيعة -->
            <td class="py-3 px-3 text-center hidden sm:table-cell whitespace-nowrap">
              <span
                class="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full"
                :class="
                  row.node.nature === 'credit'
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                "
              >
                {{ row.node.nature === 'credit' ? 'دائن' : 'مدين' }}
              </span>
            </td>

            <!-- عمود الرصيد (محاذاة عمودية مثالية) -->
            <td class="py-3 px-4 text-left font-mono whitespace-nowrap">
              <span
                class="text-sm"
                :class="[
                  row.level === 0 || row.hasChildren ? 'font-extrabold' : 'font-semibold',
                  Number(row.node.current_balance || 0) < 0
                    ? 'text-danger'
                    : Number(row.node.current_balance || 0) > 0
                      ? 'text-text-primary'
                      : 'text-text-muted',
                ]"
              >
                {{ formatCurrency(row.node.current_balance || 0) }}
              </span>
            </td>

            <!-- عمود الإجراءات -->
            <td class="py-3 pl-4 pr-2 whitespace-nowrap" @click.stop>
              <div class="flex items-center justify-center gap-1">
                <button
                  v-if="authStore.can('report.account_statement')"
                  @click="$emit('view-ledger', row.node)"
                  type="button"
                  class="p-1.5 rounded-lg text-text-muted hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                  title="عرض كشف الحساب (دفتر الأستاذ)"
                >
                  <BookOpenIcon class="w-4 h-4" />
                </button>

                <button
                  v-if="authStore.can('account.create') && row.node.can_add_children"
                  @click="$emit('add-child', row.node)"
                  type="button"
                  class="p-1.5 rounded-lg text-text-muted hover:text-success hover:bg-success/10 transition-colors cursor-pointer"
                  title="إضافة حساب فرعي تحته"
                >
                  <PlusIcon class="w-4 h-4" />
                </button>

                <button
                  v-if="authStore.can('account.update') && row.node.can_edit"
                  @click="$emit('edit-node', row.node)"
                  type="button"
                  class="p-1.5 rounded-lg text-text-muted hover:text-info hover:bg-info/10 transition-colors cursor-pointer"
                  title="تعديل الحساب"
                >
                  <PencilSquareIcon class="w-4 h-4" />
                </button>

                <button
                  v-if="authStore.can('account.delete') && row.node.can_delete"
                  @click="$emit('delete-node', row.node)"
                  type="button"
                  class="p-1.5 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                  title="حذف الحساب"
                >
                  <TrashIcon class="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- لا توجد نتائج مطابقة للبحث -->
    <div
      v-else-if="accounts && accounts.length > 0"
      class="p-12 text-center flex flex-col items-center justify-center space-y-3"
    >
      <MagnifyingGlassIcon class="w-8 h-8 text-text-muted" />
      <div>
        <h3 class="text-sm font-bold text-text-primary">لا توجد حسابات مطابقة للبحث</h3>
        <p class="text-xs text-text-muted mt-1">
          جرّب البحث باسم أو كود آخر، أو امسح البحث لعرض الشجرة الرئيسية.
        </p>
      </div>
      <AppButton variant="secondary" size="sm" @click="searchQuery = ''"> مسح البحث </AppButton>
    </div>

    <!-- الدليل فارغ -->
    <div v-else class="p-12 text-center flex flex-col items-center justify-center space-y-2">
      <BookOpenIcon class="w-9 h-9 text-text-muted" />
      <h3 class="text-sm font-bold text-text-primary">دليل الحسابات فارغ</h3>
      <p class="text-xs text-text-muted">لم يتم العثور على أي حسابات مسجلة في النظام.</p>
    </div>
  </AppCard>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import {
  ChevronDownIcon,
  FolderIcon,
  FolderOpenIcon,
  DocumentTextIcon,
  LockClosedIcon,
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  BookOpenIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
} from '@heroicons/vue/24/outline'

const props = defineProps({
  accounts: {
    type: Array,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['add-child', 'edit-node', 'delete-node', 'view-ledger'])

const authStore = useAuthStore()
const searchQuery = ref('')

// الشجرة تبدأ مغلقة بالكامل افتراضياً (تظهر الجذور الأربعة فقط ويفتح المستخدم ما يريد)
const expandedIds = ref(new Set())

const isSearching = computed(() => Boolean(searchQuery.value.trim()))

const countNodes = (nodes) => {
  let total = 0
  if (!Array.isArray(nodes)) return 0
  for (const n of nodes) {
    total += 1
    if (Array.isArray(n.children) && n.children.length > 0) {
      total += countNodes(n.children)
    }
  }
  return total
}

const totalCount = computed(() => countNodes(props.accounts))

const filteredTree = computed(() => {
  const list = Array.isArray(props.accounts) ? props.accounts : []
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return list

  const filterNodes = (nodes) => {
    const result = []
    for (const node of nodes) {
      const matchedChildren = Array.isArray(node.children) ? filterNodes(node.children) : []
      const selfMatches =
        String(node.name || '').toLowerCase().includes(query) ||
        String(node.code || '').toLowerCase().includes(query)

      if (selfMatches || matchedChildren.length > 0) {
        result.push({
          ...node,
          children: matchedChildren,
        })
      }
    }
    return result
  }

  return filterNodes(list)
})

// تحويل العقد الظاهرة فقط إلى صفوف مسطّحة لضمان محاذاة الأعمدة 100%
const visibleRows = computed(() => {
  const rows = []
  const walk = (nodes, level = 0) => {
    if (!Array.isArray(nodes)) return
    for (const node of nodes) {
      const hasChildren = Array.isArray(node.children) && node.children.length > 0
      const isExpanded = hasChildren && (isSearching.value || expandedIds.value.has(node.id))
      rows.push({
        node,
        level,
        hasChildren,
        isExpanded,
      })
      if (isExpanded) {
        walk(node.children, level + 1)
      }
    }
  }
  walk(filteredTree.value, 0)
  return rows
})

const toggleNode = (id) => {
  const next = new Set(expandedIds.value)
  if (next.has(id)) {
    next.delete(id)
  } else {
    next.add(id)
  }
  expandedIds.value = next
}

const expandAll = () => {
  const next = new Set()
  const walk = (nodes) => {
    if (!Array.isArray(nodes)) return
    for (const n of nodes) {
      if (Array.isArray(n.children) && n.children.length > 0) {
        next.add(n.id)
        walk(n.children)
      }
    }
  }
  walk(props.accounts)
  expandedIds.value = next
}

const collapseAll = () => {
  expandedIds.value = new Set()
}

// توسيع مسار حساب معين (يُستخدم بعد إضافة حساب جديد ليراه المستخدم مباشرة)
const expandPathTo = (targetId) => {
  const pathIds = []
  const findPath = (nodes, trail = []) => {
    if (!Array.isArray(nodes)) return false
    for (const n of nodes) {
      if (n.id === targetId) {
        pathIds.push(...trail)
        return true
      }
      if (Array.isArray(n.children) && n.children.length > 0) {
        if (findPath(n.children, [...trail, n.id])) return true
      }
    }
    return false
  }
  if (findPath(props.accounts)) {
    const next = new Set(expandedIds.value)
    pathIds.forEach((id) => next.add(id))
    expandedIds.value = next
  }
}

const getTypeLabel = (type) => {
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
  return map[type] || type
}

defineExpose({ expandAll, collapseAll, expandPathTo })
</script>
