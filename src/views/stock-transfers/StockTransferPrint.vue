<!--src/views/stock-transfers/StockTransferPrint.vue-->
<template>
  <div
    class="print-page-wrapper min-h-screen bg-slate-100 text-slate-800 p-2 sm:p-4 relative flex flex-col items-center"
    dir="rtl"
  >
    <!-- شريط التحكم والتخصيص (مخفي بالكامل أثناء الطباعة) -->
    <div
      class="no-print w-full max-w-4xl bg-white rounded-xl shadow-sm border border-slate-200 p-3 mb-4 text-xs"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-2">
            <label for="transfer-print-header" class="font-bold text-slate-600 whitespace-nowrap">
              شكل الترويسة:
            </label>
            <select
              id="transfer-print-header"
              v-model="selectedHeader"
              @change="savePreferences"
              class="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 hover:bg-white text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition cursor-pointer"
            >
              <option value="side">شعار جانبي</option>
              <option value="full-logo">شعار كامل</option>
            </select>
          </div>

          <div class="flex items-center gap-2">
            <label for="transfer-print-paper" class="font-bold text-slate-600 whitespace-nowrap">
              مقاس الورق:
            </label>
            <select
              id="transfer-print-paper"
              v-model="selectedPaperSize"
              @change="savePreferences"
              class="border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 hover:bg-white text-slate-800 font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition cursor-pointer"
            >
              <option value="a4">A4 قياسي (مكتبي)</option>
              <option value="a5">A5 طولي (ورق موفر)</option>
            </select>
          </div>
        </div>

        <div class="flex items-center gap-2 mr-auto">
          <button
            type="button"
            :disabled="!isReady"
            @click="executePrint"
            class="flex items-center gap-1.5 px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-bold transition shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            <span>طباعة السند</span>
          </button>

          <button
            type="button"
            @click="closeWindow"
            class="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg font-bold transition cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>

      <!-- ارتفاع الشعار (يظهر فقط عند اختيار شعار كامل) -->
      <div
        v-if="selectedHeader === 'full-logo'"
        class="mt-2.5 flex items-center justify-between gap-3 bg-slate-50/80 px-3 py-2 rounded-lg border border-slate-200/70"
      >
        <label for="transfer-logo-height" class="font-bold text-slate-700 whitespace-nowrap">
          ارتفاع الشعار:
        </label>
        <input
          id="transfer-logo-height"
          type="range"
          v-model.number="logoHeight"
          min="50"
          max="240"
          step="5"
          @input="savePreferences"
          class="flex-1 h-1.5 bg-slate-200 rounded-lg accent-orange-600 cursor-pointer"
        />
        <span
          dir="ltr"
          class="font-mono font-bold text-[11px] text-orange-700 bg-orange-50 border border-orange-200 px-2 py-0.5 rounded-md min-w-[52px] text-center"
        >
          {{ logoHeight }}px
        </span>
      </div>
    </div>

    <!-- حالة التحميل -->
    <div
      v-if="isPreparing"
      class="flex flex-col items-center justify-center flex-1 my-20 no-print"
    >
      <div class="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-orange-500"></div>
      <p class="text-sm text-slate-600 mt-6 font-bold">جاري تحضير سند التحويل للطباعة...</p>
    </div>

    <!-- حالة الخطأ -->
    <div
      v-else-if="!isReady"
      class="p-8 text-center max-w-md mx-auto my-20 bg-white rounded-2xl shadow-lg border border-slate-200 no-print"
    >
      <p class="font-bold text-base text-slate-700 mb-4">
        {{ error || 'لم يتم العثور على سند التحويل المطلوب.' }}
      </p>
      <button
        type="button"
        @click="closeWindow"
        class="px-5 py-2 bg-slate-800 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer"
      >
        إغلاق النافذة
      </button>
    </div>

    <!-- السند المطبوع -->
    <div
      v-else
      class="transfer-sheet bg-white shadow-xl border border-slate-200 w-full"
      :class="isA5 ? 'max-w-[14.8cm] p-3' : 'max-w-[21cm] p-4'"
    >
      <div
        v-if="isDraft"
        class="mb-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 text-center text-xs font-black"
      >
        مسودة تحويل - سند غير معتمد ولم يحرّك المخزون بعد
      </div>

      <!-- الترويسة -->
      <header class="pb-2 border-b border-slate-200">
        <div class="w-full flex h-1.5 overflow-hidden rounded-t mb-2">
          <div class="w-8/12 bg-gradient-to-r from-orange-600 to-orange-500"></div>
          <div class="w-1/12 bg-amber-400"></div>
          <div class="w-3/12 bg-slate-700"></div>
        </div>

        <img
          v-if="selectedHeader === 'full-logo'"
          :src="reportLogoUrl"
          alt="ترويسة الشركة"
          :style="{ maxHeight: `${isA5 ? Math.round(logoHeight * 0.8) : logoHeight}px` }"
          class="w-full object-contain mb-2"
          onerror="this.style.display='none'"
        />

        <div class="flex justify-between items-center gap-3">
          <img
            v-if="selectedHeader === 'side'"
            :src="reportLogoUrl"
            alt="شعار الشركة"
            :class="isA5 ? 'h-16 max-w-[150px]' : 'h-24 max-w-[280px]'"
            class="w-auto object-contain flex-shrink-0"
            onerror="this.style.display='none'"
          />

          <h1
            v-if="selectedHeader === 'side' && displayCompanyName"
            :class="isA5 ? 'text-sm' : 'text-xl'"
            class="flex-1 text-center font-black text-slate-900"
          >
            {{ displayCompanyName }}
          </h1>

          <div
            class="text-xs"
            :class="
              selectedHeader === 'side'
                ? 'space-y-1 flex-shrink-0'
                : 'w-full flex flex-wrap items-center justify-between gap-2'
            "
          >
            <div
              class="bg-orange-50 px-2.5 py-0.5 rounded border-r-2 border-orange-500 font-black text-orange-600"
            >
              سند تحويل مخزني
            </div>
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-slate-500">رقم السند:</span>
              <span dir="ltr" class="font-mono font-black text-slate-900">
                {{ transfer.transfer_number || `#${transfer.id}` }}
              </span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-slate-500">التاريخ:</span>
              <span dir="ltr" class="font-mono font-bold text-slate-800">
                {{ transfer.transfer_date || '-' }}
              </span>
            </div>
            <div class="flex items-center gap-1.5">
              <span class="font-bold text-slate-500">الحالة:</span>
              <span
                class="font-bold px-1.5 py-0.5 rounded-full border text-[10px]"
                :class="
                  isDraft
                    ? 'text-amber-700 border-amber-300 bg-amber-50'
                    : 'text-emerald-700 border-emerald-300 bg-emerald-50'
                "
              >
                {{ isDraft ? 'مسودة' : 'مؤكد' }}
              </span>
            </div>
          </div>
        </div>
      </header>

      <!-- بيانات الشركة من الضبط -->
      <div
        v-if="showCompanyInfoStrip"
        class="mt-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-[10px] text-slate-600 font-bold"
      >
        <span v-if="settingStore.companyAddress">العنوان: {{ settingStore.companyAddress }}</span>
        <span v-if="companyPhonesText">
          الهاتف: <span dir="ltr" class="font-mono">{{ companyPhonesText }}</span>
        </span>
      </div>

      <!-- مسار التحويل -->
      <section
        class="my-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-slate-200 border-t-2 border-t-orange-500 text-xs"
        :class="isA5 ? 'p-2' : 'p-3'"
      >
        <div>
          <span class="text-[11px] font-bold text-slate-500">من مخزن (المُسلِّم)</span>
          <p class="font-black text-slate-900" :class="isA5 ? 'text-xs' : 'text-sm'">
            {{ transfer.from_store_name || '-' }}
          </p>
          <p v-if="transfer.from_cost_center_name" class="text-[10px] text-slate-600">
            مركز التكلفة: {{ transfer.from_cost_center_name }}
          </p>
        </div>
        <span class="text-xl font-black text-orange-600" aria-hidden="true">←</span>
        <div>
          <span class="text-[11px] font-bold text-slate-500">إلى مخزن (المستلم)</span>
          <p class="font-black text-slate-900" :class="isA5 ? 'text-xs' : 'text-sm'">
            {{ transfer.to_store_name || '-' }}
          </p>
          <p v-if="transfer.to_cost_center_name" class="text-[10px] text-slate-600">
            مركز التكلفة: {{ transfer.to_cost_center_name }}
          </p>
        </div>
      </section>

      <!-- الأصناف -->
      <table class="w-full text-right border-collapse border border-slate-300 text-xs">
        <thead>
          <tr class="bg-slate-100 text-slate-800 font-black border-b border-slate-300">
            <th :class="cellPadding" class="w-10 text-center">#</th>
            <th :class="cellPadding">الصنف</th>
            <th :class="cellPadding" class="w-24 text-center">الوحدة</th>
            <th :class="cellPadding" class="w-24 text-center">الكمية</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, index) in transferItems"
            :key="item.id"
            class="border-b border-slate-200"
          >
            <td :class="cellPadding" class="text-center font-mono text-slate-500">
              {{ index + 1 }}
            </td>
            <td :class="cellPadding" class="font-bold text-slate-900">
              <div>{{ item.item_name || '-' }}</div>
              <div
                v-for="(batch, batchIndex) in getBatches(item)"
                :key="batchIndex"
                class="mt-0.5 flex flex-wrap gap-x-3 text-[10px] font-normal text-slate-600"
              >
                <span v-if="batch.number">
                  تشغيلة: <span dir="ltr" class="font-mono">{{ batch.number }}</span>
                </span>
                <span v-if="batch.expiry">
                  صلاحية: <span dir="ltr" class="font-mono">{{ batch.expiry }}</span>
                </span>
                <span v-if="batch.quantity !== null">
                  الكمية: <span class="font-mono">{{ formatNumber(batch.quantity) }}</span>
                </span>
              </div>
            </td>
            <td :class="cellPadding" class="text-center text-slate-700">
              {{ item.unit_name || '-' }}
            </td>
            <td :class="cellPadding" class="text-center font-mono font-black text-slate-900">
              {{ formatNumber(item.quantity) }}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- الملخص والتوقيعات: كتلة واحدة لا تنقسم بين صفحتين -->
      <footer class="keep-together">
        <div class="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[11px] text-slate-700">
          <span class="font-black">عدد الأصناف: {{ transferItems.length }}</span>
          <span>حرّره: {{ transfer.user_name || '-' }}</span>
          <span v-if="transfer.confirmer_name">
            اعتمده: {{ transfer.confirmer_name }}
            <span v-if="transfer.confirmed_at" dir="ltr" class="font-mono">
              ({{ transfer.confirmed_at.slice(0, 10) }})
            </span>
          </span>
        </div>

        <p
          v-if="transfer.notes"
          class="mt-2 p-2 rounded border border-slate-200 text-[11px] text-slate-700 whitespace-pre-line"
        >
          <span class="font-bold">ملاحظات:</span> {{ transfer.notes }}
        </p>

        <div class="mt-6 grid grid-cols-3 gap-6 text-center text-[11px] text-slate-700">
          <div v-for="signature in SIGNATURES" :key="signature">
            <span class="font-bold">{{ signature }}</span>
            <span class="block mt-9 border-b border-dashed border-slate-500"></span>
          </div>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useStockTransferStore } from '@/stores/stockTransferStore'
import { useSettingStore } from '@/stores/settingStore'

const SIGNATURES = ['أمين المخزن المُسلِّم', 'الناقل', 'أمين المخزن المستلم']

const route = useRoute()
const stockTransferStore = useStockTransferStore()
const settingStore = useSettingStore()
const { currentStockTransfer: transfer, error } = storeToRefs(stockTransferStore)

const isPreparing = ref(true)
const isReady = computed(() => !isPreparing.value && Boolean(transfer.value))
const isDraft = computed(() => transfer.value?.status === 'draft')
const transferItems = computed(() => transfer.value?.items || [])

// الشعار واسم الشركة من الضبط مع الإبقاء على القيم الافتراضية كبديل
const DEFAULT_REPORT_LOGO = '/ReportLogo.png'
const reportLogoUrl = computed(() => settingStore.companyLogoUrl || DEFAULT_REPORT_LOGO)
const displayCompanyName = computed(
  () => settingStore.companyName || import.meta.env.VITE_COMPANY_NAME || '',
)
const companyPhonesText = computed(() =>
  settingStore.printShowPhone ? settingStore.companyPhones.join(' - ') : '',
)
const showCompanyInfoStrip = computed(
  () =>
    selectedHeader.value === 'side' &&
    Boolean(settingStore.companyAddress || companyPhonesText.value),
)

// المقاس وارتفاع الشعار مشتركان مع طباعة الفواتير، أما شكل الترويسة فمستقل
// لأن الفواتير تدعم أشكالاً غير متاحة هنا، فلا نستبدل اختيار المستخدم لها
const STORAGE_KEY_HEADER = 'panda_transfer_header_layout'
const STORAGE_KEY_INVOICE_HEADER = 'panda_invoice_header_layout'
const STORAGE_KEY_PAPER = 'panda_invoice_paper_size'
const STORAGE_KEY_LOGO_HEIGHT = 'panda_invoice_logo_height'

const selectedHeader = ref('side')
const selectedPaperSize = ref('a4')
const logoHeight = ref(110)

const isA5 = computed(() => selectedPaperSize.value === 'a5')
const cellPadding = computed(() => (isA5.value ? 'p-1.5' : 'p-2.5'))

const savePreferences = () => {
  localStorage.setItem(STORAGE_KEY_HEADER, selectedHeader.value)
  localStorage.setItem(STORAGE_KEY_PAPER, selectedPaperSize.value)
  localStorage.setItem(STORAGE_KEY_LOGO_HEIGHT, String(logoHeight.value))
}

const loadPreferences = () => {
  const savedHeader =
    localStorage.getItem(STORAGE_KEY_HEADER) || localStorage.getItem(STORAGE_KEY_INVOICE_HEADER)
  selectedHeader.value = savedHeader === 'full-logo' ? 'full-logo' : 'side'
  selectedPaperSize.value = localStorage.getItem(STORAGE_KEY_PAPER) === 'a5' ? 'a5' : 'a4'

  const savedLogoHeight = Number(localStorage.getItem(STORAGE_KEY_LOGO_HEIGHT))
  if (savedLogoHeight >= 50 && savedLogoHeight <= 240) logoHeight.value = savedLogoHeight
}

/** تشغيلات السطر: التوزيع الفعلي بعد الاعتماد، أو التشغيلة المختارة في المسودة */
const getBatches = (item) => {
  const allocations = item.batch_allocations || []
  if (allocations.length > 0) {
    return allocations.map((allocation) => ({
      number: allocation.batch_number,
      expiry: allocation.expiry_date,
      quantity: allocations.length > 1 ? allocation.quantity : null,
    }))
  }
  if (item.batch_number || item.expiry_date) {
    return [{ number: item.batch_number, expiry: item.expiry_date, quantity: null }]
  }
  return []
}

const formatNumber = (value) =>
  (Number(value) || 0).toLocaleString('en-US', { maximumFractionDigits: 4 })

// قاعدة @page لا تتبع كلاسات الصفحة، لذلك يُكتب المقاس المختار صراحة في وسم style مستقل
const pageSizeStyle = document.createElement('style')
watch(
  selectedPaperSize,
  (size) => {
    pageSizeStyle.textContent = `@page { size: ${size.toUpperCase()} portrait; margin: 5mm; }`
  },
  { immediate: true },
)

const executePrint = () => window.print()
const closeWindow = () => window.close()

onMounted(async () => {
  document.head.appendChild(pageSizeStyle)
  loadPreferences()

  // رسالة فشل جلب السند محفوظة في error وتُعرض في الصفحة
  await Promise.allSettled([
    settingStore.fetchRuntimeSettings(),
    stockTransferStore.fetchStockTransfer(route.params.id),
  ])
  isPreparing.value = false
})

onBeforeUnmount(() => pageSizeStyle.remove())
</script>

<style scoped>
@media print {
  .no-print {
    display: none !important;
  }

  .print-page-wrapper {
    display: block !important;
    background-color: #ffffff !important;
    padding: 0 !important;
    min-height: auto !important;
  }

  .transfer-sheet {
    max-width: 100% !important;
    border: none !important;
    box-shadow: none !important;
    padding: 2mm !important;
  }

  tr,
  .keep-together {
    break-inside: avoid;
  }

  thead {
    display: table-header-group;
  }

  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>
