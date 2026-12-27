<!--src/views/items/components/QuickCountBar.vue-->
<template>
  <div
    :class="[
      'mb-5 p-4 rounded-xl border-2 shadow-sm transition-all duration-200 text-right font-sans',
      mode === 'opening_stock'
        ? 'bg-success/10 border-success/50'
        : 'bg-warning/10 border-warning/50',
    ]"
    dir="rtl"
  >
    <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <!-- 1. الهوية وتبديل نوع الجرد -->
      <div class="flex flex-wrap items-center gap-3">
        <div
          :class="[
            'flex items-center gap-2 px-3 py-1.5 rounded-lg font-black text-xs border',
            mode === 'opening_stock'
              ? 'bg-success/15 text-success border-success/40'
              : 'bg-warning/15 text-warning border-warning/40',
          ]"
        >
          <span
            :class="[
              'w-2.5 h-2.5 rounded-full animate-pulse',
              mode === 'opening_stock' ? 'bg-success' : 'bg-warning',
            ]"
          ></span>
          <span>{{
            mode === 'opening_stock' ? 'وضع الجرد: أول المدة (تأسيس)' : 'وضع الجرد: فعلي / تسوية'
          }}</span>
        </div>

        <!-- أزرار التبديل بين أول المدة وآخر المدة -->
        <div
          class="inline-flex items-center bg-surface-section border border-surface-border rounded-lg p-0.5"
        >
          <button
            v-if="canOpeningStock"
            type="button"
            @click="$emit('update:mode', 'opening_stock')"
            :class="[
              'px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer',
              mode === 'opening_stock'
                ? 'bg-success text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary',
            ]"
          >
            أول المدة
          </button>
          <button
            v-if="canStockAdjustment"
            type="button"
            @click="$emit('update:mode', 'stock_adjustment')"
            :class="[
              'px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer',
              mode === 'stock_adjustment'
                ? 'bg-warning text-white shadow-sm'
                : 'text-text-secondary hover:text-text-primary',
            ]"
          >
            جرد فعلي (تسوية)
          </button>
        </div>

        <!-- رقم المسودة النشطة وعدد الأصناف -->
        <div class="flex items-center gap-2 text-xs">
          <span
            v-if="draftNumber"
            class="px-2 py-1 rounded-md bg-surface-section border border-surface-border font-mono font-bold text-text-primary"
          >
            {{ draftNumber }}
          </span>
          <span
            class="px-2.5 py-1 rounded-md bg-surface-section border border-surface-border font-bold text-text-primary"
          >
            تم جرد:
            <span :class="mode === 'opening_stock' ? 'text-success' : 'text-warning'" class="font-mono">
              {{ countedItemsCount }}
            </span>
            صنف
          </span>
          <span
            v-if="mode === 'stock_adjustment' && isBlindCount"
            class="px-2 py-1 rounded-md bg-info/10 text-info border border-info/30 text-[11px] font-bold"
          >
            جرد أعمى
          </span>
        </div>
      </div>

      <!-- 2. أدوات السرعة والإجراءات -->
      <div class="flex flex-wrap items-center gap-2">
        <!-- تبديل وضع مسح الباركود -->
        <button
          type="button"
          @click="$emit('update:scanAutoAdd', !scanAutoAdd)"
          :class="[
            'px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer',
            scanAutoAdd
              ? 'bg-primary text-white border-primary shadow-sm'
              : 'bg-surface-section text-text-secondary border-surface-border hover:border-primary/50',
          ]"
          title="عند التفعيل: كل مسحة باركود تزيد الكمية +1 مباشرة دون فتح نافذة"
        >
          <span>{{ scanAutoAdd ? 'الباركود: عدّ تلقائي (+1)' : 'الباركود: فتح النافذة' }}</span>
        </button>

        <!-- فلتر غير المجرود فقط -->
        <button
          type="button"
          @click="$emit('update:uncountedOnly', !uncountedOnly)"
          :class="[
            'px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer',
            uncountedOnly
              ? 'bg-info text-white border-info shadow-sm'
              : 'bg-surface-section text-text-secondary border-surface-border hover:border-info/50',
          ]"
        >
          {{ uncountedOnly ? '✓ غير المجرود فقط' : 'إظهار غير المجرود فقط' }}
        </button>

        <!-- زر مراجعة واعتماد الجرد -->
        <AppButton
          type="button"
          size="sm"
          :variant="mode === 'opening_stock' ? 'primary' : 'primary'"
          :disabled="loadingDraft || countedItemsCount === 0"
          :title="countedItemsCount === 0 ? 'احفظ صنفاً واحداً على الأقل أولاً' : ''"
          @click="$emit('open-review')"
        >
          مراجعة واعتماد ({{ countedItemsCount }})
        </AppButton>

        <!-- إيقاف الوضع دون فقدان المسودة -->
        <AppButton type="button" size="sm" variant="secondary" @click="$emit('exit')">
          إنهاء الوضع
        </AppButton>
      </div>
    </div>

    <p class="text-[11px] text-text-secondary mt-2">
      {{
        mode === 'opening_stock'
          ? 'تُحفظ المدخلات تلقائياً في مسودة أول المدة على الخادم ولن تتأثر الأرصدة أو القيود إلا بعد الاعتماد. (الكميات هنا تُضاف فوق الرصيد الحالي).'
          : 'تُحفظ المدخلات تلقائياً مع لقطة للرصيد الدفتري لحظة العدّ ولن يُولّد قيد التسوية إلا بعد المراجعة والاعتماد.'
      }}
      اضغط على أي صنف أو امسح الباركود في خانة البحث للعدّ الفوري.
    </p>
  </div>
</template>

<script setup>
import AppButton from '@/components/ui/AppButton.vue'

defineProps({
  mode: { type: String, required: true },
  draftNumber: { type: String, default: '' },
  countedItemsCount: { type: Number, default: 0 },
  scanAutoAdd: { type: Boolean, default: false },
  uncountedOnly: { type: Boolean, default: false },
  isBlindCount: { type: Boolean, default: false },
  loadingDraft: { type: Boolean, default: false },
  canOpeningStock: { type: Boolean, default: false },
  canStockAdjustment: { type: Boolean, default: false },
})

defineEmits([
  'update:mode',
  'update:scanAutoAdd',
  'update:uncountedOnly',
  'open-review',
  'exit',
])
</script>
