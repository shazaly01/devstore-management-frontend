<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center mb-6">
      <div>
        <h1 class="text-2xl font-black text-text-primary">دفتر القيود اليومية العامة</h1>
        <p class="text-xs text-text-secondary mt-1">
          مراقبة وتتبع حركة السندات المالية وقيد اليومية العام والتأكد من اتزان الحركات في شجرة
          الحسابات.
        </p>
      </div>
      <AppButton type="button" @click="goToCreatePage"> إنشاء قيد مالي جديد </AppButton>
    </div>

    <JournalEntryFilters
      v-model:searchQuery="searchQuery"
      v-model:typeFilter="typeFilter"
      v-model:fromDate="fromDate"
      v-model:toDate="toDate"
      v-model:fiscalYearFilter="fiscalYearFilter"
      v-model:costCenterFilter="costCenterFilter"
      :fiscal-years="fiscalYears"
      @update:searchQuery="onSearch"
      @update:typeFilter="handlePageChange(1)"
      @update:fromDate="handlePageChange(1)"
      @update:toDate="handlePageChange(1)"
      @update:fiscalYearFilter="handlePageChange(1)"
      @update:costCenterFilter="handlePageChange(1)"
    />

    <!-- بطاقات مجاميع دفتر اليومية للفترة المحددة -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4 text-right" dir="rtl">
      <AppCard class="p-4 border-r-4 border-r-primary bg-surface-section shadow-sm">
        <div class="text-[10px] text-text-muted font-bold uppercase mb-1">عدد القيود المطابقة</div>
        <div class="text-xl font-black text-text-primary font-mono">
          {{ totals.entries_count ?? 0 }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-success bg-surface-section shadow-sm">
        <div class="text-[10px] text-success font-bold uppercase mb-1">إجمالي المدين للفترة</div>
        <div class="text-xl font-black text-success font-mono">
          {{ formatCurrency(totals.total_debit ?? 0) }}
        </div>
      </AppCard>

      <AppCard class="p-4 border-r-4 border-r-danger bg-surface-section shadow-sm">
        <div class="text-[10px] text-danger font-bold uppercase mb-1">إجمالي الدائن للفترة</div>
        <div class="text-xl font-black text-danger font-mono">
          {{ formatCurrency(totals.total_credit ?? 0) }}
        </div>
      </AppCard>

      <AppCard
        class="p-4 border-r-4 bg-surface-section shadow-sm"
        :class="totals.is_balanced ? 'border-r-success' : 'border-r-danger'"
      >
        <div
          class="text-[10px] font-bold uppercase mb-1"
          :class="totals.is_balanced ? 'text-success' : 'text-danger'"
        >
          توازن دفتر اليومية
        </div>
        <div
          class="text-lg font-black"
          :class="totals.is_balanced ? 'text-success' : 'text-danger'"
        >
          {{ totals.is_balanced ? 'متوازن تماماً ✓' : 'يوجد فارق' }}
        </div>
      </AppCard>
    </div>

    <JournalEntryTable
      :journal-entries="journalEntries"
      :pagination="pagination"
      :loading="loading"
      @page-change="handlePageChange"
      @edit-journal-entry="goToEditPage"
      @delete-journal-entry="openDeleteDialog"
      @row-clicked="goToEditPage"
    />

    <AppConfirmDialog
      v-model="isDeleteDialogOpen"
      title="تأكيد إلغاء وعكس السند المالي"
      :message="`هل أنت متأكد تماماً من رغبتك في حذف وإلغاء حركات السند المالي رقم '#${entryToDelete?.entry_number}'؟ سيترتب على هذا الإجراء تراجع فوري وعكس كامل الحركات المؤثرة على أرصدة الحسابات الفرعية المعنية في دفتر الأستاذ.`"
      @confirmed="deleteSelectedEntry"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useJournalEntryStore } from '@/stores/journalEntryStore'
import { useFiscalYearStore } from '@/stores/fiscalYearStore'
import { useAuthStore } from '@/stores/authStore'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toastification'

// استيراد المكونات الفرعية التخصصية وأدوات الـ UI المحايدة
import { formatCurrency } from '@/utils/formatters'
import AppButton from '@/components/ui/AppButton.vue'
import AppCard from '@/components/ui/AppCard.vue'
import JournalEntryFilters from './components/JournalEntryFilters.vue'
import JournalEntryTable from './components/JournalEntryTable.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'

const router = useRouter()
const toast = useToast()

const journalEntryStore = useJournalEntryStore()
const fiscalYearStore = useFiscalYearStore()
const authStore = useAuthStore()
const { journalEntries, loading, pagination, totals } = storeToRefs(journalEntryStore)
const { fiscalYears } = storeToRefs(fiscalYearStore)

// متغيرات الفلترة والبحث المحلية
const searchQuery = ref('')
const typeFilter = ref('')
const fromDate = ref('')
const toDate = ref('')
const fiscalYearFilter = ref('')
const costCenterFilter = ref('')
let searchTimeout = null

// محرك الفلترة النصية مع آلية الـ Debounce لنصف ثانية لحماية الخادم
const onSearch = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    handlePageChange(1)
  }, 500)
}

// دالة تجميع الفلاتر وطلب جلب البيانات المحدثة من السيرفر بالتوافق مع الستور
const handlePageChange = (page = 1) => {
  const filters = {}
  if (searchQuery.value) filters.search = searchQuery.value
  if (typeFilter.value) filters.type = typeFilter.value
  if (fromDate.value) filters.from_date = fromDate.value
  if (toDate.value) filters.to_date = toDate.value
  if (fiscalYearFilter.value) filters.fiscal_year_id = fiscalYearFilter.value
  if (costCenterFilter.value) filters.cost_center_id = costCenterFilter.value

  journalEntryStore.fetchJournalEntries(page, filters).catch(() => {
    toast.error('فشل النظام في جلب مستندات القيود المالية المحدثة من الخادم.')
  })
}

// تحميل الصفحة الأولى فور شحن وتغذية المكون برمجياً
onMounted(() => {
  handlePageChange(1)
  if (authStore.can('fiscal_year.view')) {
    fiscalYearStore.fetchFiscalYears().catch(() => {})
  }
})

// --- محرك التوجيه البرمجي للشاشات الكاملة ---
const goToCreatePage = () => {
  router.push('/app/journal-entries/create')
}

const goToEditPage = (entry) => {
  if (entry?.type === 'closing') {
    toast.info('قيد الإقفال السنوي تلقائي ولا يُعدّل يدوياً؛ لإلغائه أعد فتح السنة المالية.')
    return
  }
  router.push(`/app/journal-entries/${entry.id}/edit`)
}

// --- معالجة عمليات الحذف والاستبعاد الصارم وعكس الأثر المالي ---
const isDeleteDialogOpen = ref(false)
const entryToDelete = ref(null)

const openDeleteDialog = (entry) => {
  entryToDelete.value = entry
  isDeleteDialogOpen.value = true
}

const deleteSelectedEntry = async () => {
  if (entryToDelete.value) {
    try {
      await journalEntryStore.deleteJournalEntry(entryToDelete.value.id)
      toast.success(
        `تم حذف السند المالي رقم '#${entryToDelete.value.entry_number}' وعكس حركاته الدفترية بنجاح.`,
      )

      // التحقق من سلامة مؤشر الترقيم التلقائي بعد الحذف مباشرة
      if (journalEntries.value.length === 1 && pagination.value?.current_page > 1) {
        await handlePageChange(pagination.value.current_page - 1)
      } else {
        await handlePageChange(pagination.value?.current_page || 1)
      }
    } catch (error) {
      const errorMessage =
        journalEntryStore.error ||
        error.response?.data?.message ||
        'فشلت عملية إلغاء وحذف السند المالي من النظام.'
      toast.error(errorMessage)
    } finally {
      isDeleteDialogOpen.value = false
      entryToDelete.value = null
    }
  }
}
</script>
