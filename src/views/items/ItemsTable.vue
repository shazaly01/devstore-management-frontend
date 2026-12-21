<!--src/views/items/ItemsTable.vue-->
<template>
  <AppCard>
    <AppTable
      :headers="tableHeaders"
      :items="items"
      :is-loading="loading"
      :row-clickable="true"
      @row-click="$emit('row-clicked', $event)"
    >
      <!-- 1. عمود اسم الصنف والقسم التابع له مع شارة التجميع وحالة التشغيلات -->
      <template #cell-item_info="{ item }">
        <div class="flex flex-col gap-0.5 py-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="font-bold text-text-primary text-base leading-tight">
              {{ item.name }}
            </span>

            <span
              v-if="item.is_composite"
              class="px-1.5 py-0.5 text-[10px] font-black bg-fuchsia-500/10 text-fuchsia-400 border border-fuchsia-500/20 rounded"
            >
              تجميعي
            </span>

            <span
              v-if="quickCountActive && getCountedInfo(item.id)"
              class="px-2 py-0.5 text-[10px] font-black bg-success/15 text-success border border-success/40 rounded-md inline-flex items-center gap-1"
            >
              <span>✓ تم الجرد:</span>
              <span class="font-mono">{{ getCountedInfo(item.id).summary }}</span>
            </span>
            <span
              v-else-if="quickCountActive && (item.item_type === 'service' || item.is_composite)"
              class="px-1.5 py-0.5 text-[10px] font-bold bg-surface-ground text-text-muted border border-dashed border-surface-border rounded"
            >
              غير قابل للجرد
            </span>

            <template v-if="isBatchesEnabled && item.item_type === 'product' && !item.is_composite">
              <span
                v-if="!itemUsesBatchTracking(item)"
                class="px-1.5 py-0.5 text-[10px] font-bold bg-surface-ground text-text-muted border border-dashed border-surface-border rounded"
                title="هذا الصنف مستثنى من تتبع التشغيلات وتواريخ الصلاحية"
              >
                بدون تشغيلة
              </span>
              <span
                v-else-if="getBatchesCount(item) > 0"
                class="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-info/10 text-info border border-info/25 rounded"
                title="عدد التشغيلات النشطة المتوفرة في المستودع المحدد"
              >
                {{ getBatchesCount(item) }} تشغيلة
              </span>
            </template>
          </div>
          <span v-if="item.category_name" class="text-xs text-text-muted">
            قسم: {{ item.category_name }}
          </span>
        </div>
      </template>

      <!-- 2. عمود نوع الصنف (نص ملون أنيق يتكيف مع حالة التجميع) -->
      <template #cell-item_type="{ item }">
        <span
          :class="item.is_composite ? 'text-fuchsia-400' : getTypeTextClass(item.item_type)"
          class="text-sm font-semibold tracking-wide"
        >
          {{ item.is_composite ? 'منتج تجميعي' : getTypeLabel(item.item_type) }}
        </span>
      </template>

      <!-- 3. عمود الوحدة الصغرى -->
      <template #cell-base_unit_info="{ item }">
        <span class="text-sm font-medium text-text-secondary">
          {{ item.base_unit_name || '-' }}
        </span>
      </template>

      <!-- 4. عمود الرصيد المتاح بالمخزن -->
      <template #cell-current_stock_info="{ item }">
        <div class="flex items-center gap-1.5" @click.stop>
          <span
            v-if="quickCountActive && quickCountMode === 'stock_adjustment' && isBlindCount"
            class="px-2 py-0.5 text-[10px] font-bold rounded-md bg-info/10 text-info border border-info/30"
          >
            مخفي (جرد أعمى)
          </span>
          <template v-else-if="item.store_wholesale_only">
            <span
              :class="[
                getStockClass(item),
                item.display_is_fractional ? '!text-warning' : '',
              ]"
              :title="
                item.display_is_fractional
                  ? 'يوجد كسر قطع تاريخي داخل مخزن الجملة'
                  : 'الرصيد معروض بوحدة الجملة'
              "
            >
              {{ item.display_label || `${item.display_stock ?? 0} ${item.display_unit_name || ''}` }}
            </span>
          </template>
          <template v-else>
            <span :class="getStockClass(item)">
              {{ item.current_stock }}
            </span>
            <span class="text-xs text-text-muted font-medium">
              {{ item.base_unit_name }}
            </span>
          </template>
        </div>
      </template>

      <!-- 5. عمود حد الطلب المخصص -->
      <template #cell-reorder_level_info="{ item }">
        <span class="text-sm font-bold text-text-secondary font-mono tracking-wider">
          <template v-if="item.store_wholesale_only">
            {{ item.display_reorder_level ?? 0 }}
            <span class="text-[11px] font-normal text-text-muted">{{ item.display_unit_name }}</span>
          </template>
          <template v-else>
            {{ item.reorder_level ?? 0 }}
          </template>
        </span>
      </template>

      <!-- 6. عمود تاريخ الصلاحية (أو أقرب صلاحية نشطة عند تفعيل نظام التشغيلات) -->
      <template #cell-expiry_date_info="{ item }">
        <template v-if="!isBatchesEnabled">
          <span class="text-xs font-bold text-text-secondary font-mono tracking-wider">
            {{ item.expiry_date || '-' }}
          </span>
        </template>

        <template v-else>
          <span
            v-if="!itemUsesBatchTracking(item)"
            class="text-[11px] text-text-muted/70 font-medium select-none"
          >
            —
          </span>
          <div
            v-else-if="formatExpiryDate(item.expiry_date)"
            class="inline-flex items-center gap-1"
          >
            <span
              :class="getExpiryBadgeClass(item.expiry_date)"
              :title="getExpiryTooltip(item.expiry_date)"
            >
              {{ formatExpiryDate(item.expiry_date) }}
            </span>
          </div>
          <span v-else class="text-xs text-text-muted font-mono">-</span>
        </template>
      </template>

      <!-- 7. عمود مصفوفة الوحدات -->
      <template #cell-matrix_units="{ item }">
        <div
          class="flex flex-wrap items-center gap-x-2 gap-y-1 max-w-md text-xs font-medium text-text-secondary"
        >
          <span
            v-for="(u, index) in item.units"
            :key="u.id"
            :title="`تكلفة: ${formatCurrency(u.cost || 0)} | بيع: ${formatCurrency(u.price || 0)}`"
            class="inline-flex items-center"
          >
            <span>{{ u.unit_name }}</span>
            <span class="text-text-muted text-[10px] font-mono mr-0.5"
              >({{ u.conversion_factor }})</span
            >
            <!-- فاصل نقطي يظهر بين العناصر فقط -->
            <span
              v-if="index < item.units.length - 1"
              class="text-text-muted/40 font-bold mr-2 select-none"
              >•</span
            >
          </span>
          <span v-if="!item.units || item.units.length === 0" class="text-text-muted text-xs"
            >-</span
          >
        </div>
      </template>

      <!-- 8. عمود الحالة الإدارية -->
      <template #cell-status="{ item }">
        <span
          :class="[
            'px-2 py-0.5 text-[11px] font-bold rounded-full border inline-flex items-center gap-1',
            item.is_active
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-gray-500/10 text-gray-400 border-gray-500/20',
          ]"
        >
          <span
            :class="['w-1.5 h-1.5 rounded-full', item.is_active ? 'bg-emerald-400' : 'bg-gray-400']"
          ></span>
          {{ item.is_active ? 'نشط' : 'موقوف' }}
        </span>
      </template>

      <!-- 9. عمود الإجراءات والتحكم -->
      <template #cell-actions="{ item }">
        <div class="flex items-center justify-end space-x-1 space-x-reverse">
          <button
            v-if="authStore.can('item.update')"
            @click.stop="$emit('edit-reorder-level', item)"
            class="p-1.5 text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-all duration-200"
            title="تعيين حد الطلب للمخزن الحالي"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('item.update')"
            @click.stop="$emit('edit-item', item)"
            class="p-1.5 text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 rounded-lg transition-all duration-200"
            title="تعديل ومزامنة الصنف"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
              />
            </svg>
          </button>

          <button
            v-if="authStore.can('item.delete')"
            @click.stop="$emit('delete-item', item)"
            class="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-all duration-200"
            title="استبعاد وحذف الصنف"
          >
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      </template>
    </AppTable>

    <AppPagination :meta="pagination" @page-change="$emit('page-change', $event)" />
  </AppCard>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'
import AppCard from '@/components/ui/AppCard.vue'
import AppTable from '@/components/ui/AppTable.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { formatCurrency } from '@/utils/formatters'

const props = defineProps({
  items: { type: Array, required: true },
  pagination: { type: Object, required: true },
  loading: { type: Boolean, default: false },
  quickCountActive: { type: Boolean, default: false },
  quickCountMode: { type: String, default: 'stock_adjustment' },
  countedMap: { type: Object, default: () => ({}) },
  isBlindCount: { type: Boolean, default: false },
})

const getCountedInfo = (itemId) => {
  return props.countedMap?.[itemId] || null
}

defineEmits(['page-change', 'edit-item', 'delete-item', 'row-clicked', 'edit-reorder-level'])

const authStore = useAuthStore()
const settingStore = useSettingStore()

const isBatchesEnabled = computed(() => settingStore.isBatchesEnabled)
const expiryWarningDays = computed(() => settingStore.expiryWarningDays)

onMounted(() => {
  settingStore.fetchRuntimeSettings()
})

const itemUsesBatchTracking = (item) => {
  if (!isBatchesEnabled.value || !item) return false
  if (typeof item.uses_batch_tracking === 'boolean') return item.uses_batch_tracking
  if (item.item_type === 'service' || item.is_composite) return false
  if (item.track_batches === false || item.track_batches === 0) return false
  return true
}

const getBatchesCount = (item) => {
  if (Array.isArray(item?.batches)) {
    return item.batches.length
  }
  return 0
}

const formatExpiryDate = (dateVal) => {
  if (!dateVal) return ''
  return String(dateVal).substring(0, 10)
}

const getLocalTodayDate = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getExpiryState = (dateVal) => {
  const iso = formatExpiryDate(dateVal)
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null

  const todayStr = getLocalTodayDate()
  if (iso < todayStr) return 'expired'

  const [y, m, d] = iso.split('-').map(Number)
  const [ty, tm, td] = todayStr.split('-').map(Number)
  const diffDays = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 86400000)

  if (diffDays <= expiryWarningDays.value) return 'expiring_soon'
  return 'valid'
}

const getExpiryBadgeClass = (dateVal) => {
  const state = getExpiryState(dateVal)
  if (state === 'expired') {
    return 'px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-danger/10 text-danger border border-danger/30'
  }
  if (state === 'expiring_soon') {
    return 'px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-warning/10 text-warning border border-warning/30'
  }
  return 'text-xs font-bold text-text-secondary font-mono tracking-wider'
}

const getExpiryTooltip = (dateVal) => {
  const state = getExpiryState(dateVal)
  if (state === 'expired') return 'أقرب تشغيلة منتهية الصلاحية'
  if (state === 'expiring_soon') {
    return `أقرب تشغيلة تنتهي خلال ${expiryWarningDays.value} يوماً`
  }
  return 'أقرب تاريخ صلاحية نشط في المستودع'
}

const tableHeaders = computed(() => {
  const headers = [
    { key: 'id', label: '#' },
    { key: 'item_info', label: 'اسم الصنف الاستراتيجي', class: 'min-w-[180px]' },
    { key: 'item_type', label: 'نوع الصنف' },
    { key: 'base_unit_info', label: 'الوحدة الصغرى' },
    { key: 'current_stock_info', label: 'الرصيد المتاح', class: 'font-bold' },
    { key: 'reorder_level_info', label: 'حد الطلب', class: 'font-bold' },
    {
      key: 'expiry_date_info',
      label: isBatchesEnabled.value ? 'أقرب صلاحية' : 'تاريخ الصلاحية',
    },
    { key: 'matrix_units', label: 'مصفوفة الوحدات', class: 'max-w-md' },
    { key: 'status', label: 'الحالة' },
  ]

  if (authStore.can('item.update') || authStore.can('item.delete')) {
    headers.push({
      key: 'actions',
      label: 'الإجراءات',
      class: 'text-left min-w-[120px]',
    })
  }
  return headers
})

// محرك تلوين رصيد المخزون
const getStockClass = (item) => {
  if (item.current_stock <= 0) {
    return 'px-2 py-0.5 text-sm font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-md'
  }
  if (item.current_stock <= (item.reorder_level ?? 0)) {
    return 'px-2 py-0.5 text-sm font-black bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-md animate-pulse shadow-sm'
  }
  return 'text-sm font-bold text-emerald-400 font-mono'
}

const getTypeLabel = (type) => {
  const labels = {
    product: 'صنف مخزني',
    service: 'خدمة / صيانة',
    raw_material: 'مادة خام',
  }
  return labels[type] || type
}

// ألوان نصوص حركية مخصصة للثيم الداكن
const getTypeTextClass = (type) => {
  const classes = {
    product: 'text-blue-400',
    service: 'text-purple-400',
    raw_material: 'text-amber-400',
  }
  return classes[type] || 'text-text-secondary'
}
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 10px;
}
:global(.dark) .custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #4b5563;
}
</style>
