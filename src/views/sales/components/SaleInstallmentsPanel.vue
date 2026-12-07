<!--src/views/sales/components/SaleInstallmentsPanel.vue-->
<template>
  <div
    class="p-3 bg-surface-section rounded-xl border border-surface-border border-t-4 border-t-primary shadow-xs flex flex-col justify-between space-y-2.5 text-right font-sans transition-all duration-200"
    dir="rtl"
  >
    <!-- 1. ترويسة البطاقة وحالة التطابق -->
    <div class="space-y-2">
      <div
        class="flex items-center justify-between gap-1.5 border-b border-surface-border/80 pb-1.5"
      >
        <h3 class="text-xs font-black text-text-primary flex items-center gap-1.5">
          <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
          <span>جدولة الأقساط</span>
        </h3>

        <span
          v-if="installmentsModel.length === 0"
          class="px-2 py-0.5 rounded-md bg-surface-ground border border-surface-border text-[10px] font-bold text-text-muted"
        >
          آجل مفتوح
        </span>

        <span
          v-else-if="isBalanced"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-success/10 border border-success/30 text-success text-[10px] font-bold"
        >
          <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2.5"
              d="M5 13l4 4L19 7"
            />
          </svg>
          <span>مطابق ({{ installmentsModel.length }})</span>
        </span>

        <button
          v-else
          type="button"
          @click="adjustDifferenceOnLastInstallment"
          class="px-2 py-0.5 rounded-md bg-danger/15 hover:bg-danger text-danger hover:text-white border border-danger/30 text-[10px] font-bold transition-colors cursor-pointer"
          :title="
            differenceAmount > 0
              ? `متبقي غير موزع: ${formatCurrency(differenceAmount)} (انقر للتسوية)`
              : `زيادة عن المتبقي: ${formatCurrency(Math.abs(differenceAmount))} (انقر للتسوية)`
          "
        >
          تسوية الفرق ({{ differenceAmount > 0 ? '+' : '-'
          }}{{ formatCurrency(Math.abs(differenceAmount)) }})
        </button>
      </div>

      <!-- 2. شريط الاختصارات السريعة (مضغوط في سطر واحد) -->
      <div class="flex items-center gap-1 flex-wrap">
        <button type="button" :class="presetButtonClass(0)" @click="clearSchedule">مفتوح</button>
        <button type="button" :class="presetButtonClass(1)" @click="generateSchedule(1)">1</button>
        <button type="button" :class="presetButtonClass(2)" @click="generateSchedule(2)">2</button>
        <button type="button" :class="presetButtonClass(3)" @click="generateSchedule(3)">3</button>
        <button type="button" :class="presetButtonClass(4)" @click="generateSchedule(4)">4</button>

        <!-- عدد مخصص -->
        <div
          class="inline-flex items-center h-7 bg-surface-ground border border-surface-border rounded-lg overflow-hidden focus-within:border-primary mr-auto"
        >
          <input
            type="number"
            min="1"
            max="60"
            v-model.number="customCount"
            placeholder="عدد"
            class="w-11 h-full px-1 bg-transparent text-center font-mono font-bold text-[11px] text-text-primary focus:outline-none"
            @keydown.enter.prevent="applyCustomCount"
          />
          <button
            type="button"
            @click="applyCustomCount"
            class="h-full px-2 bg-surface-card hover:bg-primary hover:text-white border-r border-surface-border text-[10px] font-bold text-text-secondary transition-colors cursor-pointer"
          >
            تقسيم
          </button>
        </div>
      </div>

      <!-- 3. تاريخ أول استحقاق وفترة التكرار -->
      <div class="grid grid-cols-2 gap-1.5">
        <div class="flex flex-col space-y-0.5">
          <label class="text-[10px] font-bold text-text-secondary">أول استحقاق</label>
          <input
            type="date"
            v-model="firstDueDate"
            @change="handleScheduleParamsChange"
            class="w-full h-7 px-1.5 bg-surface-ground border border-surface-border rounded-lg font-mono font-bold text-[11px] text-text-primary focus:border-primary focus:outline-none cursor-pointer"
          />
        </div>

        <div class="flex flex-col space-y-0.5">
          <label class="text-[10px] font-bold text-text-secondary">التكرار</label>
          <select
            v-model.number="intervalDays"
            @change="handleScheduleParamsChange"
            class="w-full h-7 px-1.5 bg-surface-ground border border-surface-border rounded-lg text-[11px] font-bold text-text-primary focus:border-primary focus:outline-none cursor-pointer"
          >
            <option :value="7">أسبوعي (7 أيام)</option>
            <option :value="14">كل أسبوعين (14)</option>
            <option :value="15">نصف شهري (15)</option>
            <option :value="30">شهري (30 يوماً)</option>
            <option
              v-if="![7, 14, 15, 30].includes(defaultIntervalDays)"
              :value="defaultIntervalDays"
            >
              كل {{ defaultIntervalDays }} يوماً
            </option>
          </select>
        </div>
      </div>

      <!-- رسالة خطأ التحقق من الخادم -->
      <p
        v-if="getFieldError('installments')"
        class="p-1.5 bg-danger/10 border border-danger/30 rounded-lg text-danger text-[10px] font-bold"
      >
        {{ getFieldError('installments') }}
      </p>

      <!-- 4. قائمة الأقساط المجدولة (سطر واحد مدمج لكل دفعة) -->
      <div
        v-if="installmentsModel.length > 0"
        class="space-y-1.5 max-h-40 overflow-y-auto pl-0.5 pt-0.5"
      >
        <div
          v-for="(inst, idx) in installmentsModel"
          :key="idx"
          class="flex items-center gap-1.5 p-1.5 rounded-lg bg-surface-ground/85 border border-surface-border hover:border-primary/40 transition-colors"
        >
          <span
            class="px-1.5 py-0.5 rounded bg-primary/15 border border-primary/30 text-primary font-mono font-black text-[10px] whitespace-nowrap shrink-0"
          >
            {{ inst.label || `Pay ${idx + 1}` }}
          </span>

          <input
            type="date"
            v-model="inst.due_date"
            class="flex-1 min-w-[105px] h-7 px-1.5 bg-surface-card border border-surface-border rounded-md font-mono font-bold text-[11px] text-text-primary focus:border-primary focus:outline-none cursor-pointer"
            title="تاريخ الاستحقاق"
          />

          <input
            type="number"
            step="0.01"
            min="0.01"
            v-model.number="inst.amount"
            @input="onManualAmountInput"
            class="w-24 shrink-0 h-7 px-1.5 bg-surface-card border border-surface-border rounded-md font-mono font-black text-[11px] text-left text-text-primary focus:border-primary focus:outline-none"
            placeholder="0.00"
            title="مبلغ الدفعة"
          />

          <button
            type="button"
            @click="removeInstallment(idx)"
            class="p-1 text-text-muted hover:text-danger hover:bg-danger/10 rounded transition-colors cursor-pointer shrink-0"
            title="حذف الدفعة"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      <!-- حالة الآجل المفتوح (بدون جدول أقساط) -->
      <div
        v-else
        class="p-2.5 rounded-lg bg-surface-ground/60 border border-dashed border-surface-border text-[10px] text-text-muted text-center leading-relaxed"
      >
        المتبقي (<span class="font-mono font-bold text-warning">{{
          formatCurrency(remainingAmount)
        }}</span
        >) مسجّل كآجل مفتوح؛ اختر عدد الدفعات أعلاه لجدولته.
      </div>
    </div>

    <!-- 5. شريط التحكم السفلي للبطاقة -->
    <div
      v-if="installmentsModel.length > 0"
      class="flex items-center justify-between gap-2 pt-1.5 border-t border-surface-border/70 text-[10px]"
    >
      <div class="flex items-center gap-2">
        <button
          type="button"
          @click="addInstallmentRow"
          class="px-2 py-0.5 rounded bg-surface-ground hover:bg-primary hover:text-white border border-surface-border hover:border-primary text-text-secondary font-bold transition-colors cursor-pointer"
        >
          + دفعة
        </button>

        <button
          v-if="isManuallyEdited && installmentsModel.length > 1"
          type="button"
          @click="redistributeEqually"
          class="font-bold text-primary hover:underline cursor-pointer"
        >
          توزيع بالتساوي
        </button>
      </div>

      <span class="font-mono text-text-secondary">
        المجدول:
        <strong class="font-black" :class="isBalanced ? 'text-success' : 'text-danger'">
          {{ formatCurrency(scheduledTotal) }}
        </strong>
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { formatCurrency } from '@/utils/formatters'

const installmentsModel = defineModel({ type: Array, default: () => [] })

const props = defineProps({
  remainingAmount: { type: Number, required: true },
  invoiceDate: { type: String, default: '' },
  defaultIntervalDays: { type: Number, default: 7 },
  validationErrors: { type: Object, default: () => null },
})

const roundMoney = (val) => {
  const num = Number(val)
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0
}

const addDaysToIsoDate = (baseDateStr, daysToAdd) => {
  const cleanBase =
    baseDateStr && /^\d{4}-\d{2}-\d{2}/.test(baseDateStr)
      ? baseDateStr.substring(0, 10)
      : new Date().toISOString().substring(0, 10)

  const [y, m, d] = cleanBase.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + Number(daysToAdd || 0))
  return dt.toISOString().substring(0, 10)
}

const intervalDays = ref(props.defaultIntervalDays > 0 ? props.defaultIntervalDays : 7)
const firstDueDate = ref(addDaysToIsoDate(props.invoiceDate, intervalDays.value))
const customCount = ref(null)
const isManuallyEdited = ref(false)
const hasCustomFirstDate = ref(false)

watch(
  () => props.defaultIntervalDays,
  (newDays) => {
    if (newDays > 0 && installmentsModel.value.length === 0) {
      intervalDays.value = newDays
      if (!hasCustomFirstDate.value) {
        firstDueDate.value = addDaysToIsoDate(props.invoiceDate, intervalDays.value)
      }
    }
  },
)

watch(
  () => props.invoiceDate,
  (newInvoiceDate) => {
    if (!hasCustomFirstDate.value && installmentsModel.value.length === 0) {
      firstDueDate.value = addDaysToIsoDate(newInvoiceDate, intervalDays.value)
    }
  },
)

const scheduledTotal = computed(() => {
  const sum = installmentsModel.value.reduce((acc, row) => acc + roundMoney(row.amount), 0)
  return roundMoney(sum)
})

const differenceAmount = computed(() => {
  return roundMoney(roundMoney(props.remainingAmount) - scheduledTotal.value)
})

const isBalanced = computed(() => {
  return Math.abs(differenceAmount.value) <= 0.01
})

const presetButtonClass = (count) => {
  const isActive =
    count === 0
      ? installmentsModel.value.length === 0
      : installmentsModel.value.length === count && !isManuallyEdited.value

  return [
    'h-7 px-2 rounded-lg border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap',
    isActive
      ? 'border-primary bg-primary text-white shadow-2xs'
      : 'border-surface-border bg-surface-ground text-text-secondary hover:bg-surface-card hover:border-primary/50 hover:text-primary',
  ]
}

const buildAmountsArray = (total, count) => {
  const cleanTotal = roundMoney(total)
  if (count <= 0 || cleanTotal <= 0) return []
  if (count === 1) return [cleanTotal]

  const baseShare = Math.floor((cleanTotal / count) * 100) / 100
  const amounts = []
  let accumulated = 0

  for (let i = 0; i < count; i++) {
    if (i === count - 1) {
      amounts.push(roundMoney(cleanTotal - accumulated))
    } else {
      amounts.push(baseShare)
      accumulated = roundMoney(accumulated + baseShare)
    }
  }

  return amounts
}

const clearSchedule = () => {
  installmentsModel.value = []
  isManuallyEdited.value = false
}

const generateSchedule = (count) => {
  const n = Math.max(1, Math.min(60, Math.trunc(Number(count) || 1)))
  const total = roundMoney(props.remainingAmount)
  if (total <= 0) {
    clearSchedule()
    return
  }

  const startStr = firstDueDate.value || addDaysToIsoDate(props.invoiceDate, intervalDays.value)
  const amounts = buildAmountsArray(total, n)

  installmentsModel.value = amounts.map((amt, idx) => ({
    installment_number: idx + 1,
    label: `Pay ${idx + 1}`,
    due_date: addDaysToIsoDate(startStr, idx * intervalDays.value),
    amount: amt,
    notes: '',
  }))

  isManuallyEdited.value = false
}

const applyCustomCount = () => {
  if (!customCount.value || customCount.value < 1) return
  generateSchedule(customCount.value)
}

const handleScheduleParamsChange = () => {
  hasCustomFirstDate.value = true
  if (installmentsModel.value.length > 0) {
    const startStr = firstDueDate.value || addDaysToIsoDate(props.invoiceDate, intervalDays.value)
    installmentsModel.value.forEach((row, idx) => {
      row.due_date = addDaysToIsoDate(startStr, idx * intervalDays.value)
    })
  }
}

const onManualAmountInput = () => {
  isManuallyEdited.value = true
}

const redistributeEqually = () => {
  const count = installmentsModel.value.length
  if (count === 0) return
  const amounts = buildAmountsArray(props.remainingAmount, count)
  installmentsModel.value.forEach((row, idx) => {
    row.amount = amounts[idx] ?? 0
    row.label = `Pay ${idx + 1}`
  })
  isManuallyEdited.value = false
}

const adjustDifferenceOnLastInstallment = () => {
  const count = installmentsModel.value.length
  if (count === 0) return
  const lastRow = installmentsModel.value[count - 1]
  const adjusted = roundMoney(roundMoney(lastRow.amount) + differenceAmount.value)
  if (adjusted > 0) {
    lastRow.amount = adjusted
  } else {
    redistributeEqually()
  }
}

const addInstallmentRow = () => {
  const count = installmentsModel.value.length
  const nextSeq = count + 1
  const prevDate =
    count > 0
      ? installmentsModel.value[count - 1].due_date
      : firstDueDate.value || addDaysToIsoDate(props.invoiceDate, intervalDays.value)

  const newDueDate = count > 0 ? addDaysToIsoDate(prevDate, intervalDays.value) : prevDate
  const suggestedAmount = differenceAmount.value > 0 ? differenceAmount.value : 0

  installmentsModel.value.push({
    installment_number: nextSeq,
    label: `Pay ${nextSeq}`,
    due_date: newDueDate,
    amount: suggestedAmount,
    notes: '',
  })
  isManuallyEdited.value = true
}

const removeInstallment = (index) => {
  installmentsModel.value.splice(index, 1)
  installmentsModel.value.forEach((row, idx) => {
    row.installment_number = idx + 1
    row.label = `Pay ${idx + 1}`
  })
  if (installmentsModel.value.length === 0) {
    isManuallyEdited.value = false
  }
}

watch(
  () => props.remainingAmount,
  (newRemaining) => {
    const cleanRemaining = roundMoney(newRemaining)
    if (cleanRemaining <= 0) {
      if (installmentsModel.value.length > 0) {
        clearSchedule()
      }
      return
    }

    if (installmentsModel.value.length > 0 && !isManuallyEdited.value) {
      const amounts = buildAmountsArray(cleanRemaining, installmentsModel.value.length)
      installmentsModel.value.forEach((row, idx) => {
        row.amount = amounts[idx] ?? 0
      })
    }
  },
)

const getFieldError = (path) => {
  if (!props.validationErrors) return null
  return props.validationErrors[path]?.[0] || null
}
</script>
