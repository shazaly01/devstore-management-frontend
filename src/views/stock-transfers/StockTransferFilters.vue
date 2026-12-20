<!--src/views/stock-transfers/StockTransferFilters.vue-->
<template>
  <div
    class="p-4 bg-surface-header rounded-xl border border-surface-border border-t-4 border-t-primary shadow-sm text-right font-sans transition-colors duration-200 mb-6"
    dir="rtl"
  >
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      <!-- 1. البحث السريع -->
      <div class="flex flex-col space-y-1">
        <label class="text-[11px] font-bold text-text-secondary pr-1">البحث السريع</label>
        <div
          class="relative w-full h-10 bg-surface-card border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 shadow-xs"
        >
          <span class="absolute right-3 text-text-muted pointer-events-none z-10">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
          </span>
          <input
            type="text"
            v-model="search"
            placeholder="رقم السند أو الملاحظات..."
            class="block w-full h-full pr-9 pl-3 bg-transparent text-text-primary placeholder:text-text-muted focus:outline-none text-xs font-semibold"
          />
        </div>
      </div>

      <!-- 2. المخزن المُرسل -->
      <div class="flex flex-col space-y-1">
        <label class="text-[11px] font-bold text-text-secondary pr-1">من مخزن</label>
        <div
          class="relative w-full h-10 bg-surface-card border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 shadow-xs"
        >
          <select
            v-model="fromStoreFilter"
            class="block w-full h-full pr-3 pl-7 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">كل المخازن</option>
            <option
              v-for="store in stores"
              :key="store.id"
              :value="store.id"
              class="bg-surface-section text-text-primary"
            >
              {{ store.name }}
            </option>
          </select>
          <span class="absolute left-3 text-text-muted pointer-events-none text-[10px]">▼</span>
        </div>
      </div>

      <!-- 3. المخزن المستلم -->
      <div class="flex flex-col space-y-1">
        <label class="text-[11px] font-bold text-text-secondary pr-1">إلى مخزن</label>
        <div
          class="relative w-full h-10 bg-surface-card border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 shadow-xs"
        >
          <select
            v-model="toStoreFilter"
            class="block w-full h-full pr-3 pl-7 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">كل المخازن</option>
            <option
              v-for="store in stores"
              :key="store.id"
              :value="store.id"
              class="bg-surface-section text-text-primary"
            >
              {{ store.name }}
            </option>
          </select>
          <span class="absolute left-3 text-text-muted pointer-events-none text-[10px]">▼</span>
        </div>
      </div>

      <!-- 4. حالة السند -->
      <div class="flex flex-col space-y-1">
        <label class="text-[11px] font-bold text-text-secondary pr-1">الحالة</label>
        <div
          class="relative w-full h-10 bg-surface-card border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/60 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 shadow-xs"
        >
          <select
            v-model="statusFilter"
            class="block w-full h-full pr-3 pl-7 bg-transparent text-text-primary focus:outline-none text-xs font-bold appearance-none cursor-pointer"
          >
            <option value="" class="bg-surface-section text-text-primary">كل الحالات</option>
            <option value="draft" class="bg-surface-section text-text-primary">مسودة</option>
            <option value="confirmed" class="bg-surface-section text-text-primary">مؤكد</option>
          </select>
          <span class="absolute left-3 text-text-muted pointer-events-none text-[10px]">▼</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
const search = defineModel('searchQuery', { type: String, default: '' })
const fromStoreFilter = defineModel('fromStoreFilter', { type: [String, Number], default: '' })
const toStoreFilter = defineModel('toStoreFilter', { type: [String, Number], default: '' })
const statusFilter = defineModel('statusFilter', { type: String, default: '' })

defineProps({
  stores: { type: Array, required: true },
})
</script>
