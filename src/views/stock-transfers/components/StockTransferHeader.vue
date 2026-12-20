<!--src/views/stock-transfers/components/StockTransferHeader.vue-->
<template>
  <div
    class="p-3 bg-surface-header/60 rounded-xl border border-surface-border border-t-4 border-t-primary shadow-xs text-right font-sans transition-all duration-200"
    dir="rtl"
  >
    <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start">
      <!-- 1. المخزن المُرسل -->
      <div class="md:col-span-4 space-y-1">
        <label class="block text-[11px] font-black text-text-secondary pr-1">
          من مخزن (المُرسل) <span class="text-danger">*</span>
        </label>
        <div
          class="relative w-full h-9 bg-surface-card border border-surface-border rounded-lg flex items-center shadow-2xs transition-all duration-200 hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        >
          <span
            class="absolute right-2.5 inset-y-0 flex items-center text-danger pointer-events-none z-10"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </span>
          <select
            v-model="formData.from_store_id"
            :disabled="isReadOnly || authStore.isStoreLocked"
            class="block w-full h-full pr-8 pl-7 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <option value="" class="bg-surface-section text-text-muted">
              اختر المخزن المُرسل...
            </option>
            <option
              v-for="store in fromStores"
              :key="store.id"
              :value="Number(store.id)"
              class="bg-surface-section text-text-primary"
            >
              {{ store.name }}
            </option>
          </select>
          <span
            class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none text-[9px]"
          >
            ▼
          </span>
        </div>
        <p v-if="fromCostCenterName" class="text-[10px] font-bold text-info pr-1">
          مركز التكلفة (تلقائي): {{ fromCostCenterName }}
        </p>
        <p
          v-if="getFieldError('from_store_id')"
          class="text-danger text-[10px] font-bold pr-1"
        >
          {{ getFieldError('from_store_id') }}
        </p>
      </div>

      <!-- زر التبديل السريع بين المخزنين -->
      <div class="md:col-span-1 flex md:justify-center md:pt-5">
        <button
          type="button"
          :disabled="!canSwapStores"
          @click="$emit('swap')"
          title="تبديل المخزن المُرسل والمستلم"
          class="w-full md:w-9 h-9 rounded-lg border border-surface-border bg-surface-card text-primary hover:bg-primary/10 hover:border-primary/60 flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
            />
          </svg>
        </button>
      </div>

      <!-- 2. المخزن المستلم -->
      <div class="md:col-span-4 space-y-1">
        <label class="block text-[11px] font-black text-text-secondary pr-1">
          إلى مخزن (المستلم) <span class="text-danger">*</span>
        </label>
        <div
          class="relative w-full h-9 bg-surface-card border border-surface-border rounded-lg flex items-center shadow-2xs transition-all duration-200 hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
        >
          <span
            class="absolute right-2.5 inset-y-0 flex items-center text-success pointer-events-none z-10"
          >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
              />
            </svg>
          </span>
          <select
            v-model="formData.to_store_id"
            :disabled="isReadOnly"
            class="block w-full h-full pr-8 pl-7 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <option value="" class="bg-surface-section text-text-muted">
              اختر المخزن المستلم...
            </option>
            <option
              v-for="store in availableToStores"
              :key="store.id"
              :value="Number(store.id)"
              class="bg-surface-section text-text-primary"
            >
              {{ store.name }}
            </option>
          </select>
          <span
            class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none text-[9px]"
          >
            ▼
          </span>
        </div>
        <p v-if="toCostCenterName" class="text-[10px] font-bold text-info pr-1">
          مركز التكلفة (تلقائي): {{ toCostCenterName }}
        </p>
        <p v-if="getFieldError('to_store_id')" class="text-danger text-[10px] font-bold pr-1">
          {{ getFieldError('to_store_id') }}
        </p>
      </div>

      <!-- 3. تاريخ سند التحويل (مثبت ومقفل لمنع التغيير) -->
      <div
        class="md:col-span-3 space-y-1"
        title="تاريخ التحويل مثبت تلقائياً ولا يمكن تعديله"
      >
        <label class="block text-[11px] font-black text-text-secondary pr-1">
          تاريخ التحويل
        </label>
        <div
          class="relative w-full h-9 bg-surface-ground/80 border border-surface-border rounded-lg flex items-center shadow-2xs select-none"
        >
          <input
            type="date"
            :value="formData.transfer_date"
            disabled
            readonly
            tabindex="-1"
            class="block w-full h-full pr-3 pl-24 bg-transparent text-text-secondary focus:outline-none text-xs font-mono font-bold text-right cursor-not-allowed opacity-85"
          />

          <span
            class="absolute left-2.5 inset-y-0 flex items-center text-text-muted pointer-events-none gap-1 text-xs z-10"
          >
            <span class="font-bold text-[10px]">تاريخ ثابت</span>
            <svg
              class="w-3.5 h-3.5 text-warning"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </span>
        </div>
        <p
          v-if="getFieldError('transfer_date')"
          class="text-danger text-[10px] font-bold pr-1"
        >
          {{ getFieldError('transfer_date') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAuthStore } from '@/stores/authStore'

const formData = defineModel({ type: Object, required: true })

const props = defineProps({
  fromStores: { type: Array, default: () => [] },
  toStores: { type: Array, default: () => [] },
  fromCostCenterName: { type: String, default: null },
  toCostCenterName: { type: String, default: null },
  canSwapStores: { type: Boolean, default: false },
  isReadOnly: { type: Boolean, default: false },
  validationErrors: { type: Object, default: () => null },
})

defineEmits(['swap'])

const authStore = useAuthStore()

// استبعاد المخزن المُرسل من قائمة الوجهات لمنع الخطأ البشري
const availableToStores = computed(() =>
  props.toStores.filter((s) => Number(s.id) !== Number(formData.value.from_store_id)),
)

const getFieldError = (path) => {
  if (!props.validationErrors) return null
  return props.validationErrors[path]?.[0] || null
}
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}

input[type='date']::-webkit-calendar-picker-indicator {
  cursor: pointer;
  opacity: 0.65;
}
</style>
