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
      @edit-fiscal-year="openFiscalYearModal"
      @delete-fiscal-year="openDeleteDialog"
      @close-fiscal-year="openCloseDialog"
      @reopen-fiscal-year="openReopenDialog"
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

    <AppConfirmDialog
      v-model="isCloseDialogOpen"
      title="تأكيد إغلاق السنة المالية"
      :message="`هل أنت متأكد من إغلاق '${targetFiscalYear?.name}'؟ سيقوم النظام بتوليد قيد إقفال سنوي لتصفير حسابات الإيرادات والمصروفات وبنود المصروفات وترحيل صافي الربح/الخسارة إلى الأرباح المبقاة (2203)، ومنع إنشاء أو تعديل أو حذف أي حركة ضمن فترتها (${targetFiscalYear?.start_date} إلى ${targetFiscalYear?.end_date}).`"
      @confirmed="confirmCloseFiscalYear"
    />

    <AppConfirmDialog
      v-model="isReopenDialogOpen"
      title="تأكيد إعادة فتح السنة المالية"
      :message="`هل أنت متأكد من إعادة فتح '${targetFiscalYear?.name}'؟ سيُسمح مجدداً بإجراء القيود والتعديلات ضمن فترتها.`"
      @confirmed="confirmReopenFiscalYear"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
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

const fiscalYearStore = useFiscalYearStore()
const authStore = useAuthStore()
const { fiscalYears, loading, saving, actionLoadingId, validationErrors } =
  storeToRefs(fiscalYearStore)
const toast = useToast()

const searchQuery = ref('')
const statusFilter = ref('')

const openYears = computed(() =>
  [...fiscalYears.value]
    .filter((fy) => fy.status === 'open')
    .sort((a, b) => String(a.start_date).localeCompare(String(b.start_date))),
)

const oldestOpenYear = computed(() => openYears.value[0] || null)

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

const openDeleteDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isDeleteDialogOpen.value = true
}

const openCloseDialog = (fiscalYear) => {
  targetFiscalYear.value = fiscalYear
  isCloseDialogOpen.value = true
}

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
  try {
    await fiscalYearStore.closeFiscalYear(targetFiscalYear.value.id)
    toast.success(`تم إغلاق '${targetFiscalYear.value.name}' بنجاح.`)
    await loadFiscalYears()
  } catch (error) {
    toast.error(
      fiscalYearStore.error ||
        error.response?.data?.message ||
        'تعذر إغلاق السنة المالية.',
    )
  } finally {
    isCloseDialogOpen.value = false
    targetFiscalYear.value = null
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
