// src/composables/usePwaInstall.js
// تثبيت التطبيق على الشاشة الرئيسية للجوال:
// - أندرويد/كروم: نلتقط حدث beforeinstallprompt مبكراً (من main.js) لعرض زر تثبيت مباشر.
// - آيفون: لا يوجد زر برمجي؛ نعرض خطوات (مشاركة ← إضافة إلى الشاشة الرئيسية).
import { ref, computed } from 'vue'

const DISMISS_KEY = 'pwa_install_banner_dismissed'

const deferredPrompt = ref(null)
const installed = ref(false)
const bannerDismissed = ref(false)

const detectStandalone = () =>
  (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
  (typeof navigator !== 'undefined' && navigator.standalone === true)

const detectIos = () =>
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    // iPadOS يعرّف نفسه كجهاز ماك مع شاشة لمس
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

/**
 * يُستدعى مرة واحدة من main.js قبل تحميل الواجهة حتى لا يفوتنا حدث التثبيت
 */
export function initPwa() {
  if (typeof window === 'undefined') return

  installed.value = detectStandalone()
  bannerDismissed.value = localStorage.getItem(DISMISS_KEY) === '1'

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt.value = event
  })

  window.addEventListener('appinstalled', () => {
    installed.value = true
    deferredPrompt.value = null
  })

  // عامل الخدمة في نسخة الإنتاج فقط (يتطلب HTTPS)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        /* فشل التسجيل لا يعطل النظام؛ يبقى التطبيق يعمل كموقع عادي */
      })
    })
  }
}

export function usePwaInstall() {
  const isIos = detectIos()

  const canPrompt = computed(() => Boolean(deferredPrompt.value))
  // متاح للتثبيت: زر مباشر، أو تعليمات الآيفون (سفاري) ما دام غير مثبت
  const canInstall = computed(() => !installed.value && (canPrompt.value || isIos))
  const showBanner = computed(() => canInstall.value && !bannerDismissed.value)

  async function promptInstall() {
    const event = deferredPrompt.value
    if (!event) return false
    event.prompt()
    const choice = await event.userChoice.catch(() => null)
    deferredPrompt.value = null
    if (choice?.outcome === 'accepted') {
      installed.value = true
      return true
    }
    return false
  }

  function dismissBanner() {
    bannerDismissed.value = true
    localStorage.setItem(DISMISS_KEY, '1')
  }

  return {
    isIos,
    installed,
    canPrompt,
    canInstall,
    showBanner,
    promptInstall,
    dismissBanner,
  }
}
