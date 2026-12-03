<!--src/views/purchases/headers/PurchaseHeaderFullLogo.vue-->
<template>
  <div class="header-full-logo pb-2 border-b border-slate-200">
    <!-- الشريط العلوي الملون -->
    <div class="w-full flex h-1.5 overflow-hidden rounded-t mb-2">
      <div class="w-8/12 bg-gradient-to-r from-orange-600 to-orange-500"></div>
      <div class="w-1/12 bg-amber-400"></div>
      <div class="w-3/12 bg-slate-700"></div>
    </div>

    <!-- الشعار الكامل بعرض الصفحة مع ارتفاع قابل للتحكم -->
    <div v-if="logo" class="w-full flex items-center justify-center mb-2">
      <img
        :src="logo"
        alt="ترويسة الشركة"
        :style="{ maxHeight: `${effectiveLogoHeight}px` }"
        class="w-full object-contain"
        onerror="this.style.display='none'"
      />
    </div>

    <!-- شريط بيانات الفاتورة أسفل الشعار الكامل -->
    <div
      class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200 text-xs"
    >
      <div class="flex items-center gap-2">
        <span class="bg-orange-600 text-white px-2.5 py-0.5 rounded font-black text-xs">
          {{
            purchase.invoice_type_lbl ||
            (purchase.invoice_type === 'purchase' ? 'فاتورة مشتريات' : 'مرتجع مشتريات')
          }}
        </span>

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

      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-1">
          <span class="font-bold text-slate-500">رقم السند:</span>
          <span class="font-mono font-black text-slate-900">
            {{ purchase.invoice_number || `#${purchase.id}` }}
          </span>
        </div>

        <div class="flex items-center gap-1">
          <span class="font-bold text-slate-500">التاريخ:</span>
          <span class="font-mono font-bold text-slate-800">
            {{ formatDateOnly(purchase.invoice_date) }}
          </span>
        </div>

        <div class="flex items-center gap-1">
          <span class="font-bold text-slate-500">الدفع:</span>
          <span class="font-bold text-slate-800">{{ purchase.payment_type_lbl || '-' }}</span>
        </div>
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
  logoHeight: { type: Number, default: 110 },
})

const effectiveLogoHeight = computed(() => {
  return props.paperSize === 'a5' ? Math.round(props.logoHeight * 0.8) : props.logoHeight
})

const formatDateOnly = (dateString) => {
  if (!dateString) return '-'
  return String(dateString).split(' ')[0].split('T')[0]
}
</script>
