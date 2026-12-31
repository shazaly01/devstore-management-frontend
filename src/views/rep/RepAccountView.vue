<!-- src/views/rep/RepAccountView.vue -->
<!-- حساب المندوب: رصيده المستحق، عمولاته وتحصيلاته في الفترة، والخط الزمني للحركات -->
<template>
  <div class="space-y-3">
    <!-- بطاقة المستخدم -->
    <section
      class="rounded-xl border border-surface-border bg-surface-section p-4 flex items-center gap-3"
    >
      <div class="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
        <UserCircleIcon class="h-7 w-7" />
      </div>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-black truncate">{{ authStore.user?.full_name }}</p>
        <p class="text-[11px] text-text-muted truncate">{{ authStore.user?.username }}</p>
      </div>
      <button
        type="button"
        class="flex items-center gap-1 px-3 py-2 rounded-xl border border-danger/40 text-danger text-xs font-bold"
        @click="confirmLogout"
      >
        <ArrowRightOnRectangleIcon class="h-4 w-4" />
        خروج
      </button>
    </section>

    <button
      type="button"
      class="w-full rounded-xl border border-surface-border bg-surface-section px-4 py-3 flex items-center gap-2 text-sm font-bold text-text-primary"
      @click="showPasswordDialog = true"
    >
      <KeyIcon class="h-5 w-5 text-text-muted" />
      تغيير كلمة المرور
    </button>

    <!-- تثبيت التطبيق على الشاشة الرئيسية (يختفي بعد التثبيت) -->
    <RepInstallCard />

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

    <div v-if="repStore.myStatementLoading && !statement" class="space-y-2">
      <SkeletonCard class="h-28" />
      <SkeletonCard v-for="n in 3" :key="n" class="h-14" />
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
      <!-- الرصيد المستحق -->
      <section class="rounded-xl border border-primary/25 bg-primary/10 p-4">
        <p class="text-xs font-bold text-text-secondary">رصيدي المستحق (عمولات بعد خصم ما صُرف)</p>
        <p class="text-2xl font-black text-primary mt-1">
          {{ formatCurrency(statement.summary.current_balance) }}
        </p>
      </section>

      <!-- أرقام الفترة -->
      <section class="grid grid-cols-2 gap-3">
        <div class="rounded-xl border border-surface-border bg-surface-section p-3">
          <p class="text-[11px] font-bold text-text-muted">صافي المبيعات</p>
          <p class="text-base font-black mt-1">{{ formatCurrency(statement.summary.net_sales) }}</p>
        </div>
        <div class="rounded-xl border border-surface-border bg-surface-section p-3">
          <p class="text-[11px] font-bold text-text-muted">التحصيلات</p>
          <p class="text-base font-black text-success mt-1">
            {{ formatCurrency(statement.summary.total_collected_amount) }}
          </p>
        </div>
        <div class="rounded-xl border border-surface-border bg-surface-section p-3">
          <p class="text-[11px] font-bold text-text-muted">العمولة المكتسبة</p>
          <p class="text-base font-black text-primary mt-1">
            {{ formatCurrency(statement.summary.earned_commission) }}
          </p>
          <p class="text-[10px] text-text-muted">
            بيع {{ formatCurrency(statement.summary.earned_sales_commission) }} · تحصيل
            {{ formatCurrency(statement.summary.earned_collection_commission) }}
          </p>
        </div>
        <div class="rounded-xl border border-surface-border bg-surface-section p-3">
          <p class="text-[11px] font-bold text-text-muted">المصروف لي</p>
          <p class="text-base font-black mt-1">
            {{ formatCurrency(statement.summary.net_paid_out) }}
          </p>
        </div>
      </section>

      <!-- الخط الزمني -->
      <section>
        <h2 class="text-xs font-black text-text-muted mb-2 px-1">الحركات</h2>
        <p v-if="statement.timeline.length === 0" class="text-center text-sm text-text-muted py-6">
          لا توجد حركات في هذه الفترة
        </p>
        <ul v-else class="space-y-2">
          <li
            v-for="(row, index) in statement.timeline"
            :key="`${row.kind}-${row.sort_id}-${index}`"
            class="rounded-xl border border-surface-border bg-surface-section p-3 flex items-center gap-3"
          >
            <div class="flex-1 min-w-0">
              <p class="text-xs font-black truncate">{{ row.label }} · {{ row.reference }}</p>
              <p class="text-[11px] text-text-muted truncate">{{ row.date }} · {{ row.party }}</p>
            </div>
            <p
              class="text-sm font-black shrink-0"
              :class="row.delta < 0 ? 'text-danger' : 'text-success'"
            >
              {{ row.delta < 0 ? '-' : '+' }}{{ formatCurrency(Math.abs(row.delta)) }}
            </p>
          </li>
        </ul>
      </section>
    </template>

    <AppConfirmDialog
      v-model="showLogoutDialog"
      title="تسجيل الخروج"
      message="هل تريد تسجيل الخروج من تطبيق المندوب؟"
      @confirmed="authStore.logout()"
    />

    <ChangePasswordDialog v-model="showPasswordDialog" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/authStore'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import RepInstallCard from '@/components/rep/RepInstallCard.vue'
import ChangePasswordDialog from '@/components/account/ChangePasswordDialog.vue'
import { UserCircleIcon, ArrowRightOnRectangleIcon, KeyIcon } from '@heroicons/vue/24/outline'

const authStore = useAuthStore()
const repStore = useRepPortalStore()
const { myStatement: statement } = storeToRefs(repStore)

const periods = [
  { key: 'month', label: 'هذا الشهر' },
  { key: '3months', label: 'آخر 3 أشهر' },
  { key: 'year', label: 'هذه السنة' },
  { key: 'all', label: 'الكل' },
]
const activePeriod = ref('month')
const showLogoutDialog = ref(false)
const showPasswordDialog = ref(false)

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

const load = () => repStore.fetchMyStatement(periodRange(activePeriod.value))

const selectPeriod = (key) => {
  activePeriod.value = key
  load()
}

const confirmLogout = () => {
  showLogoutDialog.value = true
}

onMounted(load)
</script>
