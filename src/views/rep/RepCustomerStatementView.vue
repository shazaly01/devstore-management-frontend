<!-- src/views/rep/RepCustomerStatementView.vue -->
<!-- كشف حساب العميل المبسّط للجوال: فترات سريعة + رصيد افتتاحي + حركات برصيد تراكمي -->
<template>
  <div class="space-y-3">
    <!-- اختيار الفترة -->
    <div class="flex gap-2 overflow-x-auto no-scrollbar">
      <button
        v-for="period in periods"
        :key="period.key"
        type="button"
        class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
        :class="
          activePeriod === period.key
            ? 'bg-primary text-white border-primary'
            : 'bg-surface-section text-text-secondary border-surface-border'
        "
        @click="selectPeriod(period.key)"
      >
        {{ period.label }}
      </button>
    </div>

    <div v-if="repStore.customerStatementLoading && !statement" class="space-y-2">
      <SkeletonCard class="h-24" />
      <SkeletonCard v-for="n in 4" :key="n" class="h-14" />
    </div>

    <div
      v-else-if="repStore.error && !statement"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ repStore.error }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="load"
      >
        إعادة المحاولة
      </button>
    </div>

    <template v-else-if="statement">
      <!-- الملخص -->
      <section class="rounded-xl border border-surface-border bg-surface-section p-4 space-y-2">
        <p class="text-sm font-black">{{ statement.customer.name }}</p>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="rounded-lg bg-surface-ground p-2">
            <p class="text-text-muted font-bold">رصيد أول المدة</p>
            <p class="font-black text-sm">
              {{ formatCurrency(statement.summary.opening_balance) }}
            </p>
          </div>
          <div class="rounded-lg bg-primary/10 p-2">
            <p class="text-text-muted font-bold">الرصيد الختامي</p>
            <p class="font-black text-sm text-primary">
              {{ formatCurrency(statement.summary.closing_balance) }}
            </p>
          </div>
          <div class="rounded-lg bg-surface-ground p-2">
            <p class="text-text-muted font-bold">فواتير (مدين)</p>
            <p class="font-black text-sm">{{ formatCurrency(statement.summary.total_debit) }}</p>
          </div>
          <div class="rounded-lg bg-surface-ground p-2">
            <p class="text-text-muted font-bold">سدادات (دائن)</p>
            <p class="font-black text-sm text-success">
              {{ formatCurrency(statement.summary.total_credit) }}
            </p>
          </div>
        </div>
      </section>

      <p v-if="statement.lines.length === 0" class="text-center text-sm text-text-muted py-6">
        لا توجد حركات في هذه الفترة
      </p>

      <!-- الحركات (الأحدث أولاً لسهولة القراءة على الجوال) -->
      <ul v-else class="space-y-2">
        <li
          v-for="line in linesNewestFirst"
          :key="line.id"
          class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
        >
          <div
            class="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center"
            :class="line.credit > 0 ? 'bg-success/15 text-success' : 'bg-primary/10 text-primary'"
          >
            <ArrowDownLeftIcon v-if="line.credit > 0" class="h-5 w-5" />
            <ArrowUpRightIcon v-else class="h-5 w-5" />
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-xs font-black truncate">{{ line.description }}</p>
            <p class="text-[11px] text-text-muted">
              {{ line.date }} · الرصيد {{ formatCurrency(line.balance) }}
            </p>
          </div>
          <p class="text-sm font-black shrink-0" :class="line.credit > 0 ? 'text-success' : ''">
            {{ line.credit > 0 ? '-' : '+'
            }}{{ formatCurrency(line.credit > 0 ? line.credit : line.debit) }}
          </p>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import { ArrowDownLeftIcon, ArrowUpRightIcon } from '@heroicons/vue/24/outline'

const route = useRoute()
const repStore = useRepPortalStore()
const { customerStatement } = storeToRefs(repStore)

const periods = [
  { key: 'month', label: 'هذا الشهر' },
  { key: '3months', label: 'آخر 3 أشهر' },
  { key: 'year', label: 'هذه السنة' },
  { key: 'all', label: 'الكل' },
]
const activePeriod = ref('3months')

// يُعرض الكشف فقط إن كان يخص العميل الحالي (تجنب وميض كشف عميل سابق)
const statement = computed(() =>
  customerStatement.value?.customer?.id === Number(route.params.id)
    ? customerStatement.value
    : null,
)

const linesNewestFirst = computed(() => [...(statement.value?.lines ?? [])].reverse())

const toIsoDate = (date) => {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

const periodRange = (key) => {
  const today = new Date()
  if (key === 'month')
    return { from_date: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)) }
  if (key === '3months')
    return { from_date: toIsoDate(new Date(today.getFullYear(), today.getMonth() - 2, 1)) }
  if (key === 'year') return { from_date: toIsoDate(new Date(today.getFullYear(), 0, 1)) }
  return {}
}

const load = () => repStore.fetchCustomerStatement(route.params.id, periodRange(activePeriod.value))

const selectPeriod = (key) => {
  activePeriod.value = key
  load()
}

onMounted(load)
</script>
