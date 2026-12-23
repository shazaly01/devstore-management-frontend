<!-- src/components/rep/RepInstallCard.vue -->
<!-- دعوة تثبيت التطبيق على الشاشة الرئيسية: زر مباشر في أندرويد/كروم، وخطوات المشاركة في الآيفون -->
<template>
  <section
    v-if="visible"
    class="rounded-xl border border-primary/25 bg-primary/10 p-3 space-y-2"
    aria-label="تثبيت التطبيق"
  >
    <div class="flex items-start gap-3">
      <img src="/icons/icon-192.png" alt="" class="h-10 w-10 shrink-0 rounded-xl" />
      <div class="flex-1 min-w-0">
        <p class="text-sm font-black">ثبّت التطبيق على جوالك</p>
        <p class="text-[11px] text-text-secondary leading-relaxed">
          افتحه من الشاشة الرئيسية مباشرة وبملء الشاشة مثل أي تطبيق.
        </p>
      </div>
      <button
        v-if="dismissible"
        type="button"
        class="p-1 -m-1 rounded-lg text-text-muted hover:text-text-primary"
        aria-label="إخفاء"
        @click="dismissBanner"
      >
        <XMarkIcon class="h-5 w-5" />
      </button>
    </div>

    <button
      v-if="canPrompt"
      type="button"
      class="w-full py-2.5 rounded-xl bg-primary text-white text-sm font-bold flex items-center justify-center gap-2"
      @click="install"
    >
      <ArrowDownTrayIcon class="h-5 w-5" />
      تثبيت التطبيق
    </button>

    <ol
      v-else-if="isIos"
      class="rounded-xl bg-surface-section border border-surface-border p-3 space-y-1.5 text-xs"
    >
      <li v-for="(stepItem, idx) in iosSteps" :key="idx" class="flex items-center gap-2">
        <span
          class="h-5 w-5 shrink-0 rounded-full bg-primary text-white flex items-center justify-center text-[10px] font-black"
        >
          {{ idx + 1 }}
        </span>
        <span>
          {{ stepItem }}
          <ArrowUpOnSquareIcon
            v-if="idx === 0"
            class="inline h-4 w-4 text-primary align-text-bottom"
          />
        </span>
      </li>
    </ol>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useToast } from 'vue-toastification'
import { usePwaInstall } from '@/composables/usePwaInstall'
import { XMarkIcon, ArrowDownTrayIcon, ArrowUpOnSquareIcon } from '@heroicons/vue/24/outline'

const props = defineProps({
  // وضع التنبيه في الرئيسية: يظهر مرة حتى يخفيه المندوب
  dismissible: {
    type: Boolean,
    default: false,
  },
})

const toast = useToast()

const iosSteps = [
  'اضغط زر المشاركة أسفل متصفح سفاري',
  'اختر «إضافة إلى الشاشة الرئيسية»',
  'اضغط «إضافة»',
]
const { isIos, canPrompt, canInstall, showBanner, promptInstall, dismissBanner } = usePwaInstall()

const visible = computed(() => (props.dismissible ? showBanner.value : canInstall.value))

const install = async () => {
  const accepted = await promptInstall()
  if (accepted) toast.success('تم تثبيت التطبيق. ستجده في الشاشة الرئيسية لجوالك.')
}
</script>
