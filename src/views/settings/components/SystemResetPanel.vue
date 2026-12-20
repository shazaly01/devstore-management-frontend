<!-- src/views/settings/components/SystemResetPanel.vue -->
<template>
  <div class="space-y-4 font-sans text-right" dir="rtl">
    <!-- تنبيه شديد في أعلى منطقة الخطر -->
    <div
      class="p-4 rounded-xl bg-danger/10 border border-danger/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div class="flex items-start gap-3">
        <div
          class="w-10 h-10 rounded-xl bg-danger/15 text-danger border border-danger/30 flex items-center justify-center shrink-0"
        >
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
            />
          </svg>
        </div>
        <div class="space-y-1">
          <h3 class="text-sm font-black text-danger">منطقة الخطر — تصفير بيانات النظام</h3>
          <p class="text-xs text-text-secondary leading-relaxed">
            هذه الأدوات تحذف البيانات التشغيلية بشكل نهائي من قاعدة البيانات ولا تظهر إلا للمخوّلين
            بصلاحية التصفير السيادية. يُنشئ النظام تلقائياً نسخة احتياطية إجبارية قبل تنفيذ أي
            تصفير.
          </p>
        </div>
      </div>

      <!-- مفتاح قفل الأمان (يبدأ مغلقاً دائماً عند فتح التبويب) -->
      <div
        class="flex items-center justify-between sm:justify-end gap-3 px-3.5 py-2.5 rounded-xl bg-surface-card border border-surface-border shrink-0"
      >
        <div class="space-y-0.5 text-right">
          <label class="block text-xs font-extrabold text-text-primary select-none">
            مفتاح أمان التصفير
          </label>
          <span
            class="block text-[10px] font-bold"
            :class="safetyUnlocked ? 'text-danger' : 'text-success'"
          >
            {{ safetyUnlocked ? 'مفتوح — الحذر الشديد' : 'مقفل وآمن' }}
          </span>
        </div>

        <button
          type="button"
          dir="ltr"
          role="switch"
          :aria-checked="safetyUnlocked"
          aria-label="تفعيل أزرار تصفير النظام"
          @click="safetyUnlocked = !safetyUnlocked"
          :class="safetyUnlocked ? 'bg-danger' : 'bg-surface-border'"
          class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-danger/30 shadow-2xs"
        >
          <span
            :class="safetyUnlocked ? 'translate-x-5' : 'translate-x-0'"
            class="pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out"
          />
        </button>
      </div>
    </div>

    <!-- بطاقتا خيارات التصفير -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <!-- الخيار الأول: تصفير الحركات وإبقاء البيانات الأساسية -->
      <div
        class="p-5 rounded-xl bg-surface-card border border-warning/40 flex flex-col justify-between gap-4 transition-all"
        :class="!safetyUnlocked ? 'opacity-75' : 'shadow-sm'"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1">
              <h4 class="text-sm font-black text-text-primary">
                تصفير الحركات وإبقاء البيانات الأساسية
              </h4>
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning/15 text-warning border border-warning/30"
              >
                بداية تشغيل جديدة بنفس الدليل
              </span>
            </div>
          </div>

          <p class="text-xs text-text-secondary leading-relaxed">
            مناسب بعد التجربة أو عند بدء دورة عمل نظيفة مع الاحتفاظ بالأصناف والعملاء والموردين
            والحسابات والإعدادات.
          </p>

          <ul class="space-y-1.5 text-[11px] text-text-secondary">
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-danger shrink-0"></span>
              <span>
                حذف المبيعات والمشتريات والسندات والقيود والأقساط والتشغيلات والتحويلات والتفكيك
                والجرد والرسائل.
              </span>
            </li>
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-warning shrink-0"></span>
              <span>
                تصفير الكميات المخزنية مع إبقاء حدود إعادة الطلب، وتصفير الأرصدة وإعادة فتح السنوات
                المالية.
              </span>
            </li>
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-success shrink-0"></span>
              <span>إبقاء الأصناف والأسعار والباركودات والعملاء والموردين والمستخدمين والتراخيص.</span>
            </li>
          </ul>
        </div>

        <AppButton
          variant="warning"
          size="sm"
          type="button"
          class="w-full"
          :disabled="!safetyUnlocked"
          @click="openConfirmModal('transactions_only')"
        >
          تصفير الحركات والأرصدة
        </AppButton>
      </div>

      <!-- الخيار الثاني: تصفير النظام بالكامل -->
      <div
        class="p-5 rounded-xl bg-surface-card border border-danger/45 flex flex-col justify-between gap-4 transition-all"
        :class="!safetyUnlocked ? 'opacity-75' : 'shadow-sm'"
      >
        <div class="space-y-3">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1">
              <h4 class="text-sm font-black text-text-primary">تصفير النظام بالكامل</h4>
              <span
                class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-danger/15 text-danger border border-danger/30"
              >
                تهيئة شاملة عالية الخطورة
              </span>
            </div>
          </div>

          <p class="text-xs text-text-secondary leading-relaxed">
            يمسح جميع الحركات والبيانات الأساسية والمستخدمين الآخرين ويعيد النظام إلى هيكله
            القياسي الفارغ.
          </p>

          <ul class="space-y-1.5 text-[11px] text-text-secondary">
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-danger shrink-0"></span>
              <span>حذف كل الحركات بالإضافة إلى الأصناف والتصنيفات والعملاء والموردين والمخازن.</span>
            </li>
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-danger shrink-0"></span>
              <span>حذف الحسابات المضافة والسنوات المالية ومراكز التكلفة والمستخدمين الآخرين.</span>
            </li>
            <li class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-success shrink-0"></span>
              <span>
                حماية الترخيص والأدوار والصلاحيات وإعدادات المنشأة والشعار والعملات وبوابة الواتساب
                والحسابات السيادية الـ 36.
              </span>
            </li>
          </ul>
        </div>

        <AppButton
          variant="danger"
          size="sm"
          type="button"
          class="w-full"
          :disabled="!safetyUnlocked"
          @click="openConfirmModal('full')"
        >
          تصفير النظام بالكامل
        </AppButton>
      </div>
    </div>

    <!-- تذكير ثابت بالعناصر المحمية والنسخ الاحتياطي -->
    <div
      class="p-3.5 rounded-xl bg-surface-ground/70 border border-surface-border text-[11px] text-text-muted leading-relaxed flex items-start gap-2"
    >
      <svg
        class="w-4 h-4 text-primary shrink-0 mt-0.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span>
        قبل التنفيذ ستظهر لك نافذة معاينة بعدد السجلات الفعلية المتأثرة، مع إلزامك بإدخال كلمة
        المرور الحالية وكتابة عبارة تأكيد حرفية والانتظار 5 ثوانٍ، ولن يبدأ التصفير إلا بعد نجاح
        النسخة الاحتياطية التلقائية.
      </span>
    </div>

    <!-- نافذة التأكيد الثلاثي والمعاينة -->
    <SystemResetConfirmModal
      v-model="confirmModalOpen"
      :mode="selectedMode"
      @reset-completed="handleResetCompleted"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import SystemResetConfirmModal from './SystemResetConfirmModal.vue'

const safetyUnlocked = ref(false)
const confirmModalOpen = ref(false)
const selectedMode = ref('transactions_only')

const openConfirmModal = (mode) => {
  if (!safetyUnlocked.value) return
  selectedMode.value = mode
  confirmModalOpen.value = true
}

const handleResetCompleted = () => {
  safetyUnlocked.value = false
}
</script>
