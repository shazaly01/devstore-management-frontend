<!--src/views/purchases/headers/PurchaseHeaderFullBanner.vue-->
<template>
  <div class="header-full-banner pb-2 border-b border-slate-200">
    <!-- بانر ترويسة عريضة متدرجة باللون البرتقالي الداكن والأردوازي -->
    <div
      :class="isA5 ? 'p-3' : 'p-4'"
      class="bg-gradient-to-l from-slate-900 via-slate-800 to-orange-950 text-white rounded-xl shadow-md mb-2 relative overflow-hidden"
    >
      <!-- خط زينة سفلي داخل البانر -->
      <div
        class="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-600"
      ></div>

      <div class="flex flex-col sm:flex-row justify-between items-center gap-3 relative z-10">
        <!-- الجانب الأيمن: الشعار واسم الشركة -->
        <div class="flex items-center gap-3 text-right">
          <div
            v-if="logo"
            class="bg-white/95 p-1.5 rounded-lg shadow-sm flex-shrink-0 flex items-center justify-center"
          >
            <img
              :src="logo"
              alt="شعار الشركة"
              :class="isA5 ? 'h-14 max-w-[140px]' : 'h-20 max-w-[200px]'"
              class="w-auto object-contain"
              onerror="this.style.display='none'"
            />
          </div>

          <div v-if="companyName">
            <h1 :class="isA5 ? 'text-base' : 'text-xl'" class="font-black tracking-wide text-white">
              {{ companyName }}
            </h1>
            <p class="text-[11px] text-orange-200 font-medium mt-0.5">
              إدارة المشتريات والمخازن والتوريدات
            </p>
          </div>
        </div>

        <!-- الجانب الأيسر: شارة نوع السند ورقم الفاتورة -->
        <div class="text-left flex flex-col items-end">
          <span
            class="bg-orange-500 text-white px-3 py-1 rounded-lg font-black text-xs shadow-sm tracking-wide"
          >
            {{
              purchase.invoice_type_lbl ||
              (purchase.invoice_type === 'purchase' ? 'فاتورة مشتريات' : 'مرتجع مشتريات')
            }}
          </span>

          <div class="mt-1.5 flex items-center gap-2 text-xs">
            <span class="text-slate-300 font-bold">رقم السند:</span>
            <span
              class="font-mono font-black bg-white/15 px-2 py-0.5 rounded text-amber-300 border border-white/15"
            >
              {{ purchase.invoice_number || `#${purchase.id}` }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- شريط البيانات التفصيلية أسفل البانر -->
    <div
      class="grid grid-cols-3 gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
    >
      <div class="flex items-center gap-1.5">
        <span class="font-bold text-slate-500">التاريخ:</span>
        <span class="font-mono font-bold text-slate-800">
          {{ formatDateOnly(purchase.invoice_date) }}
        </span>
      </div>

      <div class="flex items-center justify-center gap-1.5">
        <span class="font-bold text-slate-500">طريقة السداد:</span>
        <span class="font-bold text-slate-800">{{ purchase.payment_type_lbl || '-' }}</span>
      </div>

      <div class="flex items-center justify-end gap-1.5">
        <span class="font-bold text-slate-500">الحالة:</span>
        <span
          class="font-bold px-2 py-0.5 rounded-full text-[10px] border"
          :class="
            purchase.status === 'draft'
              ? 'text-amber-700 bg-amber-50 border-amber-300'
              : 'text-emerald-700 bg-emerald-50 border-emerald-300'
          "
        >
          {{ purchase.status === 'draft' ? 'مسودة' : 'مؤكدة' }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  purchase: { type: Object, required: true },
  logo: { type: String, default: '' },
  companyName: { type: String, default: '' },
  paperSize: { type: String, default: 'a4' },
})

const isA5 = computed(() => props.paperSize === 'a5')

const formatDateOnly = (dateString) => {
  if (!dateString) return '-'
  return String(dateString).split(' ')[0].split('T')[0]
}
</script>
