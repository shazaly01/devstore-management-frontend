<!-- src/views/rep/RepCustomersView.vue -->
<!-- قائمة عملاء المندوب: بحث فوري + فلاتر سريعة + تمرير متواصل -->
<template>
  <div class="space-y-3">
    <!-- البحث -->
    <div class="sticky top-14 z-20 -mx-3 px-3 pt-1 pb-2 bg-surface-ground space-y-2">
      <div class="relative">
        <MagnifyingGlassIcon
          class="h-5 w-5 text-text-muted absolute right-3 top-1/2 -translate-y-1/2"
        />
        <input
          v-model="search"
          type="search"
          inputmode="search"
          placeholder="ابحث بالاسم أو رقم الهاتف"
          class="w-full rounded-xl border border-surface-border bg-surface-card text-text-primary placeholder:text-text-muted pr-10 pl-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>

      <!-- الفلاتر السريعة -->
      <div class="flex gap-2 overflow-x-auto no-scrollbar">
        <button
          v-for="chip in chips"
          :key="chip.key"
          type="button"
          class="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors"
          :class="
            activeFilter === chip.key
              ? 'bg-primary text-white border-primary'
              : 'bg-surface-section text-text-secondary border-surface-border'
          "
          @click="setFilter(chip.key)"
        >
          {{ chip.label }}
        </button>
      </div>
    </div>

    <!-- تحميل أولي -->
    <div v-if="repStore.customersLoading && customers.length === 0" class="space-y-2">
      <SkeletonCard v-for="n in 5" :key="n" class="h-16" />
    </div>

    <!-- خطأ -->
    <div
      v-else-if="repStore.error && customers.length === 0"
      class="rounded-xl border border-surface-border bg-surface-section p-5 text-center space-y-3"
    >
      <p class="text-sm font-bold text-danger">{{ repStore.error }}</p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl bg-primary text-white font-bold"
        @click="reload"
      >
        إعادة المحاولة
      </button>
    </div>

    <!-- لا توجد نتائج -->
    <div
      v-else-if="customers.length === 0"
      class="rounded-xl border border-surface-border bg-surface-section p-6 text-center"
    >
      <UsersIcon class="h-10 w-10 mx-auto text-text-muted" />
      <p class="text-sm font-bold mt-2">لا يوجد عملاء مطابقون</p>
    </div>

    <!-- القائمة -->
    <ul v-else class="space-y-2">
      <li v-for="customer in customers" :key="customer.id">
        <RouterLink
          :to="{ name: 'RepCustomerDetails', params: { id: customer.id } }"
          class="flex items-center gap-3 rounded-xl border border-surface-border bg-surface-section p-3"
        >
          <div
            class="h-10 w-10 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black"
          >
            {{ customer.name.charAt(0) }}
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-black truncate">{{ customer.name }}</p>
            <p class="text-[11px] text-text-muted truncate">
              <span v-if="customer.last_sale_at">آخر فاتورة {{ customer.last_sale_at }}</span>
              <span v-else>لا توجد فواتير</span>
            </p>
          </div>
          <div class="text-left shrink-0">
            <p
              class="text-sm font-black"
              :class="customer.current_balance > 0 ? 'text-text-primary' : 'text-success'"
            >
              {{ formatCurrency(customer.current_balance) }}
            </p>
            <AppBadge v-if="customer.overdue_amount > 0" variant="danger" size="xs" pill>
              متأخر {{ formatCurrency(customer.overdue_amount) }}
            </AppBadge>
          </div>
        </RouterLink>
      </li>
    </ul>

    <!-- تحميل المزيد -->
    <div ref="loadMoreTrigger" class="h-8 flex items-center justify-center">
      <ArrowPathIcon
        v-if="repStore.customersLoading && customers.length > 0"
        class="h-5 w-5 text-text-muted animate-spin"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import AppBadge from '@/components/ui/AppBadge.vue'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import { MagnifyingGlassIcon, UsersIcon, ArrowPathIcon } from '@heroicons/vue/24/outline'

const route = useRoute()
const router = useRouter()
const repStore = useRepPortalStore()
const { customers, customersFilters, summary } = storeToRefs(repStore)

const search = ref(customersFilters.value.search)
const loadMoreTrigger = ref(null)
let searchTimer = null
let observer = null

// فلتر المتأخرات يظهر فقط عند تفعيل نظام الأقساط
const chips = computed(() => {
  const list = [
    { key: 'all', label: 'الكل' },
    { key: 'debtors', label: 'عليهم رصيد' },
  ]
  if (summary.value?.installments_enabled !== false) {
    list.push({ key: 'overdue', label: 'متأخرون في السداد' })
  }
  return list
})

const activeFilter = computed(() => {
  if (customersFilters.value.only_overdue) return 'overdue'
  if (customersFilters.value.only_debtors) return 'debtors'
  return 'all'
})

const applyFilter = (key) => {
  customersFilters.value.only_debtors = key === 'debtors'
  customersFilters.value.only_overdue = key === 'overdue'
}

const setFilter = (key) => {
  applyFilter(key)
  router.replace({ query: key === 'all' ? {} : { filter: key } })
  reload()
}

const reload = () => repStore.fetchCustomers()

watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    customersFilters.value.search = value.trim()
    reload()
  }, 350)
})

onMounted(() => {
  // الفلتر يتبع رابط الصفحة دائماً (يحفظه زر الرجوع من بطاقة العميل)
  const queryFilter = route.query.filter
  applyFilter(queryFilter === 'debtors' || queryFilter === 'overdue' ? queryFilter : 'all')
  reload()
  // الملخص يحدد إظهار فلتر المتأخرات (تفعيل الأقساط) عند الدخول المباشر لهذه الشاشة
  if (!summary.value) repStore.fetchSummary()

  observer = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && repStore.hasMoreCustomers && !repStore.customersLoading) {
      repStore.fetchCustomers({ append: true })
    }
  })
  if (loadMoreTrigger.value) observer.observe(loadMoreTrigger.value)
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  observer?.disconnect()
})
</script>
