<!-- src/components/layout/RepLayout.vue -->
<!-- تخطيط تطبيق المندوب على الجوال: ترويسة مدمجة + محتوى قابل للتمرير + شريط تنقل سفلي -->
<template>
  <div class="min-h-screen bg-surface-ground text-text-primary flex flex-col">
    <!-- الترويسة العلوية -->
    <header
      class="sticky top-0 z-30 bg-surface-section/95 backdrop-blur border-b border-surface-border pt-[env(safe-area-inset-top)]"
    >
      <div class="mx-auto max-w-md h-14 px-3 flex items-center gap-2">
        <button
          v-if="route.meta.repBack"
          type="button"
          class="p-2 -mr-1 rounded-xl text-text-secondary hover:text-primary hover:bg-surface-ground transition-colors"
          aria-label="رجوع"
          @click="goBack"
        >
          <ArrowRightIcon class="h-5 w-5" />
        </button>
        <img v-else src="/PandaRep.png" alt="" class="h-8 w-8 rounded-lg object-contain" />

        <div class="flex-1 min-w-0">
          <h1 class="text-base font-black truncate">{{ route.meta.title || 'تطبيق المندوب' }}</h1>
          <p v-if="!route.meta.repBack" class="text-[11px] text-text-muted truncate">
            {{ authStore.user?.full_name }}
          </p>
        </div>

        <button
          type="button"
          class="p-2 rounded-xl text-text-secondary hover:text-primary hover:bg-surface-ground border border-surface-border/60 transition-colors"
          :aria-label="themeStore.currentTheme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'"
          @click="themeStore.toggleTheme"
        >
          <SunIcon v-if="themeStore.currentTheme === 'dark'" class="h-5 w-5 text-warning" />
          <MoonIcon v-else class="h-5 w-5" />
        </button>
      </div>
    </header>

    <!-- شاشة الحجب الكامل عند رفض الخادم للبوابة -->
    <main v-if="repStore.blocked" class="flex-1 flex items-center justify-center p-6">
      <div
        class="max-w-sm w-full rounded-xl border border-surface-border bg-surface-section p-6 text-center space-y-4"
      >
        <div
          class="mx-auto h-14 w-14 rounded-2xl bg-warning/15 text-warning flex items-center justify-center"
        >
          <LockClosedIcon class="h-7 w-7" />
        </div>
        <p class="text-sm font-bold leading-relaxed">{{ repStore.blocked.message }}</p>
        <button
          type="button"
          class="w-full py-3 rounded-xl bg-primary text-white font-bold"
          @click="retry"
        >
          إعادة المحاولة
        </button>
        <button
          type="button"
          class="w-full py-2 text-sm font-bold text-danger"
          @click="authStore.logout()"
        >
          تسجيل الخروج
        </button>
      </div>
    </main>

    <!-- المحتوى -->
    <main v-else class="flex-1 w-full mx-auto max-w-md px-3 pt-3 pb-24">
      <RouterView />
    </main>

    <!-- شريط التنقل السفلي -->
    <nav
      v-if="!repStore.blocked"
      class="fixed bottom-0 inset-x-0 z-30 bg-surface-section/95 backdrop-blur border-t border-surface-border pb-[env(safe-area-inset-bottom)]"
      aria-label="التنقل الرئيسي"
    >
      <div class="mx-auto max-w-md grid grid-cols-5">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.name"
          :to="{ name: tab.name }"
          class="flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-bold transition-colors"
          :class="isTabActive(tab) ? 'text-primary' : 'text-text-muted hover:text-text-secondary'"
        >
          <component :is="isTabActive(tab) ? tab.activeIcon : tab.icon" class="h-6 w-6" />
          <span>{{ tab.label }}</span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>

<script setup>
import { RouterView, RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { useRepPortalStore } from '@/stores/repPortalStore'
import {
  HomeIcon,
  UsersIcon,
  UserCircleIcon,
  BanknotesIcon,
  ShoppingCartIcon,
  SunIcon,
  MoonIcon,
  ArrowRightIcon,
  LockClosedIcon,
} from '@heroicons/vue/24/outline'
import {
  HomeIcon as HomeIconSolid,
  UsersIcon as UsersIconSolid,
  UserCircleIcon as UserCircleIconSolid,
  BanknotesIcon as BanknotesIconSolid,
  ShoppingCartIcon as ShoppingCartIconSolid,
} from '@heroicons/vue/24/solid'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const repStore = useRepPortalStore()

const tabs = [
  {
    name: 'RepHome',
    label: 'الرئيسية',
    icon: HomeIcon,
    activeIcon: HomeIconSolid,
    section: 'home',
  },
  {
    name: 'RepCustomers',
    label: 'عملائي',
    icon: UsersIcon,
    activeIcon: UsersIconSolid,
    section: 'customers',
  },
  {
    name: 'RepSales',
    label: 'طلباتي',
    icon: ShoppingCartIcon,
    activeIcon: ShoppingCartIconSolid,
    section: 'sales',
  },
  {
    name: 'RepReceipts',
    label: 'تحصيلاتي',
    icon: BanknotesIcon,
    activeIcon: BanknotesIconSolid,
    section: 'receipts',
  },
  {
    name: 'RepAccount',
    label: 'حسابي',
    icon: UserCircleIcon,
    activeIcon: UserCircleIconSolid,
    section: 'account',
  },
]

const isTabActive = (tab) => route.meta.repSection === tab.section

const goBack = () => {
  if (window.history.state?.back) {
    router.back()
  } else {
    router.push({ name: route.meta.repBack })
  }
}

const retry = async () => {
  repStore.blocked = null
  await repStore.fetchSummary()
  if (!repStore.blocked) {
    router.replace({ name: 'RepHome' })
  }
}
</script>
