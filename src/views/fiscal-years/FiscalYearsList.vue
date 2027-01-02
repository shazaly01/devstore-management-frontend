<!--src/views/fiscal-years/FiscalYearsList.vue-->
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-bold text-text-primary">إدارة السنوات المالية</h1>
        <p class="text-xs text-text-muted mt-1">
          تحديد الفترات المحاسبية والتحكم في فتح وإغلاق السنوات المالية لحماية القيود والفواتير.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <AppButton
          v-if="authStore.can('fiscal_year.update') && oldestOpenYear"
          variant="warning"
          :disabled="actionLoadingId === oldestOpenYear.id"
          @click="openCloseDialog(oldestOpenYear)"
        >
          <LockClosedIcon class="w-4 h-4 ml-1.5" />
          إقفال {{ oldestOpenYear.name }}
        </AppButton>
        <AppButton v-if="authStore.can('fiscal_year.create')" @click="openNewYearModal()">
          <PlusIcon class="w-4 h-4 ml-1.5" />
          فتح سنة مالية جديدة
        </AppButton>
      </div>
    </div>

    <!-- بطاقة حالة السنوات المالية النشطة وتنبيه التداخل (الخيار ب) -->
    <AppCard v-if="!loading && fiscalYears.length > 0" class="mb-6">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4" dir="rtl">
        <div class="flex items-start gap-3">
          <div
            class="p-2.5 rounded-xl border"
            :class="
              openYears.length > 0
                ? 'bg-success/10 border-success/30 text-success'
                : 'bg-warning/10 border-warning/30 text-warning'
            "
          >
            <CalendarDaysIcon class="w-5 h-5" />
          </div>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-bold text-text-primary">
                {{
                  openYears.length > 0
                    ? `السنوات المفتوحة حالياً (${openYears.length}):`
                    : 'لا توجد سنة مالية مفتوحة حالياً'
                }}
              </span>
              <AppBadge
                v-for="fy in openYears"
                :key="fy.id"
                variant="success"
                size="sm"
                pill
                dot
              >
                {{ fy.name }} ({{ fy.start_date }} ← {{ fy.end_date }})
              </AppBadge>
            </div>
            <p
              v-if="openYears.length > 1"
              class="text-xs font-semibold text-warning mt-1.5"
            >
              تنبيه: توجد أكثر من سنة مالية مفتوحة في نفس الوقت. يُنصح بإقفال ({{
                oldestOpenYear?.name
              }}) فور الانتهاء من جردها ومراجعة قيودها.
            </p>
            <p v-else-if="openYears.length === 0" class="text-xs text-text-muted mt-1">
              جميع السنوات المسجلة مغلقة؛ يمكنك فتح سنة مالية جديدة للبدء بتسجيل العمليات.
            </p>
            <div
              v-if="upcomingMissingYearInfo"
              class="mt-2.5 pt-2.5 border-t border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <p class="text-xs font-semibold text-warning">
                {{ upcomingMissingYearInfo.message }}
              </p>
              <AppButton
                v-if="authStore.can('fiscal_year.create')"
                variant="secondary"
                size="sm"
                class="shrink-0 self-start sm:self-center"
                @click="openNewYearFromStartDate(upcomingMissingYearInfo.nextDayStr)"
              >
                <PlusIcon class="w-4 h-4 ml-1.5" />
                فتح سنة {{ upcomingMissingYearInfo.nextYear }}
              </AppButton>
            </div>
          </div>
        </div>
      </div>
    </AppCard>

    <FiscalYearsFilter v-model:searchQuery="searchQuery" v-model:statusFilter="statusFilter" />

    <FiscalYearsTable
      :fiscal-years="filteredFiscalYears"
      :loading="loading"
      :action-loading-id="actionLoadingId"
      :latest-closed-start-date="latestClosedStartDate"
      :can-view-report="canViewReport"
      @edit-fiscal-year="openFiscalYearModal"
      @delete-fiscal-year="openDeleteDialog"
      @close-fiscal-year="openCloseDialog"
      @reopen-fiscal-year="openReopenDialog"
      @view-report="openReport"
      @row-clicked="openFiscalYearModal"
    />

    <FiscalYearModal
      v-if="isModalOpen"
      v-model="isModalOpen"
      :fiscal-year="selectedFiscalYear"
      :is-saving="saving"
      :validation-errors="validationErrors"
      @save="handleSaveFiscalYear"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد حذف السنة المالية"
      :message="`هل أنت متأكد من رغبتك في حذف '${targetFiscalYear?.name}'؟ لا يمكن حذف السنوات المغلقة أو المرتبطة بقيود محاسبية.`"
      @confirmed="confirmDeleteFiscalYear"
    />

    <FiscalYearClosePreviewModal
      v-model="isCloseDialogOpen"
      :fiscal-year="targetFiscalYear"
      :preview="closingPreview"
      :loading="closingPreviewLoading"
      :error="closingPreviewError"
      :is-closing="actionLoadingId === targetFiscalYear?.id"
      :can-create-fiscal-year="authStore.can('fiscal_year.create')"
      @confirmed="confirmCloseFiscalYear"
      @retry="retryClosingPreview"
      @create-next-year="handleCreateNextYearFromPreview"
    />

    <FiscalYearReportModal v-model="isReportOpen" :fiscal-year="reportFiscalYear" />

    <AppConfirmDialog
      v-model="isReopenDialogOpen"
      title="تأكيد إعادة فتح السنة المالية"
      :message="`هل أنت متأكد من إعادة فتح '${targetFiscalYear?.name}'؟ سيُسمح مجدداً بإجراء القيود والتعديلات ضمن فترتها.`"
      @confirmed="confirmReopenFiscalYear"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useFiscalYearStore } from '@/stores/fiscalYearStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

import { CalendarDaysIcon, LockClosedIcon, PlusIcon } from '@heroicons/vue/24/outline'

import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import FiscalYearsFilter from './FiscalYearsFilter.vue'
import FiscalYearsTable from './FiscalYearsTable.vue'
import FiscalYearModal from './FiscalYearModal.vue'
import FiscalYearClosePreviewModal from './FiscalYearClosePreviewModal.vue'
import FiscalYearReportModal from './FiscalYearReportModal.vue'

const fiscalYearStore = useFiscalYearStore()
const authStore = useAuthStore()
const {
  fiscalYears,
  loading,
  saving,
  actionLoadingId,
  closingPreview,
  closingPreviewLoading,
  closingPreviewError,
  validationErrors,
} = storeToRefs(fiscalYearStore)
const toast = useToast()

const searchQuery = ref('')
const statusFilter = ref('')

const openYears = computed(() =>
  [...fiscalYears.value]
    .filter((fy) => fy.status === 'open')
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date))),
)

const oldestOpenYear = computed(() => openYears.value[0] || null)

const latestOpenYear = computed(() =>
  openYears.value.length > 0 ? openYears.value[openYears.value.length - 1] : null,
)

const addOneDayToDateString = (dateStr) => {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  if (!y || !m || !d) return ''
  const next = new Date(Date.UTC(y, m - 1, d + 1))
  return next.toISOString().slice(0, 10)
}

const daysBetweenTodayAnd = (dateStr) => {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  if (!y || !m || !d) return null
  const now = new Date()
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const targetUtc = Date.UTC(y, m - 1, d)
  return Math.round((targetUtc - todayUtc) / 86400000)
}

const upcomingMissingYearInfo = computed(() => {
  const latest = latestOpenYear.value
  if (!latest?.end_date) return null

  const nextDayStr = addOneDayToDateString(latest.end_date)
  if (!nextDayStr) return null

  const hasCoveringYear = fiscalYears.value.some(
    (fy) =>
      fy.start_date &&
      fy.end_date &&
      String(fy.start_date) <= nextDayStr &&
      String(fy.end_date) >= nextDayStr,
  )
  if (hasCoveringYear) return null

  const daysRemaining = daysBetweenTodayAnd(latest.end_date)
  if (daysRemaining === null || daysRemaining > 15) return null

  const nextYear = nextDayStr.slice(0, 4)
  let message
  if (daysRemaining < 0) {
    message = `انتهت السنة المالية (${latest.name}) منذ ${Math.abs(daysRemaining)} يوم ولم تُنشأ سنة مالية تغطي (${nextDayStr}) بعد.`
  } else if (daysRemaining === 0) {
    message = `تنتهي السنة المالية (${latest.name}) اليوم (${latest.end_date}) ولم تُنشأ سنة مالية تغطي (${nextDayStr}) بعد.`
  } else {
    message = `تنبيه: تنتهي السنة المالية (${latest.name}) خلال ${daysRemaining} يوم (${latest.end_date}) ولم تُنشأ سنة مالية تغطي (${nextDayStr}) بعد.`
  }

  return {
    yearName: latest.name,
    endDate: latest.end_date,
    nextDayStr,
    nextYear,
    daysRemaining,
    message,
  }
})

const latestClosedStartDate = computed(() => {
  const closedDates = fiscalYears.value
    .filter((fy) => fy.status === 'closed' && fy.start_date)
    .map((fy) => String(fy.start_date))
    .sort()
  return closedDates.length > 0 ? closedDates[closedDates.length - 1] : null
})

const filteredFiscalYears = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const status = statusFilter.value

  return fiscalYears.value.filter((fy) => {
    const matchesStatus = !status || fy.status === status
    const matchesSearch =
      !q ||
      (fy.name && fy.name.toLowerCase().includes(q)) ||
      (fy.notes && fy.notes.toLowerCase().includes(q))

    return matchesStatus && matchesSearch
  })
})

const loadFiscalYears = async () => {
  try {
    await fiscalYearStore.fetchFiscalYears()
  } catch {
    toast.error(fiscalYearStore.error || 'حدث خطأ أثناء جلب السنوات المالية.')
  }
}

onMounted(() => {
  loadFiscalYears()
})

// --- مودال الإضافة والتعديل ---
const isModalOpen = ref(false)
const selectedFiscalYear = ref(null)

const openFiscalYearModal = (fiscalYear = null) => {
  if (fiscalYear && fiscalYear.id && !authStore.can('fiscal_year.update')) {
    toast.error('عذراً، لا تمتلك الصلاحية الكافية لتعديل السنة المالية.')
    return
  }

  fiscalYearStore.clearErrors()
  selectedFiscalYear.value = fiscalYear ? { ...fiscalYear } : null
  isModalOpen.value = true
}

const openNewYearFromStartDate = (startDateStr) => {
  const targetYear = String(startDateStr || '').slice(0, 4) || String(new Date().getFullYear())
  openFiscalYearModal({
    name: `السنة المالية ${targetYear}`,
    start_date: startDateStr || `${targetYear}-01-01`,
    end_date: `${targetYear}-12-31`,
    notes: '',
  })
}

const openNewYearModal = () => {
  const years = fiscalYears.value
    .map((fy) => parseInt(String(fy.end_date || '').slice(0, 4), 10))
    .filter((y) => !Number.isNaN(y))

  const nextYear = years.length > 0 ? Math.max(...years) + 1 : new Date().getFullYear()
  openFiscalYearModal({
    name: `السنة المالية ${nextYear}`,
    start_date: `${nextYear}-01-01`,
    end_date: `${nextYear}-12-31`,
    notes: '',
  })
}

const handleSaveFiscalYear = async (formData) => {
  try {
    if (formData.id) {
      await fiscalYearStore.updateFiscalYear(formData.id, formData)
      toast.success(`تم تحديث السنة المالية '${formData.name}' بنجاح.`)
    } else {
      await fiscalYearStore.createFiscalYear(formData)
      toast.success(`تم إنشاء السنة المالية '${formData.name}' وربط قيودها بنجاح.`)
    }
    await loadFiscalYears()
    isModalOpen.value = false
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر حفظ السنة المالية، يرجى مراجعة البيانات المدخلة.',
    )
  }
}

// --- تأكيدات الحذف والإغلاق وإعادة الفتح ---
const isDeleteDialogOpen = ref(false)
const isCloseDialogOpen = ref(false)
const isReopenDialogOpen = ref(false)
const targetFiscalYear = ref(null)

// --- ملخص السنة المغلقة (على مستوى الشركة كلها فلا يُعرض للمستخدم المقيّد بفرع) ---
const isReportOpen = ref(false)
const reportFiscalYear = ref(null)
const canViewReport = computed(
  () => !authStore.isBranchLocked && authStore.can('report.income_statement'),
)

const openReport = (fiscalYear) => {
  reportFiscalYear.value = fiscalYear
  isReportOpen.value = true
}

const openDeleteDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isDeleteDialogOpen.value = true
}

const openCloseDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isCloseDialogOpen.value = true
  fiscalYearStore.fetchClosingPreview(fiscalYear.id).catch(() => {})
}

const retryClosingPreview = () => {
  if (!targetFiscalYear.value) return
  fiscalYearStore.fetchClosingPreview(targetFiscalYear.value.id).catch(() => {})
}

const handleCreateNextYearFromPreview = (nextDayDate) => {
  isCloseDialogOpen.value = false
  openNewYearFromStartDate(nextDayDate)
}

watch(isCloseDialogOpen, (isOpen) => {
  if (!isOpen) {
    fiscalYearStore.clearClosingPreview()
    targetFiscalYear.value = null
  }
})

const openReopenDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isReopenDialogOpen.value = true
}

const confirmDeleteFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  try {
    await fiscalYearStore.deleteFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم حذف السنة المالية '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر حذف السنة المالية.',
    )
  } finally {
    isDeleteDialogOpen.value = false
    targetFiscalYear.value = null
  }
}

const confirmCloseFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  const closingId = targetFiscalYear.value.id
  const closingName = targetFiscalYear.value.name
  try {
    const result = await fiscalYearStore.closeFiscalYear(closingId)
    toast.success(result?.message || `تم إغلاق '${closingName}' بنجاح.`)
    isCloseDialogOpen.value = false
    await loadFiscalYears()
    if (canViewReport.value && result?.data) openReport(result.data)
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر إغلاق السنة المالية.',
    )
    if (isCloseDialogOpen.value && targetFiscalYear.value?.id === closingId) {
      fiscalYearStore.fetchClosingPreview(closingId).catch(() => {})
    }
  }
}

const confirmReopenFiscalYear = async () => {
  if (!targetFiscalYear.value) return
  try {
    await fiscalYearStore.reopenFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم إعادة فتح '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر إعادة فتح السنة المالية.',
    )
  } finally {
    isReopenDialogOpen.value = false
    targetFiscalYear.value = null
  }
}
</script>
