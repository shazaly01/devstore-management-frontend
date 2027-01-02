<!--src/views/fiscal-years/FiscalYearReportModal.vue-->
<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition ease-out duration-200"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="modelValue"
        class="fiscal-year-report-host fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
        @click.self="handleClose"
      >
        <div
          class="fiscal-year-report-sheet bg-surface-section border border-surface-border rounded-xl shadow-2xl p-6 w-full max-w-3xl max-h-[92vh] overflow-y-auto text-right font-sans"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fiscal-year-report-title"
          dir="rtl"
        >
          <!-- الترويسة -->
          <div class="flex justify-between items-start border-b border-surface-border pb-3 mb-5 gap-3">
            <div class="flex items-start gap-3">
              <div class="p-2 rounded-lg bg-primary/10 border border-primary/30 text-primary shrink-0">
                <DocumentChartBarIcon class="w-5 h-5" />
              </div>
              <div>
                <p v-if="companyName" class="hidden print:block text-base font-black text-text-primary mb-1">
                  {{ companyName }}
                </p>
                <h3
                  id="fiscal-year-report-title"
                  class="text-lg font-bold text-text-primary leading-tight"
                >
                  ملخص {{ fiscalYear?.name || 'السنة المالية' }}
                </h3>
                <p class="text-xs text-text-muted mt-1">
                  من <span class="font-mono">{{ fiscalYear?.start_date }}</span> إلى
                  <span class="font-mono">{{ fiscalYear?.end_date }}</span>
                  <template v-if="fiscalYear?.closed_at">
                    · أُقفلت في <span class="font-mono">{{ fiscalYear.closed_at.slice(0, 10) }}</span>
                    <template v-if="fiscalYear.closed_by_name"> بواسطة {{ fiscalYear.closed_by_name }}</template>
                  </template>
                </p>
              </div>
            </div>
            <button
              type="button"
              @click="handleClose"
              class="print:hidden text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-ground transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <XMarkIcon class="w-5 h-5" />
            </button>
          </div>

          <!-- حالة التحميل -->
          <div v-if="loading" class="py-16 flex flex-col items-center justify-center gap-3">
            <ArrowPathIcon class="w-7 h-7 text-primary animate-spin" />
            <p class="text-sm font-semibold text-text-secondary">جاري تجهيز ملخص السنة...</p>
          </div>

          <!-- حالة الخطأ -->
          <div
            v-else-if="error"
            class="p-4 rounded-xl bg-danger/10 border border-danger/30 text-danger flex flex-col gap-3"
          >
            <div class="flex items-start gap-2.5">
              <XCircleIcon class="w-5 h-5 shrink-0 mt-0.5" />
              <p class="text-sm font-semibold leading-relaxed">{{ error }}</p>
            </div>
            <div class="flex justify-end">
              <AppButton type="button" variant="outline" size="sm" @click="loadReport">
                <ArrowPathIcon class="w-4 h-4 ml-1.5" />
                إعادة المحاولة
              </AppButton>
            </div>
          </div>

          <div v-else-if="income" class="space-y-5">
            <!-- النتيجة النهائية -->
            <section class="report-block p-5 rounded-xl border text-center" :class="outcome.boxClass">
              <div class="flex items-center justify-center gap-2" :class="outcome.textClass">
                <component :is="outcome.icon" class="w-6 h-6" />
                <span class="text-sm font-bold">{{ outcome.label }}</span>
              </div>
              <p class="text-3xl sm:text-4xl font-black font-mono mt-2" :class="outcome.textClass">
                {{ formatCurrency(Math.abs(netProfit)) }}
              </p>
              <p v-if="profitPerHundred" class="text-xs font-semibold text-text-secondary mt-2">
                أي أن من كل 100 {{ DEFAULT_CURRENCY }} إيرادات، صافي ربحك
                <span class="font-mono font-bold text-text-primary">{{ profitPerHundred }}</span>
                {{ DEFAULT_CURRENCY }}
              </p>
            </section>

            <!-- من أين جاءت النتيجة -->
            <section class="report-block">
              <h4 class="text-sm font-bold text-text-primary mb-3">من أين جاءت هذه النتيجة؟</h4>
              <div class="p-4 rounded-xl border border-surface-border bg-surface-card space-y-3.5">
                <div v-for="row in breakdown" :key="row.key">
                  <div class="flex items-center justify-between gap-3 mb-1.5">
                    <span class="text-xs font-semibold text-text-secondary">{{ row.label }}</span>
                    <span class="text-sm font-bold font-mono" :class="row.textClass">
                      {{ formatCurrency(row.value) }}
                    </span>
                  </div>
                  <div class="h-2 rounded-full bg-surface-border/50 overflow-hidden">
                    <div
                      class="h-full rounded-full"
                      :class="row.barClass"
                      :style="{ width: `${barWidth(row.value)}%` }"
                    ></div>
                  </div>
                </div>
              </div>
            </section>

            <!-- أكبر المصروفات -->
            <section v-if="topExpenses.length > 0" class="report-block">
              <h4 class="text-sm font-bold text-text-primary mb-3">أكبر المصروفات</h4>
              <ul class="rounded-xl border border-surface-border bg-surface-card divide-y divide-surface-border">
                <li
                  v-for="item in topExpenses"
                  :key="item.code"
                  class="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                >
                  <span class="font-semibold text-text-secondary">{{ item.name }}</span>
                  <span class="font-mono font-bold text-text-primary">{{ formatCurrency(item.balance) }}</span>
                </li>
              </ul>
            </section>

            <!-- الوضع المالي في آخر يوم -->
            <section v-if="position" class="report-block">
              <h4 class="text-sm font-bold text-text-primary mb-3">
                وضع الشركة في آخر يوم
                <span class="font-mono text-xs text-text-muted">({{ position.asOf }})</span>
              </h4>
              <div class="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3">
                <div
                  v-for="group in position.groups"
                  :key="group.key"
                  class="p-4 rounded-xl border border-surface-border bg-surface-card"
                >
                  <div class="flex items-center gap-2 pb-2.5 mb-1 border-b border-surface-border">
                    <component :is="group.icon" class="w-4 h-4 text-primary shrink-0" />
                    <span class="text-xs font-bold text-text-primary">{{ group.title }}</span>
                  </div>
                  <div
                    v-for="row in group.rows"
                    :key="row.label"
                    class="flex items-center justify-between gap-3 py-1.5 text-xs"
                  >
                    <span class="font-semibold text-text-secondary">{{ row.label }}</span>
                    <span class="font-mono font-bold text-text-primary">{{ formatCurrency(row.value) }}</span>
                  </div>
                  <div class="flex items-center justify-between gap-3 pt-2.5 mt-1 border-t border-surface-border">
                    <span class="text-xs font-bold text-text-primary">الإجمالي</span>
                    <span class="text-sm font-black font-mono text-primary">{{ formatCurrency(group.total) }}</span>
                  </div>
                </div>
              </div>
            </section>
            <p
              v-else-if="balanceFailed"
              class="p-3 rounded-xl bg-warning/10 border border-warning/30 text-xs font-semibold text-warning"
            >
              تعذر تحميل وضع الشركة في آخر يوم؛ أرقام الأرباح أعلاه سليمة.
            </p>

            <!-- ماذا حدث بعد الإقفال -->
            <section class="report-block p-4 rounded-xl bg-info/10 border border-info/30">
              <h4 class="text-sm font-bold text-info mb-2.5">ماذا حدث بعد الإقفال؟</h4>
              <ul class="space-y-2 text-xs font-semibold text-text-secondary leading-relaxed">
                <li v-for="note in closingNotes" :key="note" class="flex items-start gap-2">
                  <CheckCircleIcon class="w-4 h-4 text-info shrink-0 mt-0.5" />
                  <span>{{ note }}</span>
                </li>
              </ul>
            </section>

            <!-- المسودات المتبقية -->
            <section
              v-if="pendingDraftsTotal > 0"
              class="report-block p-3.5 rounded-xl bg-warning/10 border border-warning/30 flex items-start gap-2.5"
            >
              <ExclamationTriangleIcon class="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <p class="text-xs font-semibold text-text-secondary leading-relaxed">
                عدد المسودات الباقية بتاريخ هذه السنة:
                <span class="font-mono font-bold text-warning">{{ pendingDraftsTotal }}</span>.
                أرقامها غير محسوبة في هذا الملخص.
              </p>
            </section>
          </div>

          <!-- أزرار الإجراءات -->
          <div
            class="print:hidden mt-6 pt-4 border-t border-surface-border flex flex-wrap items-center justify-between gap-3"
          >
            <div v-if="income && detailLinks.length > 0">
              <div class="flex flex-wrap gap-2">
                <AppButton
                  v-for="link in detailLinks"
                  :key="link.routeName"
                  type="button"
                  variant="secondary"
                  size="sm"
                  @click="router.push({ name: link.routeName, query: { fiscal_year_id: fiscalYear.id } })"
                >
                  {{ link.label }}
                </AppButton>
              </div>
            </div>
            <div class="flex gap-2.5 mr-auto">
              <AppButton type="button" variant="outline" size="sm" @click="handleClose">إغلاق</AppButton>
              <AppButton type="button" size="sm" :disabled="loading || !income" @click="printReport">
                <PrinterIcon class="w-4 h-4 ml-1.5" />
                طباعة
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowPathIcon,
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  BanknotesIcon,
  CheckCircleIcon,
  DocumentChartBarIcon,
  ExclamationTriangleIcon,
  MinusCircleIcon,
  PrinterIcon,
  ScaleIcon,
  XCircleIcon,
  XMarkIcon,
} from '@heroicons/vue/24/outline'
import AppButton from '@/components/ui/AppButton.vue'
import fiscalYearService from '@/services/fiscalYearService'
import reportsService from '@/services/reportsService'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { DEFAULT_CURRENCY, formatCurrency } from '@/utils/formatters'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  fiscalYear: { type: Object, default: null },
})

const emit = defineEmits(['update:modelValue'])

const PRINT_CLASS = 'panda-printing-fiscal-year'
const TOP_EXPENSES_LIMIT = 5

const router = useRouter()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const companyName = import.meta.env.VITE_COMPANY_NAME || ''

const loading = ref(false)
const error = ref(null)
const income = ref(null)
const balance = ref(null)
const balanceFailed = ref(false)
const pendingDraftsTotal = ref(0)

// رقم الطلب الجاري حتى لا تكتب استجابة سنة سابقة فوق السنة المعروضة
let requestId = 0

const loadReport = async () => {
  const id = props.fiscalYear?.id
  if (!id) return

  const currentRequest = ++requestId
  loading.value = true
  error.value = null
  income.value = null
  balance.value = null
  balanceFailed.value = false
  pendingDraftsTotal.value = 0

  // الميزانية والمسودات بيانات مكملة تُطلب حسب الصلاحية ولا يمنع تعذرها عرض النتيجة
  const [incomeResult, balanceResult, previewResult] = await Promise.allSettled([
    reportsService.getIncomeStatement({ fiscal_year_id: id }),
    authStore.can('report.balance_sheet')
      ? reportsService.getBalanceSheet({ fiscal_year_id: id })
      : Promise.resolve(null),
    authStore.can('fiscal_year.update')
      ? fiscalYearService.closingPreview(id)
      : Promise.resolve(null),
  ])

  if (currentRequest !== requestId) return

  if (incomeResult.status === 'fulfilled' && incomeResult.value.data?.grandSummary) {
    income.value = incomeResult.value.data
  } else {
    error.value =
      incomeResult.reason?.response?.data?.message || 'تعذر تحميل ملخص السنة المالية.'
  }

  balanceFailed.value = balanceResult.status === 'rejected'
  balance.value = balanceResult.value?.data || null
  pendingDraftsTotal.value = Number(previewResult.value?.data?.data?.pending_drafts?.total ?? 0)
  loading.value = false
}

watch(
  () => [props.modelValue, props.fiscalYear?.id],
  ([isOpen]) => {
    if (isOpen) loadReport()
    else requestId++
  },
  { immediate: true },
)

// --- النتيجة ومكوناتها ---
const summary = computed(() => income.value?.grandSummary || {})
const netProfit = computed(() => Number(summary.value.net_profit ?? 0))

const outcome = computed(() => {
  if (netProfit.value > 0) {
    return {
      label: 'صافي ربح السنة',
      icon: ArrowTrendingUpIcon,
      boxClass: 'bg-success/10 border-success/30',
      textClass: 'text-success',
      barClass: 'bg-success',
    }
  }
  if (netProfit.value < 0) {
    return {
      label: 'صافي خسارة السنة',
      icon: ArrowTrendingDownIcon,
      boxClass: 'bg-danger/10 border-danger/30',
      textClass: 'text-danger',
      barClass: 'bg-danger',
    }
  }
  return {
    label: 'تعادل: لا ربح ولا خسارة',
    icon: MinusCircleIcon,
    boxClass: 'bg-surface-ground border-surface-border',
    textClass: 'text-text-secondary',
    barClass: 'bg-secondary',
  }
})

const profitPerHundred = computed(() => {
  const revenues = Number(summary.value.total_revenues ?? 0)
  if (revenues <= 0 || netProfit.value <= 0) return null
  return ((netProfit.value / revenues) * 100).toFixed(1).replace(/\.0$/, '')
})

const breakdown = computed(() => {
  const rows = [
    {
      key: 'sales',
      label: 'المبيعات والإيرادات',
      value: Number(summary.value.operating_revenues ?? 0),
      textClass: 'text-text-primary',
      barClass: 'bg-info',
    },
    {
      key: 'cogs',
      label: 'ناقص: تكلفة البضاعة المباعة',
      value: Number(summary.value.cost_of_goods_sold ?? 0),
      textClass: 'text-text-primary',
      barClass: 'bg-warning',
    },
    {
      key: 'expenses',
      label: 'ناقص: المصروفات',
      value: Number(summary.value.operating_expenses ?? 0),
      textClass: 'text-text-primary',
      barClass: 'bg-warning',
    },
  ]

  const otherRevenues = Number(summary.value.other_revenues ?? 0)
  if (otherRevenues !== 0) {
    rows.push({
      key: 'other',
      label: 'زائد: إيرادات أخرى',
      value: otherRevenues,
      textClass: 'text-text-primary',
      barClass: 'bg-info',
    })
  }

  rows.push({
    key: 'net',
    label: `يساوي: ${outcome.value.label}`,
    value: Math.abs(netProfit.value),
    textClass: outcome.value.textClass,
    barClass: outcome.value.barClass,
  })

  return rows
})

const maxBreakdownValue = computed(() =>
  Math.max(...breakdown.value.map((row) => Math.abs(row.value)), 0),
)

const barWidth = (value) =>
  maxBreakdownValue.value > 0 ? (Math.abs(value) / maxBreakdownValue.value) * 100 : 0

const topExpenses = computed(() =>
  [...(income.value?.sections?.operating_expenses?.items || [])]
    .filter((item) => Number(item.balance) > 0)
    .sort((a, b) => Number(b.balance) - Number(a.balance))
    .slice(0, TOP_EXPENSES_LIMIT),
)

// --- الوضع المالي: تجميع حسابات الميزانية بأكوادها الرئيسية الثابتة في دليل الحسابات ---
const sumByPrefix = (items, prefixes) =>
  (items || [])
    .filter((item) => prefixes.some((prefix) => String(item.code).startsWith(prefix)))
    .reduce((total, item) => total + Number(item.balance || 0), 0)

const roundMoney = (value) => Math.round(value * 100) / 100

const position = computed(() => {
  const totals = balance.value?.grandSummary
  if (!totals) return null

  const assets = balance.value.data?.assets || []
  const liabilities = balance.value.data?.liabilities_and_equity || []

  const cash = sumByPrefix(assets, ['1101', '1102'])
  const customers = sumByPrefix(assets, ['1103'])
  const inventory = sumByPrefix(assets, ['1104'])
  const otherAssets = roundMoney(Number(totals.total_assets) - cash - customers - inventory)

  const suppliers = sumByPrefix(liabilities, ['2101'])
  const otherLiabilities = roundMoney(Number(totals.total_current_liabilities) - suppliers)

  return {
    asOf: totals.as_of_date,
    groups: [
      {
        key: 'assets',
        title: 'الشركة عندها',
        icon: BanknotesIcon,
        total: totals.total_assets,
        rows: [
          { label: 'نقدية في الخزن والبنوك', value: roundMoney(cash) },
          { label: 'ديون على العملاء', value: roundMoney(customers) },
          { label: 'بضاعة في المخازن', value: roundMoney(inventory) },
          { label: 'أصول أخرى', value: otherAssets },
        ],
      },
      {
        key: 'liabilities',
        title: 'عليها لغيرها وحق أصحابها',
        icon: ScaleIcon,
        total: totals.total_liabilities_and_equity,
        rows: [
          { label: 'مستحق للموردين', value: roundMoney(suppliers) },
          { label: 'التزامات أخرى', value: otherLiabilities },
          { label: 'حقوق أصحاب الشركة (شاملة الأرباح)', value: totals.total_equity },
        ],
      },
    ],
  }
})

const closingNotes = computed(() => {
  const notes = []
  if (props.fiscalYear?.closing_journal_entry_id && netProfit.value !== 0) {
    notes.push(
      netProfit.value > 0
        ? 'ربح السنة انتقل إلى حساب الأرباح المرحلة، وهو محفوظ ولم يضع.'
        : 'خسارة السنة انتقلت إلى حساب الأرباح والخسائر المرحلة.',
    )
  }
  notes.push(
    'أرصدة العملاء والموردين والخزن والبنوك والمخزون مستمرة كما هي في السنة الجديدة ولم تُصفّر.',
    'الإيرادات والمصروفات تبدأ من الصفر في السنة الجديدة، وهذا هو الوضع الطبيعي.',
    'حركات هذه السنة محمية من التعديل والحذف، ويمكن الرجوع إلى تقاريرها في أي وقت.',
  )
  return notes
})

const detailLinks = computed(() =>
  [
    {
      routeName: 'ProfitAndLossReport',
      label: 'تقرير الأرباح والخسائر',
      permission: 'report.profit_and_loss',
    },
    { routeName: 'BalanceSheetReport', label: 'تقرير الميزانية', permission: 'report.balance_sheet' },
  ].filter((link) => authStore.can(link.permission)),
)

// --- الطباعة: تُطبع النافذة وحدها بألوان الوضع النهاري ثم يعود ثيم المستخدم ---
const cleanupPrint = () => {
  window.removeEventListener('afterprint', cleanupPrint)
  if (!document.body.classList.contains(PRINT_CLASS)) return
  document.body.classList.remove(PRINT_CLASS)
  document.documentElement.classList.toggle('dark', themeStore.currentTheme === 'dark')
}

const printReport = async () => {
  document.body.classList.add(PRINT_CLASS)
  document.documentElement.classList.remove('dark')
  window.addEventListener('afterprint', cleanupPrint)
  await nextTick()
  window.print()
}

const handleClose = () => emit('update:modelValue', false)

onBeforeUnmount(() => {
  requestId++
  cleanupPrint()
})
</script>

<style>
/* مشروطة بكلاس الطباعة حتى لا تؤثر على طباعة بقية الشاشات */
@media print {
  body.panda-printing-fiscal-year {
    min-height: auto;
    background: none;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  body.panda-printing-fiscal-year > *:not(.fiscal-year-report-host) {
    display: none !important;
  }

  body.panda-printing-fiscal-year > .fiscal-year-report-host {
    position: static;
    display: block;
    padding: 0;
    background: none;
  }

  body.panda-printing-fiscal-year .fiscal-year-report-sheet {
    max-width: none;
    max-height: none;
    overflow: visible;
    padding: 0;
    border: 0;
    box-shadow: none !important;
    background: none !important;
  }

  body.panda-printing-fiscal-year .report-block {
    break-inside: avoid;
  }
}
</style>
