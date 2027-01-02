<!--src/views/reports/financial/BalanceSheetPrint.vue-->
<template>
  <Teleport to="body">
    <div class="balance-sheet-print-host bg-surface-section text-text-primary text-right font-sans" dir="rtl">
      <!-- الترويسة -->
      <header class="flex items-center justify-between gap-4 border-b-2 border-primary pb-3 mb-4">
        <img
          :src="logoSrc"
          @error="handleLogoError"
          alt="شعار الشركة"
          class="h-16 w-auto max-w-[150px] object-contain"
        />
        <div class="text-center flex-1">
          <p v-if="companyName" class="text-xl font-black">{{ companyName }}</p>
          <h1 class="text-base font-bold mt-0.5">الميزانية العمومية / المركز المالي</h1>
          <p class="text-xs text-text-secondary mt-1">
            حتى تاريخ <span class="font-mono font-bold">{{ summary.as_of_date }}</span>
          </p>
        </div>
        <div class="text-[10px] text-text-muted leading-relaxed">
          <p>تاريخ الطباعة: <span class="font-mono">{{ printedAt }}</span></p>
          <p>المبالغ بـ: {{ DEFAULT_CURRENCY }}</p>
        </div>
      </header>

      <!-- جانبا الميزانية -->
      <table v-for="side in sides" :key="side.key" class="w-full border-collapse text-xs mb-4">
        <thead>
          <tr>
            <th
              colspan="3"
              class="px-3 py-1.5 text-sm font-black text-right text-primary bg-primary/10 border border-surface-border"
            >
              {{ side.title }}
            </th>
          </tr>
          <tr class="bg-surface-ground font-bold">
            <th class="px-3 py-1 w-[18%] text-right border border-surface-border">كود الحساب</th>
            <th class="px-3 py-1 text-right border border-surface-border">الحساب</th>
            <th class="px-3 py-1 w-[26%] text-left border border-surface-border">الرصيد</th>
          </tr>
        </thead>
        <tbody v-for="section in side.sections" :key="section.key">
          <tr class="section-heading">
            <td colspan="3" class="px-3 py-1 font-bold text-text-secondary border border-surface-border">
              {{ section.title }}
            </td>
          </tr>
          <tr v-for="item in section.items" :key="item.code || item.name">
            <td class="px-3 py-1 font-mono text-text-muted border border-surface-border">{{ item.code }}</td>
            <td class="px-3 py-1 border border-surface-border">{{ item.name }}</td>
            <td class="px-3 py-1 font-mono text-left border border-surface-border">
              <span dir="ltr">{{ formatAmount(item.balance) }}</span>
            </td>
          </tr>
          <tr v-if="section.items.length === 0">
            <td colspan="3" class="px-3 py-1 text-text-muted border border-surface-border">لا توجد أرصدة</td>
          </tr>
          <tr class="section-total bg-surface-ground font-bold">
            <td colspan="2" class="px-3 py-1 border border-surface-border">إجمالي {{ section.title }}</td>
            <td class="px-3 py-1 font-mono text-left border border-surface-border">
              <span dir="ltr">{{ formatAmount(section.total) }}</span>
            </td>
          </tr>
        </tbody>
        <tbody>
          <tr class="section-total bg-primary/10 font-black text-sm">
            <td colspan="2" class="px-3 py-1.5 border border-surface-border">{{ side.totalLabel }}</td>
            <td class="px-3 py-1.5 font-mono text-left border border-surface-border">
              <span dir="ltr">{{ formatAmount(side.total) }}</span>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- حالة التوازن -->
      <p
        class="keep-together px-3 py-2.5 border text-sm font-bold text-center"
        :class="
          summary.is_perfectly_balanced
            ? 'bg-success/10 border-success/30 text-success'
            : 'bg-danger/10 border-danger/30 text-danger'
        "
      >
        <template v-if="summary.is_perfectly_balanced">
          الميزانية متزنة: إجمالي الأصول يساوي إجمالي الالتزامات وحقوق الملكية
        </template>
        <template v-else>
          الميزانية غير متزنة، والفرق:
          <span dir="ltr" class="font-mono">{{ formatAmount(difference) }}</span>
        </template>
      </p>

      <!-- التوقيعات -->
      <footer class="keep-together grid grid-cols-3 gap-6 text-center text-xs font-bold mt-6">
        <div v-for="role in ['المحاسب', 'المراجع', 'المدير العام']" :key="role">
          <p>{{ role }}</p>
          <div class="border-b border-dashed border-text-muted w-32 mx-auto mt-8"></div>
        </div>
      </footer>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useThemeStore } from '@/stores/themeStore'
import { DEFAULT_CURRENCY } from '@/utils/formatters'

const props = defineProps({
  summary: { type: Object, required: true },
  sections: { type: Object, required: true },
})

const PRINT_CLASS = 'panda-printing-balance-sheet'
const themeStore = useThemeStore()

const backendUrl = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : ''
const fallbackLogoUrl = '/PandaRep.png'
const companyName = import.meta.env.VITE_COMPANY_NAME || ''
const logoSrc = ref(`${backendUrl}/storage/ReportLogo.png`)
const handleLogoError = () => {
  if (logoSrc.value !== fallbackLogoUrl) logoSrc.value = fallbackLogoUrl
}

const printedAt = ref('')

const formatAmount = (value) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number(value) || 0,
  )

const toSection = (key, title, extraItems = []) => ({
  key,
  title,
  items: [...(props.sections[key]?.items || []), ...extraItems],
  total: props.sections[key]?.total || 0,
})

const sides = computed(() => {
  const openProfit = Number(props.summary.current_period_net_profit || 0)
  const openProfitRow =
    openProfit !== 0
      ? [
          {
            name: openProfit > 0 ? 'أرباح الفترة غير المقفلة' : 'خسائر الفترة غير المقفلة',
            balance: openProfit,
          },
        ]
      : []

  const assetSections = [toSection('current_assets', 'الأصول المتداولة')]
  if (props.sections.fixed_assets?.items?.length > 0) {
    assetSections.push(toSection('fixed_assets', 'الأصول الثابتة وغير المتداولة'))
  }

  return [
    {
      key: 'assets',
      title: 'الأصول',
      sections: assetSections,
      totalLabel: 'إجمالي الأصول',
      total: props.summary.total_assets,
    },
    {
      key: 'liabilities',
      title: 'الالتزامات وحقوق الملكية',
      sections: [
        toSection('current_liabilities', 'الالتزامات المتداولة'),
        toSection('equity', 'حقوق الملكية والأرباح المرحلة', openProfitRow),
      ],
      totalLabel: 'إجمالي الالتزامات وحقوق الملكية',
      total: props.summary.total_liabilities_and_equity,
    },
  ]
})

const difference = computed(() =>
  Math.abs(
    Number(props.summary.total_assets || 0) - Number(props.summary.total_liabilities_and_equity || 0),
  ),
)

// تُطبع الورقة وحدها بألوان الوضع النهاري ثم يعود ثيم المستخدم
const cleanupPrint = () => {
  window.removeEventListener('afterprint', cleanupPrint)
  if (!document.body.classList.contains(PRINT_CLASS)) return
  document.body.classList.remove(PRINT_CLASS)
  document.documentElement.classList.toggle('dark', themeStore.currentTheme === 'dark')
}

const print = async () => {
  printedAt.value = new Date().toLocaleDateString('en-GB')
  document.body.classList.add(PRINT_CLASS)
  document.documentElement.classList.remove('dark')
  window.addEventListener('afterprint', cleanupPrint)
  await nextTick()
  window.print()
}

onBeforeUnmount(cleanupPrint)

defineExpose({ print })
</script>

<style>
.balance-sheet-print-host {
  display: none;
}

/* مشروطة بكلاس الطباعة حتى لا تؤثر على طباعة بقية الشاشات */
@media print {
  body.panda-printing-balance-sheet {
    min-height: auto;
    background: none;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  body.panda-printing-balance-sheet > *:not(.balance-sheet-print-host) {
    display: none !important;
  }

  body.panda-printing-balance-sheet > .balance-sheet-print-host {
    display: block;
  }

  .balance-sheet-print-host tr,
  .balance-sheet-print-host .keep-together {
    break-inside: avoid;
  }

  /* منع بقاء عنوان القسم وحيداً آخر الصفحة أو انفصال الإجمالي عن آخر حساب */
  .balance-sheet-print-host .section-heading {
    break-after: avoid;
  }

  .balance-sheet-print-host .section-total {
    break-before: avoid;
  }
}
</style>
