<!-- src/views/rep/RepHomeView.vue -->
<!-- الشاشة الرئيسية للمندوب: أرقام الشهر ومديونية عملائه ومتأخراتهم ومسوداته المعلقة -->
<template>
  <div class="space-y-3">
    <!-- حالة التحميل الأولى -->
    <div v-if="!summary && repStore.summaryLoading" class="grid grid-cols-2 gap-3">
      <SkeletonCard v-for="n in 4" :key="n" class="h-24" />
    </div>

    <!-- خطأ اتصال -->
    <div
      v-else-if="!summary && repStore.error"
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

    <template v-else-if="summary">
      <!-- دعوة تثبيت التطبيق (مرة واحدة حتى تُخفى) -->
      <RepInstallCard dismissible />

      <!-- بطاقة الترحيب والمديونية الإجمالية -->
      <section class="rounded-xl border border-surface-border bg-surface-section p-4">
        <div class="flex items-start justify-between gap-2">
          <div>
            <p class="text-xs text-text-muted">مرحباً</p>
            <p class="text-lg font-black">{{ summary.representative.name }}</p>
            <p v-if="summary.representative.territory" class="text-[11px] text-text-muted">
              {{ summary.representative.territory }}
            </p>
          </div>
          <button
            type="button"
            class="p-2 rounded-xl border border-surface-border text-text-secondary hover:text-primary"
            :class="{ 'animate-spin': repStore.summaryLoading }"
            aria-label="تحديث"
            @click="load"
          >
            <ArrowPathIcon class="h-5 w-5" />
          </button>
        </div>

        <RouterLink
          :to="{ name: 'RepCustomers', query: { filter: 'debtors' } }"
          class="mt-4 block rounded-xl bg-primary/10 border border-primary/25 p-3"
        >
          <p class="text-xs font-bold text-text-secondary">إجمالي مديونية عملائي</p>
          <p class="text-2xl font-black text-primary mt-0.5">
            {{ formatCurrency(summary.customers.receivables_amount) }}
          </p>
          <p class="text-[11px] text-text-muted mt-1">
            {{ summary.customers.debtors_count }} عميل مدين من أصل {{ summary.customers.count }}
          </p>
        </RouterLink>
      </section>

      <!-- تنبيه المتأخرات (عند تفعيل نظام الأقساط) -->
      <RouterLink
        v-if="summary.installments_enabled && summary.installments.overdue_count > 0"
        :to="{ name: 'RepCustomers', query: { filter: 'overdue' } }"
        class="flex items-center gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3"
      >
        <ExclamationTriangleIcon class="h-7 w-7 text-danger shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="text-sm font-black text-danger">
            {{ summary.installments.overdue_count }} قسط متأخر بقيمة
            {{ formatCurrency(summary.installments.overdue_amount) }}
          </p>
          <p class="text-[11px] text-text-secondary">اضغط لعرض العملاء المتأخرين في السداد</p>
        </div>
        <ChevronLeftIcon class="h-5 w-5 text-text-muted" />
      </RouterLink>

      <div
        v-if="summary.installments_enabled && summary.installments.due_today_count > 0"
        class="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3"
      >
        <CalendarDaysIcon class="h-6 w-6 text-warning shrink-0" />
        <p class="text-sm font-bold">
          {{ summary.installments.due_today_count }} قسط مستحق اليوم بقيمة
          {{ formatCurrency(summary.installments.due_today_amount) }}
        </p>
      </div>

      <!-- أرقام الشهر الحالي -->
      <section>
        <h2 class="text-xs font-black text-text-muted mb-2 px-1">هذا الشهر</h2>
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-xl border border-surface-border bg-surface-section p-3">
            <p class="text-[11px] font-bold text-text-muted">صافي مبيعاتي</p>
            <p class="text-base font-black mt-1">{{ formatCurrency(summary.month.net_sales) }}</p>
            <p class="text-[10px] text-text-muted">{{ summary.month.sales_invoices }} فاتورة</p>
          </div>
          <div class="rounded-xl border border-surface-border bg-surface-section p-3">
            <p class="text-[11px] font-bold text-text-muted">تحصيلاتي</p>
            <p class="text-base font-black text-success mt-1">
              {{ formatCurrency(summary.month.collected_amount) }}
            </p>
          </div>
          <div class="rounded-xl border border-surface-border bg-surface-section p-3">
            <p class="text-[11px] font-bold text-text-muted">عمولتي المكتسبة</p>
            <p class="text-base font-black text-primary mt-1">
              {{ formatCurrency(summary.month.earned_commission) }}
            </p>
          </div>
          <div class="rounded-xl border border-surface-border bg-surface-section p-3">
            <p class="text-[11px] font-bold text-text-muted">بانتظار الاعتماد</p>
            <p class="text-base font-black mt-1">{{ pendingTotal }}</p>
            <p class="text-[10px] text-text-muted">
              <RouterLink :to="{ name: 'RepSales' }" class="underline underline-offset-2">
                {{ summary.pending_drafts.sales }} فاتورة
              </RouterLink>
              ·
              <RouterLink :to="{ name: 'RepReceipts' }" class="underline underline-offset-2">
                {{ summary.pending_drafts.receipts }} تحصيل
              </RouterLink>
            </p>
          </div>
        </div>
      </section>

      <!-- اختصارات -->
      <section class="grid grid-cols-2 gap-3">
        <RouterLink
          :to="{ name: 'RepCustomers' }"
          class="flex items-center gap-2 rounded-xl border border-surface-border bg-surface-section p-3 font-bold text-sm"
        >
          <UsersIcon class="h-5 w-5 text-primary" />
          كل عملائي
        </RouterLink>
        <RouterLink
          :to="{ name: 'RepAccount' }"
          class="flex items-center gap-2 rounded-xl border border-surface-border bg-surface-section p-3 font-bold text-sm"
        >
          <BanknotesIcon class="h-5 w-5 text-primary" />
          كشف حسابي
        </RouterLink>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useRepPortalStore } from '@/stores/repPortalStore'
import { formatCurrency } from '@/utils/formatters'
import SkeletonCard from '@/components/ui/SkeletonCard.vue'
import RepInstallCard from '@/components/rep/RepInstallCard.vue'
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  ChevronLeftIcon,
  CalendarDaysIcon,
  UsersIcon,
  BanknotesIcon,
} from '@heroicons/vue/24/outline'

const repStore = useRepPortalStore()
const { summary } = storeToRefs(repStore)

const pendingTotal = computed(
  () => (summary.value?.pending_drafts.sales ?? 0) + (summary.value?.pending_drafts.receipts ?? 0),
)

const load = () => repStore.fetchSummary()

onMounted(load)
</script>
