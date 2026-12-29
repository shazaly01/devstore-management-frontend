<!--src/views/employees/MyAccountView.vue-->
<!-- شاشة «حسابي»: ملخص مبسّط لحساب الموظف المرتبط بالمستخدم الحالي فقط (السيرفر يحدد الموظف من جلسة الدخول) -->
<template>
  <div class="max-w-2xl mx-auto space-y-5 text-right font-sans" dir="rtl">
    <div>
      <h1 class="text-2xl font-bold text-text-primary">حسابي</h1>
      <p v-if="employee" class="text-sm font-bold text-text-secondary mt-0.5">{{ employee.name }}</p>
    </div>

    <AppCard v-if="loading">
      <p class="py-12 text-center text-text-muted text-sm">جاري تحميل حسابك...</p>
    </AppCard>

    <AppCard v-else-if="errorMessage">
      <div class="py-12 text-center space-y-3">
        <p class="text-sm font-bold text-text-secondary">{{ errorMessage }}</p>
        <AppButton size="sm" variant="secondary" @click="loadStatement">إعادة المحاولة</AppButton>
      </div>
    </AppCard>

    <template v-else-if="employee">
      <!-- الباقي وكيف حُسب -->
      <section class="rounded-2xl bg-surface-card border border-surface-border overflow-hidden">
        <div class="px-5 py-7 text-center">
          <div class="text-sm font-bold text-text-secondary">{{ balanceTitle }}</div>
          <div class="text-4xl font-black mt-2" :class="balanceTone">
            {{ formatCurrency(Math.abs(balance)) }}
          </div>
        </div>

        <ul v-if="summaryRows.length > 0" class="border-t border-surface-border divide-y divide-surface-border">
          <li
            v-for="row in summaryRows"
            :key="row.key"
            class="flex items-center justify-between gap-3 px-5 py-3.5"
          >
            <span class="text-sm font-bold text-text-primary">{{ row.label }}</span>
            <span
              class="text-base font-bold whitespace-nowrap"
              :class="row.amount < 0 ? 'text-danger' : 'text-success'"
            >
              {{ signedAmount(row.amount) }}
            </span>
          </li>
        </ul>
      </section>

      <!-- آخر الحركات: الراتب والسلف والمشتريات في قائمة واحدة، الأحدث أولاً -->
      <section class="space-y-2">
        <h2 class="text-base font-black text-text-primary">آخر الحركات</h2>

        <p
          v-if="movements.length === 0"
          class="py-8 text-center text-sm text-text-muted rounded-2xl bg-surface-card border border-surface-border"
        >
          لا توجد حركات على حسابك حتى الآن.
        </p>

        <ul
          v-else
          class="rounded-2xl bg-surface-card border border-surface-border divide-y divide-surface-border overflow-hidden"
        >
          <li
            v-for="movement in visibleMovements"
            :key="movement.key"
          >
            <!-- حركة لها فاتورة تصبح زراً يعرض أصنافها، وما عداها سطر عادي -->
            <component
              :is="movement.saleId ? 'button' : 'div'"
              :type="movement.saleId ? 'button' : undefined"
              class="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-right"
              :class="{ 'hover:bg-surface-ground transition-colors cursor-pointer': movement.saleId }"
              @click="openInvoice(movement.saleId)"
            >
              <div class="min-w-0">
                <div class="text-sm font-bold text-text-primary break-words">{{ movement.label }}</div>
                <div v-if="movement.date" class="text-xs text-text-muted mt-0.5">
                  {{ formatDay(movement.date) }}
                </div>
                <div v-if="movement.saleId" class="text-xs font-bold text-primary mt-1">عرض الأصناف</div>
              </div>
              <span
                class="text-sm font-bold whitespace-nowrap"
                :class="movement.amount < 0 ? 'text-text-primary' : 'text-success'"
              >
                {{ signedAmount(movement.amount) }}
              </span>
            </component>
          </li>
        </ul>

        <div v-if="movements.length > visibleCount" class="text-center pt-1">
          <AppButton size="sm" variant="secondary" @click="visibleCount += PAGE_SIZE">
            عرض المزيد
          </AppButton>
        </div>
      </section>
    </template>

    <PurchaseInvoiceDialog
      v-model="isInvoiceOpen"
      :sale-id="invoiceSaleId"
      :fetch-invoice="employeeService.getMyPurchaseInvoice"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import employeeService from '@/services/employeeService'
import { formatCurrency } from '@/utils/formatters'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import PurchaseInvoiceDialog from './PurchaseInvoiceDialog.vue'

const PAGE_SIZE = 10

const statement = ref(null)
const loading = ref(true)
const errorMessage = ref('')
const visibleCount = ref(PAGE_SIZE)
const isInvoiceOpen = ref(false)
const invoiceSaleId = ref(null)

const employee = computed(() => statement.value?.employee || null)

// الصافي محسوب في السيرفر: الرصيد الحالي + راتب الشهر الذي لم يُرحَّل − المشتريات
const balance = computed(() => Number(employee.value?.expected_balance || 0))
const balanceTitle = computed(() => {
  if (balance.value === 0) return 'حسابك مسدد'
  return balance.value > 0 ? 'الباقي لك' : 'الباقي عليك'
})
const balanceTone = computed(() => {
  if (balance.value === 0) return 'text-text-primary'
  return balance.value > 0 ? 'text-success' : 'text-danger'
})

// الأسطر التي مجموعها يساوي «الباقي» بالضبط
const summaryRows = computed(() => {
  const month = Number(String(employee.value?.salary_period || '').split('-')[1])
  const currentBalance = Number(employee.value?.current_balance || 0)

  return [
    { key: 'salary', label: `راتب شهر ${month}`, amount: Number(employee.value?.salary_due || 0) },
    {
      key: 'balance',
      label: currentBalance < 0 ? 'سلف أخذتها' : 'مستحق لك ولم يُصرف',
      amount: currentBalance,
    },
    {
      key: 'purchases',
      label: 'مشترياتك من المحل',
      amount: -Number(employee.value?.pending_purchases || 0),
    },
  ].filter((row) => row.amount !== 0)
})

// مسميات مبسّطة لحركات المشتريات بدل المسميات المحاسبية؛ وما عداها يُعرض ببيانه الأصلي
const PURCHASE_LABELS = {
  opening: 'مشتريات سابقة',
  sale: 'مشتريات من المحل',
  return: 'مرتجع مشتريات',
  receipt: 'سداد مشتريات',
}

const movements = computed(() => {
  const accountLines = (statement.value?.lines || []).map((line) => ({
    key: line.id,
    id: line.id,
    date: line.date,
    label: line.description,
    amount: Number(line.credit) - Number(line.debit),
  }))

  const purchases = statement.value?.pending_purchases || {}
  const purchaseLines = (purchases.lines || []).map((line) => ({
    key: line.id,
    id: line.id,
    date: line.date,
    label: PURCHASE_LABELS[line.kind] || line.description,
    saleId: line.sale_id,
    amount: Number(line.credit) - Number(line.debit),
  }))

  // ما تبقى من مشتريات قبل آخر خصم: ليس له سطر مستقل فيُذكر حتى يتضح مجموع المشتريات أعلاه
  const carried = Number(purchases.carried_balance || 0)
  const carriedLine =
    carried !== 0
      ? [{ key: 'carried', id: 0, date: purchases.since_date, label: 'متبقٍ من مشتريات سابقة', amount: -carried }]
      : []

  return [...accountLines, ...purchaseLines, ...carriedLine].sort(
    (a, b) => String(b.date || '').localeCompare(String(a.date || '')) || b.id - a.id,
  )
})
const visibleMovements = computed(() => movements.value.slice(0, visibleCount.value))

const openInvoice = (saleId) => {
  if (!saleId) return
  invoiceSaleId.value = saleId
  isInvoiceOpen.value = true
}

const signedAmount = (amount) => `${amount < 0 ? '−' : '+'} ${formatCurrency(Math.abs(amount))}`

// «15 ديسمبر»، وتُضاف السنة إذا لم تكن السنة الحالية
const formatDay = (value) => {
  const date = new Date(`${value}T00:00:00`)
  const options = { day: 'numeric', month: 'long' }
  if (date.getFullYear() !== new Date().getFullYear()) options.year = 'numeric'
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', options).format(date)
}

const loadStatement = async () => {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await employeeService.getMyStatement()
    statement.value = response.data?.data || null
  } catch (err) {
    errorMessage.value = err.response?.data?.message || 'فشل في جلب حسابك.'
  } finally {
    loading.value = false
  }
}

onMounted(loadStatement)
</script>
