<!--src/components/layout/TheHeader.vue-->
<template>
  <header
    class="flex h-16 items-center justify-between bg-surface-section border-b border-surface-border px-4 sm:px-6 lg:px-8 flex-shrink-0 transition-colors duration-200"
  >
    <!-- زر فتح القائمة على الشاشات الصغيرة -->
    <button
      @click="$emit('open-sidebar')"
      class="lg:hidden p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-ground transition-colors"
      aria-label="فتح القائمة"
    >
      <Bars3Icon class="h-6 w-6" />
    </button>

    <!-- شريط تنبيه الترخيص التفاعلي في منتصف الرأس -->
    <div class="flex-1 flex justify-center px-2">
      <!-- 1. حالة وضع القراءة فقط (انتهى الترخيص، انتهت التجربة، أو تم التلاعب بالساعة) -->
      <button
        v-if="authStore.isReadOnly"
        @click="showActivationModal = true"
        type="button"
        class="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-500 border border-rose-500/30 hover:bg-rose-500/20 transition-all cursor-pointer animate-pulse"
        title="اضغط هنا لإدخال كود التفعيل"
      >
        <LockClosedIcon class="w-4 h-4" />
        <span v-if="authStore.licenseStatus === 'trial_expired'"
          >انتهت الفترة التجريبية (14 يوماً) - اضغط للتفعيل</span
        >
        <span v-else-if="authStore.licenseStatus === 'clock_tampered'"
          >تنبيه: تراجع توقيت الجهاز - اضغط للتحقق</span
        >
        <span v-else>وضع القراءة فقط (الترخيص غير مفعل) - اضغط للتفعيل</span>
      </button>

      <!-- 2. حالة الفترة التجريبية النشطة (14 يوماً مجانية) -->
      <button
        v-else-if="authStore.licenseStatus === 'trial'"
        @click="showActivationModal = true"
        type="button"
        class="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 transition-all cursor-pointer"
        title="اضغط هنا لإدخال كود الترخيص وتفعيل النسخة الدائمة"
      >
        <SparklesIcon class="w-4 h-4" />
        <span>نسخة تجريبية: - تفعيل النسخة الكاملة</span>
      </button>

      <!-- 3. حالة التحذير عند اقتراب انتهاء الترخيص الفعال (فترة السماح) -->
      <button
        v-else-if="authStore.licenseStatus === 'grace_period'"
        @click="showActivationModal = true"
        type="button"
        class="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/30 hover:bg-amber-500/20 transition-all cursor-pointer"
        title="اضغط هنا لتجديد الترخيص"
      >
        <ExclamationTriangleIcon class="w-4 h-4" />
        <span>متبقي {{ authStore.daysRemaining }} يوم على انتهاء الترخيص - تجديد الآن</span>
      </button>
    </div>

    <!-- عناصر التحكم ومعلومات المستخدم -->
    <div class="flex items-center gap-3">
      <!-- مؤشر السنة المالية النشطة (ينقل لشاشة السنوات المالية) -->
      <button
        v-if="authStore.can('fiscal_year.view') && fiscalYears.length > 0"
        @click="router.push({ name: 'FiscalYearsList' })"
        type="button"
        class="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer"
        :class="
          openFiscalYears.length > 1
            ? 'bg-warning/10 text-warning border-warning/30 hover:bg-warning/20'
            : openFiscalYears.length === 1
              ? 'bg-success/10 text-success border-success/30 hover:bg-success/20'
              : 'bg-danger/10 text-danger border-danger/30 hover:bg-danger/20'
        "
        :title="
          openFiscalYears.length > 1
            ? 'توجد أكثر من سنة مالية مفتوحة - اضغط لإدارة السنوات المالية'
            : 'إدارة السنوات المالية والإقفال السنوي'
        "
      >
        <CalendarDaysIcon class="w-4 h-4" />
        <span v-if="openFiscalYears.length === 1">{{ openFiscalYears[0].name }}</span>
        <span v-else-if="openFiscalYears.length > 1">{{ openFiscalYears.length }} سنوات مفتوحة</span>
        <span v-else>لا توجد سنة مفتوحة</span>
      </button>

      <!-- زر التبديل بين الوضع الفاتح والداكن -->
      <button
        @click="themeStore.toggleTheme"
        type="button"
        class="relative p-2 rounded-xl text-text-secondary hover:text-primary hover:bg-surface-ground border border-surface-border/60 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
        :title="
          themeStore.currentTheme === 'dark'
            ? 'التبديل إلى الوضع الفاتح'
            : 'التبديل إلى الوضع الداكن'
        "
        aria-label="تبديل وضع المظهر"
      >
        <SunIcon
          v-if="themeStore.currentTheme === 'dark'"
          class="h-5 w-5 text-amber-400 transform transition-transform duration-300 rotate-0 hover:rotate-45"
        />
        <MoonIcon
          v-else
          class="h-5 w-5 text-text-secondary transform transition-transform duration-300 hover:-rotate-12"
        />
      </button>

      <div class="h-6 w-[1px] bg-surface-border hidden sm:block"></div>

      <!-- قائمة المستخدم -->
      <Menu as="div" class="relative">
        <MenuButton
          class="flex items-center gap-1.5 p-2 rounded-xl text-text-primary hover:text-primary hover:bg-surface-ground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
          aria-label="قائمة المستخدم"
        >
          <UserCircleIcon class="h-6 w-6 sm:h-5 sm:w-5" />
          <span class="font-medium text-sm hidden sm:inline">{{ authStore.user?.full_name }}</span>
          <ChevronDownIcon class="h-4 w-4 text-text-muted hidden sm:block" />
        </MenuButton>
        <MenuItems
          class="absolute left-0 mt-2 w-56 rounded-xl border border-surface-border bg-surface-section shadow-2xl p-1.5 z-50 focus:outline-none"
        >
          <p class="px-3 py-2 text-xs text-text-muted truncate sm:hidden">
            {{ authStore.user?.full_name }}
          </p>
          <MenuItem v-slot="{ active }">
            <button
              type="button"
              class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-text-primary cursor-pointer"
              :class="{ 'bg-surface-ground': active }"
              @click="showPasswordDialog = true"
            >
              <KeyIcon class="h-5 w-5 text-text-muted" />
              تغيير كلمة المرور
            </button>
          </MenuItem>
          <MenuItem v-slot="{ active }">
            <button
              type="button"
              class="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-danger cursor-pointer"
              :class="{ 'bg-danger/10': active }"
              @click="authStore.logout()"
            >
              <ArrowLeftOnRectangleIcon class="h-5 w-5" />
              تسجيل الخروج
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
    </div>

    <ChangePasswordDialog v-model="showPasswordDialog" />

    <!-- نافذة تفعيل الترخيص المنبثقة -->
    <LicenseActivationModal v-model:isOpen="showActivationModal" />
  </header>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import { useFiscalYearStore } from '@/stores/fiscalYearStore'
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/vue'
import LicenseActivationModal from '@/components/ui/LicenseActivationModal.vue'
import ChangePasswordDialog from '@/components/account/ChangePasswordDialog.vue'
import {
  Bars3Icon,
  SunIcon,
  MoonIcon,
  LockClosedIcon,
  SparklesIcon,
  ExclamationTriangleIcon,
  CalendarDaysIcon,
  UserCircleIcon,
  ChevronDownIcon,
  KeyIcon,
  ArrowLeftOnRectangleIcon,
} from '@heroicons/vue/24/outline'

defineEmits(['open-sidebar'])
const router = useRouter()
const authStore = useAuthStore()
const themeStore = useThemeStore()
const fiscalYearStore = useFiscalYearStore()
const { fiscalYears } = storeToRefs(fiscalYearStore)

const openFiscalYears = computed(() =>
  fiscalYears.value.filter((fy) => fy.status === 'open'),
)

const showActivationModal = ref(false)
const showPasswordDialog = ref(false)

onMounted(() => {
  if (authStore.can('fiscal_year.view') && fiscalYears.value.length === 0) {
    fiscalYearStore.fetchFiscalYears().catch(() => {})
  }
})
</script>
