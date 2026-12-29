<!--src/views/employees/PayrollRun.vue-->
<template>
  <div class="space-y-5" dir="rtl">
    <div class="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">ترحيل وصرف الرواتب</h1>
        <p class="text-xs text-text-muted mt-0.5">
          رحّل رواتب الشهر بضغطة واحدة، ثم اصرفها لكل الموظفين دفعة واحدة. السلف تُخصم تلقائياً.
        </p>
      </div>
      <AppButton variant="secondary" @click="router.push({ name: 'EmployeesList' })">
        الرجوع للموظفين
      </AppButton>
    </div>

    <!-- الخطوات -->
    <div class="flex flex-wrap gap-1.5 p-1 bg-surface-ground rounded-xl border border-surface-border">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        @click="switchTab(tab.key)"
        :class="[
          'flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
          activeTab === tab.key
            ? 'bg-primary text-white shadow-xs'
            : 'text-text-secondary hover:text-text-primary hover:bg-surface-section',
        ]"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 1. ترحيل الرواتب -->
    <AppCard v-if="activeTab === 'run'">
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">الشهر</label>
            <input
              type="month"
              v-model="period"
              @change="loadPreview"
              class="h-10 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono text-sm font-bold focus:border-primary outline-none"
            />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">تاريخ القيد</label>
            <input
              type="date"
              v-model="runDate"
              @change="loadPreview"
              class="h-10 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono text-sm font-bold focus:border-primary outline-none"
            />
          </div>
        </div>

        <div
          v-if="preview?.already_posted"
          class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-info/10 border border-info/30 text-sm font-bold text-info"
        >
          <span>تم ترحيل رواتب هذا الشهر مسبقاً.</span>
          <div class="flex gap-2">
            <AppButton size="sm" @click="switchTab('pay')">صرف الرواتب</AppButton>
            <AppButton size="sm" variant="secondary" @click="switchTab('history')">سجل الترحيلات</AppButton>
          </div>
        </div>

        <div v-if="previewLoading" class="py-10 text-center text-sm text-text-muted">جاري التحميل...</div>
        <div
          v-else-if="runLines.length === 0"
          class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
        >
          لا يوجد موظفون نشطون. أضف موظفين برواتبهم أولاً.
        </div>
        <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
          <table class="min-w-full text-xs text-right">
            <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
              <tr>
                <th class="px-3 py-2.5">الموظف</th>
                <th class="px-3 py-2.5">الفرع</th>
                <th class="px-3 py-2.5">الراتب</th>
                <th class="px-3 py-2.5">عليه من سلف</th>
                <th v-if="hasPurchases" class="px-3 py-2.5">مشتريات تُخصم</th>
                <th class="px-3 py-2.5">
                  {{ preview?.already_posted ? 'رصيده الآن' : 'الصافي له بعد الترحيل' }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-border bg-surface-card">
              <tr v-for="line in runLines" :key="line.employee_id">
                <td class="px-3 py-2">
                  <div class="font-bold text-text-primary">{{ line.name }}</div>
                  <div v-if="line.job_title" class="text-[10px] text-text-muted">{{ line.job_title }}</div>
                </td>
                <td class="px-3 py-2 text-text-secondary">{{ line.cost_center_name || '-' }}</td>
                <td class="px-3 py-2">
                  <div class="w-40">
                    <AppCurrencyInput
                      :id="`payroll-run-amount-${line.employee_id}`"
                      v-model="line.amount"
                      :precision="2"
                      :disabled="preview?.already_posted"
                      input-class="!h-9 !px-2 !rounded-lg !bg-surface-ground !border-surface-border focus:!border-primary"
                    />
                  </div>
                </td>
                <td class="px-3 py-2 font-mono font-bold text-danger">
                  {{ line.current_balance < 0 ? formatCurrency(Math.abs(line.current_balance)) : '-' }}
                </td>
                <td v-if="hasPurchases" class="px-3 py-2 font-mono font-bold text-warning">
                  {{ Number(line.purchases_due) > 0 ? formatCurrency(line.purchases_due) : '-' }}
                </td>
                <td class="px-3 py-2 font-mono font-black" :class="netOf(line) >= 0 ? 'text-success' : 'text-danger'">
                  {{ formatCurrency(Math.abs(netOf(line))) }}
                  <span class="text-[10px] font-bold">{{ netOf(line) >= 0 ? 'له' : 'عليه' }}</span>
                </td>
              </tr>
            </tbody>
            <tfoot class="bg-surface-ground font-black text-text-primary border-t border-surface-border">
              <tr>
                <td class="px-3 py-2.5" colspan="2">الإجمالي</td>
                <td class="px-3 py-2.5 font-mono">{{ formatCurrency(runTotal) }}</td>
                <td></td>
                <td v-if="hasPurchases" class="px-3 py-2.5 font-mono text-warning">
                  {{ formatCurrency(purchasesTotal) }}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p v-if="hasPurchases && !preview?.already_posted" class="text-[11px] text-text-muted">
          مشتريات الموظفين الآجلة حتى تاريخ القيد تُخصم تلقائياً من رواتبهم ضمن الترحيل.
        </p>

        <div v-if="runLines.length > 0 && !preview?.already_posted" class="flex justify-end">
          <AppButton :disabled="isPosting || (runTotal <= 0 && purchasesTotal <= 0)" @click="confirmRun = true">
            {{ isPosting ? 'جاري الترحيل...' : `ترحيل رواتب ${periodLabel}` }}
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- 2. صرف الرواتب جماعياً -->
    <AppCard v-else-if="activeTab === 'pay'">
      <div class="space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">طريقة الصرف</label>
            <div class="flex gap-1 p-1 bg-surface-ground border border-surface-border rounded-lg h-10">
              <button
                v-for="opt in paymentMethods"
                :key="opt.value"
                type="button"
                @click="payForm.payment_method = opt.value"
                :class="[
                  'flex-1 rounded-md text-xs font-bold transition-all cursor-pointer',
                  payForm.payment_method === opt.value
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                ]"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">
              {{ payForm.payment_method === 'cash' ? 'الخزينة' : 'البنك' }}
            </label>
            <div
              v-if="lockedFundName"
              class="h-10 px-3 flex items-center bg-surface-ground/60 border border-dashed border-surface-border rounded-lg text-sm font-bold text-text-primary"
            >
              {{ lockedFundName }}
            </div>
            <TreasuriesDropdown
              v-else-if="payForm.payment_method === 'cash'"
              id="payroll-treasury"
              v-model="payForm.treasury_id"
              label=""
            />
            <BanksDropdown v-else id="payroll-bank" v-model="payForm.bank_id" label="" />
          </div>

          <div>
            <label class="block text-[11px] font-bold text-text-secondary mb-1">تاريخ الصرف</label>
            <input
              type="date"
              v-model="payForm.voucher_date"
              class="w-full h-10 px-3 bg-surface-ground border border-surface-border rounded-lg text-text-primary font-mono text-sm font-bold focus:border-primary outline-none"
            />
          </div>
        </div>

        <div
          v-if="fundShortage"
          class="p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-xs font-bold text-warning"
        >
          رصيد {{ payForm.payment_method === 'cash' ? 'الخزينة' : 'البنك' }} الحالي
          <span class="font-mono">{{ formatCurrency(fundBalance) }}</span>
          أقل من إجمالي الصرف <span class="font-mono">{{ formatCurrency(payTotal) }}</span>.
        </div>

        <!-- توزيع المبلغ المستلم من الإدارة على الموظفين -->
        <div
          v-if="!payLoading && payLines.length > 0"
          class="p-3 rounded-xl bg-surface-ground border border-surface-border space-y-2.5"
        >
          <div class="flex flex-wrap items-end gap-3">
            <div>
              <label class="block text-[11px] font-bold text-text-secondary mb-1">
                المبلغ المستلم للصرف (اختياري)
              </label>
              <div class="flex items-center gap-2">
                <div class="w-48">
                  <AppCurrencyInput
                    id="payroll-available-amount"
                    v-model="availableAmount"
                    :precision="2"
                    placeholder="مثال: 15,000"
                    input-class="!h-10 !rounded-lg !bg-surface-card !border-surface-border focus:!border-primary"
                  />
                </div>
                <AppButton v-if="isDistributing" size="sm" variant="secondary" @click="availableAmount = ''">
                  مسح
                </AppButton>
              </div>
            </div>
            <p class="flex-1 min-w-[220px] text-[11px] text-text-muted leading-relaxed">
              إذا لم يكفِ المبلغ لكل المستحقات، يُوزَّع تلقائياً على المحددين بنسبة مستحق كل موظف ويبقى الباقي رصيداً
              له. عدّل مبلغ أي موظف ليُثبَّت ويُعاد توزيع الباقي على البقية.
            </p>
          </div>

          <div
            v-if="isDistributing"
            class="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-surface-border text-xs font-bold text-text-secondary"
          >
            <span>
              مستحقات المحددين: <span class="font-mono text-text-primary">{{ formatCurrency(selectedDue) }}</span>
            </span>
            <span>
              الموزّع: <span class="font-mono text-primary">{{ formatCurrency(payTotal) }}</span>
            </span>
            <span>
              نسبة الصرف: <span class="font-mono text-text-primary">{{ payRatio }}%</span>
            </span>
            <span>
              يبقى لهم: <span class="font-mono text-warning">{{ formatCurrency(selectedRemaining) }}</span>
            </span>
            <span v-if="distributionGap === 0" class="text-success">✓ مطابق للمبلغ المستلم</span>
            <span v-else-if="distributionGap > 0" class="text-warning">
              يتبقى {{ formatCurrency(distributionGap) }} من المبلغ المستلم بدون توزيع
            </span>
            <span v-else class="text-warning">
              إجمالي الصرف يتجاوز المبلغ المستلم بـ {{ formatCurrency(Math.abs(distributionGap)) }}
            </span>
          </div>
        </div>

        <div v-if="payLoading" class="py-10 text-center text-sm text-text-muted">جاري التحميل...</div>
        <div
          v-else-if="payLines.length === 0"
          class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
        >
          لا توجد مستحقات للصرف حالياً. رحّل رواتب الشهر أولاً.
        </div>
        <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
          <table class="min-w-full text-xs text-right">
            <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
              <tr>
                <th class="px-3 py-2.5 w-10">
                  <input
                    type="checkbox"
                    :checked="allSelected"
                    @change="toggleAll($event.target.checked)"
                    class="w-4 h-4 accent-primary cursor-pointer"
                  />
                </th>
                <th class="px-3 py-2.5">الموظف</th>
                <th class="px-3 py-2.5">المستحق له</th>
                <th class="px-3 py-2.5">مبلغ الصرف</th>
                <th class="px-3 py-2.5">يبقى له</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-surface-border bg-surface-card">
              <tr v-for="line in payLines" :key="line.employee_id" :class="line.selected ? '' : 'opacity-60'">
                <td class="px-3 py-2">
                  <input type="checkbox" v-model="line.selected" class="w-4 h-4 accent-primary cursor-pointer" />
                </td>
                <td class="px-3 py-2 font-bold text-text-primary">{{ line.name }}</td>
                <td class="px-3 py-2 font-mono font-bold text-success">{{ formatCurrency(line.balance) }}</td>
                <td class="px-3 py-2">
                  <div class="flex items-center gap-1.5">
                    <div class="w-40">
                      <AppCurrencyInput
                        :id="`payroll-pay-amount-${line.employee_id}`"
                        v-model="line.amount"
                        :precision="2"
                        :disabled="!line.selected"
                        input-class="!h-9 !px-2 !rounded-lg !bg-surface-ground !border-surface-border focus:!border-primary"
                        @update:model-value="pinLine(line)"
                      />
                    </div>
                    <button
                      v-if="line.pinned"
                      type="button"
                      @click="unpinLine(line)"
                      title="إلغاء التثبيت وإعادة التوزيع"
                      class="px-1.5 py-0.5 rounded-md bg-info/10 border border-info/30 text-[10px] font-bold text-info hover:bg-info/20 transition-colors cursor-pointer"
                    >
                      يدوي ×
                    </button>
                  </div>
                </td>
                <td
                  class="px-3 py-2 font-mono font-bold"
                  :class="remainingOf(line) > 0 ? 'text-warning' : remainingOf(line) < 0 ? 'text-danger' : 'text-text-muted'"
                >
                  <template v-if="remainingOf(line) === 0">-</template>
                  <template v-else>
                    {{ formatCurrency(Math.abs(remainingOf(line))) }}
                    <span class="text-[10px] font-bold">{{ remainingOf(line) > 0 ? 'له' : 'عليه' }}</span>
                  </template>
                </td>
              </tr>
            </tbody>
            <tfoot class="bg-surface-ground font-black text-text-primary border-t border-surface-border">
              <tr>
                <td></td>
                <td class="px-3 py-2.5">الإجمالي</td>
                <td class="px-3 py-2.5 font-mono text-success">{{ formatCurrency(dueTotal) }}</td>
                <td class="px-3 py-2.5 font-mono text-primary">{{ formatCurrency(payTotal) }}</td>
                <td class="px-3 py-2.5 font-mono text-warning">{{ formatCurrency(remainingTotal) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div v-if="payLines.length > 0" class="flex flex-wrap justify-between items-center gap-3">
          <span class="text-sm font-bold text-text-secondary">
            {{ selectedPayItems.length }} موظف • الإجمالي:
            <span class="font-mono font-black text-primary">{{ formatCurrency(payTotal) }}</span>
          </span>
          <AppButton
            v-if="authStore.can('payment_voucher.create')"
            :disabled="isPaying || selectedPayItems.length === 0 || !hasFundSelected"
            @click="confirmPay = true"
          >
            {{ isPaying ? 'جاري الصرف...' : 'صرف المحدد' }}
          </AppButton>
        </div>
      </div>
    </AppCard>

    <!-- 3. سجل الترحيلات -->
    <AppCard v-else>
      <div v-if="historyLoading" class="py-10 text-center text-sm text-text-muted">جاري التحميل...</div>
      <div
        v-else-if="runs.length === 0"
        class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
      >
        لا توجد ترحيلات سابقة.
      </div>
      <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
        <table class="min-w-full text-xs text-right">
          <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
            <tr>
              <th class="px-3 py-2.5">الشهر</th>
              <th class="px-3 py-2.5">تاريخ القيد</th>
              <th class="px-3 py-2.5">رقم القيد</th>
              <th class="px-3 py-2.5">عدد الموظفين</th>
              <th class="px-3 py-2.5">الإجمالي</th>
              <th class="px-3 py-2.5">بواسطة</th>
              <th class="px-3 py-2.5"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-surface-border bg-surface-card">
            <tr v-for="run in runs" :key="run.id">
              <td class="px-3 py-2.5 font-mono font-black text-primary">{{ run.period_label }}</td>
              <td class="px-3 py-2.5 font-mono text-text-muted">{{ run.run_date }}</td>
              <td class="px-3 py-2.5 font-mono text-text-secondary">{{ run.entry_number || '-' }}</td>
              <td class="px-3 py-2.5 font-mono">{{ run.lines_count }}</td>
              <td class="px-3 py-2.5 font-mono font-bold text-text-primary">{{ formatCurrency(run.total_amount) }}</td>
              <td class="px-3 py-2.5 text-text-secondary">{{ run.user_name || '-' }}</td>
              <td class="px-3 py-2.5 text-left">
                <button
                  type="button"
                  @click="askCancel(run)"
                  class="px-2.5 py-1 text-xs font-bold text-danger hover:bg-danger/10 border border-danger/30 rounded-lg transition-colors cursor-pointer"
                >
                  إلغاء الترحيل
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </AppCard>

    <AppConfirmDialog
      v-model="confirmRun"
      title="تأكيد ترحيل الرواتب"
      :message="`سيتم ترحيل رواتب ${periodLabel} بإجمالي ${formatCurrency(runTotal)}${purchasesTotal > 0 ? ` وخصم مشتريات بإجمالي ${formatCurrency(purchasesTotal)}` : ''}. متابعة؟`"
      @confirmed="submitRun"
    />
    <AppConfirmDialog
      v-model="confirmPay"
      title="تأكيد صرف الرواتب"
      :message="payConfirmMessage"
      @confirmed="submitPay"
    />
    <AppConfirmDialog
      v-model="confirmCancel"
      title="إلغاء ترحيل الرواتب"
      :message="`سيتم عكس قيد رواتب ${runToCancel?.period_label || ''} وإرجاع أرصدة الموظفين. السندات المصروفة لا تُلغى تلقائياً. متابعة؟`"
      @confirmed="submitCancel"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from 'vue-toastification'
import { storeToRefs } from 'pinia'
import payrollService from '@/services/payrollService'
import { useEmployeeStore } from '@/stores/employeeStore'
import { useAuthStore } from '@/stores/authStore'
import { useTreasuryStore } from '@/stores/treasuryStore'
import { useBankStore } from '@/stores/bankStore'
import { formatCurrency } from '@/utils/formatters'
import { distributeByEntitlement } from '@/utils/payrollDistribution'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import TreasuriesDropdown from '@/components/forms/TreasuriesDropdown.vue'
import BanksDropdown from '@/components/forms/BanksDropdown.vue'

const router = useRouter()
const toast = useToast()
const authStore = useAuthStore()
const employeeStore = useEmployeeStore()
const treasuryStore = useTreasuryStore()
const bankStore = useBankStore()
const { treasuries } = storeToRefs(treasuryStore)
const { banks } = storeToRefs(bankStore)

// تاريخ اليوم بالتوقيت المحلي (toISOString يعيد UTC فيُرجع تاريخ أمس بعد منتصف الليل محلياً)
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const errorMessage = (err, fallback) =>
  Object.values(err.response?.data?.errors || {})?.[0]?.[0] || err.response?.data?.message || fallback

const tabs = [
  { key: 'run', label: '1. ترحيل رواتب الشهر' },
  { key: 'pay', label: '2. صرف الرواتب' },
  { key: 'history', label: 'سجل الترحيلات' },
]
const activeTab = ref('run')

const switchTab = (key) => {
  activeTab.value = key
  if (key === 'pay') loadPayLines()
  if (key === 'history') loadHistory()
}

// ---------- 1. الترحيل ----------
const period = ref(today().slice(0, 7))
const runDate = ref(today())
const preview = ref(null)
const runLines = ref([])
const previewLoading = ref(false)
const isPosting = ref(false)
const confirmRun = ref(false)

const periodLabel = computed(() => {
  const [y, m] = String(period.value || '').split('-')
  return m && y ? `${m}/${y}` : ''
})
const runTotal = computed(() =>
  runLines.value.reduce((sum, l) => sum + Math.max(0, Number(l.amount) || 0), 0),
)
const purchasesTotal = computed(() =>
  runLines.value.reduce((sum, l) => sum + Math.max(0, Number(l.purchases_due) || 0), 0),
)
// في الشهر المرحّل: المشتريات الجديدة تخص الترحيل القادم فلا يُعرض عمودها
const hasPurchases = computed(() => !preview.value?.already_posted && purchasesTotal.value > 0)
// الشهر المرحّل: الراتب وخصم المشتريات أصبحا ضمن الرصيد الحالي فلا يُحسبان مرة ثانية
const netOf = (line) => {
  const balance = Number(line.current_balance || 0)
  if (preview.value?.already_posted) return Math.round(balance * 100) / 100
  return Math.round((balance + (Number(line.amount) || 0) - (Number(line.purchases_due) || 0)) * 100) / 100
}

const loadPreview = async () => {
  if (!period.value) return
  previewLoading.value = true
  try {
    const { data } = await payrollService.preview(period.value, runDate.value)
    preview.value = data.data
    // الشهر المرحّل يعرض المبلغ المرحّل فعلاً، وغير المرحّل يبدأ بالراتب الأساسي
    runLines.value = (data.data.employees || []).map((e) => ({ ...e, amount: e.posted_amount ?? e.basic_salary }))
  } catch (err) {
    toast.error(errorMessage(err, 'تعذر تحميل معاينة الرواتب.'))
  } finally {
    previewLoading.value = false
  }
}

const submitRun = async () => {
  isPosting.value = true
  try {
    const { data } = await payrollService.run({
      period: period.value,
      run_date: runDate.value,
      lines: runLines.value.map((l) => ({ employee_id: l.employee_id, amount: Number(l.amount) || 0 })),
    })
    toast.success(data.message)
    await loadPreview()
    switchTab('pay')
  } catch (err) {
    toast.error(errorMessage(err, 'تعذر ترحيل الرواتب.'))
  } finally {
    isPosting.value = false
  }
}

// ---------- 2. الصرف الجماعي ----------
const paymentMethods = [
  { value: 'cash', label: 'نقدي' },
  { value: 'bank', label: 'بنكي' },
]
const payForm = ref({
  payment_method: authStore.isBankLocked && !authStore.isTreasuryLocked ? 'bank' : 'cash',
  treasury_id: authStore.userTreasuryId || null,
  bank_id: authStore.userBankId || null,
  voucher_date: today(),
})
const payLines = ref([])
const payLoading = ref(false)
const isPaying = ref(false)
const confirmPay = ref(false)

const lockedFundName = computed(() => {
  if (payForm.value.payment_method === 'cash' && authStore.isTreasuryLocked) {
    return treasuries.value.find((t) => Number(t.id) === authStore.userTreasuryId)?.name || 'الخزينة المثبتة للمستخدم'
  }
  if (payForm.value.payment_method === 'bank' && authStore.isBankLocked) {
    return banks.value.find((b) => Number(b.id) === authStore.userBankId)?.name || 'البنك المثبت للمستخدم'
  }
  return ''
})
const hasFundSelected = computed(() =>
  payForm.value.payment_method === 'cash' ? Boolean(payForm.value.treasury_id) : Boolean(payForm.value.bank_id),
)
const selectedPayItems = computed(() =>
  payLines.value.filter((l) => l.selected && Number(l.amount) > 0),
)
const payTotal = computed(() => selectedPayItems.value.reduce((s, l) => s + Number(l.amount), 0))
const allSelected = computed(() => payLines.value.length > 0 && payLines.value.every((l) => l.selected))
const toggleAll = (checked) => payLines.value.forEach((l) => (l.selected = checked))

// ---------- توزيع المبلغ المستلم من الإدارة ----------
const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100
const availableAmount = ref('')
const isDistributing = computed(() => Number(availableAmount.value) > 0)

// ما يبقى للموظف بعد هذا الصرف (غير المحدد يبقى له كامل مستحقه)
const remainingOf = (line) => round2(line.balance - (line.selected ? Number(line.amount) || 0 : 0))
const selectedLines = computed(() => payLines.value.filter((l) => l.selected))
const selectedDue = computed(() => round2(selectedLines.value.reduce((s, l) => s + l.balance, 0)))
const selectedRemaining = computed(() =>
  round2(selectedLines.value.reduce((s, l) => s + Math.max(0, remainingOf(l)), 0)),
)
const dueTotal = computed(() => round2(payLines.value.reduce((s, l) => s + l.balance, 0)))
const remainingTotal = computed(() => round2(payLines.value.reduce((s, l) => s + remainingOf(l), 0)))
const payRatio = computed(() => (selectedDue.value > 0 ? Math.round((payTotal.value / selectedDue.value) * 100) : 0))
const distributionGap = computed(() => round2(Number(availableAmount.value) - payTotal.value))

const applyDistribution = () => {
  if (!isDistributing.value) return
  const lines = selectedLines.value
  const amounts = distributeByEntitlement({
    total: availableAmount.value,
    lines: lines.map((l) => ({
      id: l.employee_id,
      cap: l.balance,
      pinned: l.pinned ? Number(l.amount) || 0 : null,
    })),
  })
  lines.forEach((l) => {
    if (!l.pinned) l.amount = amounts[l.employee_id] ?? 0
  })
}
const resetPayAmounts = () =>
  payLines.value.forEach((l) => {
    l.pinned = false
    l.amount = l.balance
  })
// تعديل مبلغ موظف أثناء التوزيع يثبّته، ويُعاد توزيع الباقي على البقية
const pinLine = (line) => {
  if (isDistributing.value) line.pinned = true
}
const unpinLine = (line) => (line.pinned = false)

// إعادة التوزيع عند تغيّر المبلغ المستلم أو تحديد الموظفين أو المبالغ المثبتة يدوياً
watch(
  () =>
    `${availableAmount.value}#` +
    payLines.value.map((l) => `${l.employee_id}:${l.selected}:${l.pinned ? l.amount : ''}`).join('|'),
  applyDistribution,
)
// مسح المبلغ المستلم يعيد الوضع الافتراضي: صرف كامل المستحق لكل موظف
watch(isDistributing, (active, wasActive) => {
  if (!active && wasActive) resetPayAmounts()
})

// رصيد الخزينة أو البنك المختار (null إذا كان مخفياً عن المستخدم أو غير محمّل)
const fundBalance = computed(() => {
  const isCash = payForm.value.payment_method === 'cash'
  const id = isCash ? payForm.value.treasury_id : payForm.value.bank_id
  const fund = (isCash ? treasuries.value : banks.value).find((f) => Number(f.id) === Number(id))
  return fund?.current_balance === null || fund?.current_balance === undefined ? null : Number(fund.current_balance)
})
const fundShortage = computed(() => fundBalance.value !== null && round2(payTotal.value) > fundBalance.value)

// تحديث أرصدة الخزائن والبنوك المحمّلة مسبقاً (المخزن لا يُعاد جلبه تلقائياً) حتى يقارن التنبيه بالرصيد الفعلي
const refreshFundBalances = () => {
  if (treasuries.value.length > 0) treasuryStore.fetchTreasuries(1, { per_page: 1000 })
  if (banks.value.length > 0) bankStore.fetchBanks(1, { per_page: 1000 })
}

const payConfirmMessage = computed(() => {
  let message = `سيتم إنشاء ${selectedPayItems.value.length} سند صرف بإجمالي ${formatCurrency(payTotal.value)}`
  if (selectedRemaining.value > 0) {
    message += ` من أصل مستحقات ${formatCurrency(selectedDue.value)}، ويبقى للموظفين ${formatCurrency(selectedRemaining.value)} كرصيد مستحق لهم`
  }
  message += '.'
  if (fundShortage.value) {
    const fundLabel = payForm.value.payment_method === 'cash' ? 'الخزينة' : 'البنك'
    message += ` تنبيه: رصيد ${fundLabel} الحالي ${formatCurrency(fundBalance.value)} أقل من إجمالي الصرف.`
  }
  return `${message} متابعة؟`
})

const loadPayLines = async () => {
  payLoading.value = true
  refreshFundBalances()
  try {
    const list = await employeeStore.fetchActiveEmployees()
    payLines.value = list
      .filter((e) => Number(e.current_balance) > 0)
      .map((e) => ({
        employee_id: e.id,
        name: e.name,
        balance: Number(e.current_balance),
        amount: Number(e.current_balance),
        selected: true,
        pinned: false,
      }))
  } finally {
    payLoading.value = false
  }
}

const submitPay = async () => {
  isPaying.value = true
  try {
    const { data } = await payrollService.pay({
      payment_method: payForm.value.payment_method,
      treasury_id: payForm.value.payment_method === 'cash' ? payForm.value.treasury_id : null,
      bank_id: payForm.value.payment_method === 'bank' ? payForm.value.bank_id : null,
      voucher_date: payForm.value.voucher_date,
      items: selectedPayItems.value.map((l) => ({ employee_id: l.employee_id, amount: Number(l.amount) })),
    })
    toast.success(data.message)
    availableAmount.value = ''
    await loadPayLines()
  } catch (err) {
    toast.error(errorMessage(err, 'تعذر صرف الرواتب.'))
  } finally {
    isPaying.value = false
  }
}

// ---------- 3. السجل ----------
const runs = ref([])
const historyLoading = ref(false)
const runToCancel = ref(null)
const confirmCancel = ref(false)

const askCancel = (run) => {
  runToCancel.value = run
  confirmCancel.value = true
}

const loadHistory = async () => {
  historyLoading.value = true
  try {
    const { data } = await payrollService.get(1, { per_page: 24 })
    runs.value = data.data || []
  } catch (err) {
    toast.error(errorMessage(err, 'تعذر تحميل سجل الترحيلات.'))
  } finally {
    historyLoading.value = false
  }
}

const submitCancel = async () => {
  const run = runToCancel.value
  runToCancel.value = null
  if (!run) return
  try {
    const { data } = await payrollService.cancel(run.id)
    toast.success(data.message)
    await loadHistory()
    if (run.period === period.value) await loadPreview()
  } catch (err) {
    toast.error(errorMessage(err, 'تعذر إلغاء الترحيل.'))
  }
}

onMounted(loadPreview)
</script>

<style scoped>
:global(.dark input[type='date']::-webkit-calendar-picker-indicator),
:global(.dark input[type='month']::-webkit-calendar-picker-indicator) {
  filter: invert(1);
}
</style>
