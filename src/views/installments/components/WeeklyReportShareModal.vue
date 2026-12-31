<!--src/views/installments/components/WeeklyReportShareModal.vue-->
<template>
  <div
    v-if="modelValue"
    class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    dir="rtl"
    @click.self="closeModal"
  >
    <div
      class="relative w-full max-w-md bg-surface-section rounded-2xl border border-surface-border border-t-4 border-t-primary shadow-2xl overflow-hidden text-right font-sans animate-scale-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-report-share-title"
    >
      <!-- الترويسة -->
      <div
        class="px-4 sm:px-5 py-3 bg-surface-header border-b border-surface-border flex items-center justify-between"
      >
        <div class="flex items-center gap-2.5">
          <span class="w-2.5 h-5 rounded-full inline-block shrink-0 bg-primary"></span>
          <h2
            id="weekly-report-share-title"
            class="text-sm sm:text-base font-black text-text-primary"
          >
            تقرير الأقساط الأسبوعي PDF
          </h2>
        </div>

        <button
          type="button"
          @click="closeModal"
          class="p-1.5 text-text-muted hover:text-text-primary hover:bg-surface-card/80 rounded-lg transition-colors cursor-pointer"
          title="إغلاق (Esc)"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2.2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <!-- حالة تجهيز الملف -->
      <div v-if="loading" class="p-8 text-center space-y-2">
        <div
          class="inline-block animate-spin w-7 h-7 border-3 border-primary border-t-transparent rounded-full"
        ></div>
        <p class="text-xs font-bold text-text-muted">جارٍ تجهيز التقرير...</p>
      </div>

      <!-- حالة الفشل -->
      <div v-else-if="errorMessage" class="p-4 sm:p-5 space-y-3">
        <p
          class="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs font-bold"
        >
          {{ errorMessage }}
        </p>
        <button
          type="button"
          @click="prepareReport"
          class="w-full h-10 rounded-xl bg-surface-card hover:bg-surface-ground border border-surface-border text-text-primary text-xs font-black transition-colors cursor-pointer"
        >
          إعادة المحاولة
        </button>
      </div>

      <!-- الملف جاهز -->
      <div v-else-if="reportFile" class="p-4 sm:p-5 space-y-3">
        <div
          class="p-3 rounded-xl bg-surface-ground/75 border border-surface-border/90 shadow-inner text-xs"
        >
          <span class="font-bold text-text-primary block break-words">{{ reportFile.name }}</span>
          <span class="text-[11px] text-text-muted block mt-1">
            يشمل كل العملاء الذين عليهم أقساط مفتوحة، دون التأثر بالبحث أو التبويب الحالي.
          </span>
        </div>

        <button
          type="button"
          @click="sendToWhatsApp"
          class="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
        >
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path
              d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.771.82 2.791.82 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.586-5.766-5.768-5.766zm9.969 5.766c0 5.518-4.482 10-10 10-1.705 0-3.32-.428-4.743-1.185l-5.257 1.376 1.4-5.122c-.832-1.482-1.3-3.195-1.3-5.011 0-5.518 4.482-10 10-10 5.518 0 10 4.482 10 10z"
            />
          </svg>
          <span>إرسال واتساب</span>
        </button>
        <p class="text-[11px] text-text-muted text-center leading-relaxed">
          {{
            canShareFile
              ? 'اختر واتساب من القائمة، ثم الشخص أو المجموعة.'
              : 'سيُحفظ الملف ويُفتح واتساب ويب. افتح المحادثة ثم اسحب الملف إليها.'
          }}
        </p>

        <div class="grid grid-cols-2 gap-2 pt-3 border-t border-surface-border">
          <button
            type="button"
            @click="saveReport"
            class="h-10 rounded-xl bg-surface-card hover:bg-surface-ground border border-surface-border text-text-primary text-xs font-black transition-colors cursor-pointer"
          >
            حفظ في الجهاز
          </button>
          <button
            type="button"
            @click="viewReport"
            class="h-10 rounded-xl bg-surface-card hover:bg-surface-ground border border-surface-border text-text-primary text-xs font-black transition-colors cursor-pointer"
          >
            عرض وطباعة
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useToast } from 'vue-toastification'
import installmentService from '@/services/installmentService'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  reportDate: { type: String, default: null },
})

const emit = defineEmits(['update:modelValue'])

const toast = useToast()

const loading = ref(false)
const errorMessage = ref(null)
const reportFile = ref(null)
const canShareFile = ref(false)

let reportUrl = null
let requestId = 0

const releaseReport = () => {
  if (reportUrl) URL.revokeObjectURL(reportUrl)
  reportUrl = null
  reportFile.value = null
}

// رسالة الخطأ تصل كملف أيضاً لأن الطلب من نوع blob، فتُقرأ كنص أولاً
const readErrorMessage = async (error) => {
  const fallback = 'تعذر تجهيز التقرير. تحقق من الاتصال ثم أعد المحاولة.'
  try {
    return JSON.parse(await error.response.data.text()).message || fallback
  } catch {
    return fallback
  }
}

const prepareReport = async () => {
  const currentRequest = ++requestId
  releaseReport()
  errorMessage.value = null
  loading.value = true

  try {
    const response = await installmentService.getWeeklyDebtReportPdf()
    if (currentRequest !== requestId) return

    const fileName = `تقرير الأقساط الأسبوعي${props.reportDate ? ` ${props.reportDate}` : ''}.pdf`
    const file = new File([response.data], fileName, { type: 'application/pdf' })

    reportUrl = URL.createObjectURL(file)
    // قائمة المشاركة للأجهزة اللمسية فقط، فهي على الكمبيوتر لا تضمن ظهور واتساب
    canShareFile.value =
      window.matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [file] })
    reportFile.value = file
  } catch (error) {
    if (currentRequest !== requestId) return
    console.error(error)
    const message = await readErrorMessage(error)
    if (currentRequest === requestId) errorMessage.value = message
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

const saveReport = () => {
  const link = document.createElement('a')
  link.href = reportUrl
  link.download = reportFile.value.name
  document.body.appendChild(link)
  link.click()
  link.remove()
}

const viewReport = () => {
  window.open(reportUrl, '_blank')
}

const sendToWhatsApp = async () => {
  if (canShareFile.value) {
    try {
      await navigator.share({ files: [reportFile.value], title: 'تقرير الأقساط الأسبوعي' })
    } catch (error) {
      // إغلاق قائمة المشاركة اختيار من المستخدم وليس خطأ
      if (error?.name === 'AbortError') return
      saveReport()
      toast.info('تعذر فتح قائمة المشاركة، فحُفظ الملف في الجهاز لإرفاقه من واتساب.')
    }
    return
  }

  saveReport()
  window.open('https://web.whatsapp.com/', '_blank')
  toast.info('حُفظ التقرير في التنزيلات. اسحبه إلى محادثة واتساب لإرساله.')
}

const closeModal = () => {
  emit('update:modelValue', false)
}

const handleKeydown = (event) => {
  if (event.key === 'Escape' && props.modelValue) closeModal()
}

// يُجهَّز الملف مع كل فتح حتى يعكس آخر التحصيلات، ويُلغى أثر الطلب السابق عند الإغلاق
watch(
  () => props.modelValue,
  (isOpen) => {
    if (isOpen) {
      prepareReport()
    } else {
      requestId++
      loading.value = false
    }
  },
)

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  requestId++
  releaseReport()
})
</script>

<style scoped>
@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.animate-scale-in {
  animation: scaleIn 0.15s ease-out forwards;
}
</style>
