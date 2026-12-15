<!--src/views/journal-entries/JournalEntryFilters.vue-->
<template>
  <AppCard class="mb-6">
    <div
      :class="['grid grid-cols-1 gap-4 items-end', gridColsClass]"
      dir="rtl"
    >
      <!-- بحث سريع -->
      <div class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary">بحث سريع</label>
        <div class="relative">
          <span
            class="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-text-muted"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </span>
          <input
            :value="searchQuery"
            @input="$emit('update:searchQuery', $event.target.value)"
            type="text"
            placeholder="رقم السند، الملاحظات والبيان..."
            class="block w-full pr-10 pl-4 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-semibold"
          />
        </div>
      </div>

      <!-- نوع الحركة المالية -->
      <div class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary"
          >نوع الحركة المالية</label
        >
        <div class="relative">
          <select
            :value="typeFilter"
            @change="$emit('update:typeFilter', $event.target.value)"
            class="block w-full pr-4 pl-10 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">
              كل المستندات الماليّة
            </option>
            <option value="journal" class="bg-surface-section text-text-primary">
              قيد يومية عام
            </option>
            <option value="adjustment" class="bg-surface-section text-text-primary">
              قيد تسوية محاسبية
            </option>
            <option value="receipt" class="bg-surface-section text-text-primary">
              سند قبض مالي
            </option>
            <option value="payment" class="bg-surface-section text-text-primary">
              سند صرف مالي
            </option>
            <option value="opening_balance" class="bg-surface-section text-text-primary">
              قيد رصيد افتتاحي
            </option>
            <option value="closing" class="bg-surface-section text-text-primary">
              قيد إقفال سنوي
            </option>
          </select>
          <div
            class="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-text-muted text-[10px]"
          >
            ▼
          </div>
        </div>
      </div>

      <!-- من تاريخ -->
      <div class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary">من تاريخ</label>
        <input
          type="date"
          :value="fromDate"
          @input="$emit('update:fromDate', $event.target.value)"
          class="block w-full px-3 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold font-mono cursor-pointer"
        />
      </div>

      <!-- إلى تاريخ -->
      <div class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary">إلى تاريخ</label>
        <input
          type="date"
          :value="toDate"
          @input="$emit('update:toDate', $event.target.value)"
          class="block w-full px-3 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold font-mono cursor-pointer"
        />
      </div>

      <!-- السنة المالية (اختياري) -->
      <div v-if="fiscalYears.length > 0" class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary">السنة المالية</label>
        <div class="relative">
          <select
            :value="fiscalYearFilter"
            @change="$emit('update:fiscalYearFilter', $event.target.value)"
            class="block w-full pr-4 pl-10 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">كل السنوات المالية</option>
            <option
              v-for="fy in fiscalYears"
              :key="fy.id"
              :value="fy.id"
              class="bg-surface-section text-text-primary"
            >
              {{ fy.name }} ({{ fy.status === 'open' ? 'مفتوحة' : 'مغلقة' }})
            </option>
          </select>
          <div
            class="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-text-muted text-[10px]"
          >
            ▼
          </div>
        </div>
      </div>

      <!-- مركز التكلفة (للمدير فقط عند وجود مراكز نشطة) -->
      <div v-if="showCostCenterFilter" class="w-full">
        <label class="block font-semibold text-xs mb-2 text-text-secondary">مركز التكلفة</label>
        <div class="relative">
          <select
            :value="costCenterFilter"
            @change="$emit('update:costCenterFilter', $event.target.value)"
            class="block w-full pr-4 pl-10 py-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">كل مراكز التكلفة</option>
            <option
              v-for="cc in costCenterStore.leafCostCenters"
              :key="cc.id"
              :value="cc.id"
              class="bg-surface-section text-text-primary"
            >
              {{ cc.code }} - {{ cc.name }}
            </option>
          </select>
          <div
            class="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-text-muted text-[10px]"
          >
            ▼
          </div>
        </div>
      </div>
    </div>
  </AppCard>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { useCostCenterStore } from '@/stores/costCenterStore'
import AppCard from '@/components/ui/AppCard.vue'

const props = defineProps({
  searchQuery: { type: String, default: '' },
  typeFilter: { type: String, default: '' },
  fromDate: { type: String, default: '' },
  toDate: { type: String, default: '' },
  fiscalYearFilter: { type: [String, Number], default: '' },
  costCenterFilter: { type: [String, Number], default: '' },
  fiscalYears: { type: Array, default: () => [] },
})

defineEmits([
  'update:searchQuery',
  'update:typeFilter',
  'update:fromDate',
  'update:toDate',
  'update:fiscalYearFilter',
  'update:costCenterFilter',
])

const authStore = useAuthStore()
const costCenterStore = useCostCenterStore()

const showCostCenterFilter = computed(
  () => !authStore.isBranchLocked && costCenterStore.hasActiveLeafCenters,
)

const gridColsClass = computed(() => {
  const count = 4 + (props.fiscalYears.length > 0 ? 1 : 0) + (showCostCenterFilter.value ? 1 : 0)
  if (count >= 6) return 'md:grid-cols-3 lg:grid-cols-6'
  if (count === 5) return 'md:grid-cols-3 lg:grid-cols-5'
  return 'md:grid-cols-2 lg:grid-cols-4'
})

onMounted(() => {
  if (!authStore.isBranchLocked) {
    costCenterStore.fetchLeafCostCenters().catch(() => [])
  }
})
</script>
