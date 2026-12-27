<!--src/views/sales/components/SaleQuickCatalog.vue-->
<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useLookupStore } from '@/stores/lookupStore'
import { useAuthStore } from '@/stores/authStore'
import {
  getDefaultUnitForStore,
  getDisplayStockInfo,
  resolveStoreById,
  storePrefersLargestUnit,
} from '@/utils/storeUnits'

const props = defineProps({
  mode: {
    type: String,
    default: 'split', // 'split' (لشاشة /pos) | 'drawer' (لشاشة المبيعات العادية)
  },
  pinned: {
    type: Boolean,
    default: false,
  },
  storeId: {
    type: [String, Number],
    default: '',
  },
  isBatchesEnabled: {
    type: Boolean,
    default: false,
  },
  resolveItemUsesBatchTracking: {
    type: Function,
    default: () => false,
  },
  getQuickItemPrice: {
    type: Function,
    required: true,
  },
  quickItemQtyMap: {
    type: Object,
    default: () => ({}),
  },
  grandTotal: {
    type: Number,
    default: 0,
  },
  invoiceLinesCount: {
    type: Number,
    default: 0,
  },
  formatNumber: {
    type: Function,
    required: true,
  },
})

const emit = defineEmits(['select-item', 'decrement-item', 'toggle-pin'])

const lookupStore = useLookupStore()
const authStore = useAuthStore()

const isWholesaleStore = computed(() => {
  const matched = resolveStoreById(lookupStore.stores, props.storeId)
  if (matched) return Boolean(matched.wholesale_only)
  if (authStore.isStoreLocked) return Boolean(authStore.userStore?.wholesale_only)
  return false
})

const prefersLargestUnit = computed(() =>
  storePrefersLargestUnit(
    resolveStoreById(lookupStore.stores, props.storeId) ||
      (authStore.isStoreLocked ? authStore.userStore : null),
  ),
)

const selectedCategoryId = ref('all')
const isDrawerOpen = ref(false)
let hoverCloseTimer = null

const shouldHideOutOfStock = computed(() => Boolean(authStore.user?.stock_control))

const getItemAvailableStock = (item) => {
  if (!item) return 0
  if (props.isBatchesEnabled && props.resolveItemUsesBatchTracking(item)) {
    return Number(item.sellable_stock ?? 0)
  }
  return Number(item.current_stock ?? item.stock ?? 0)
}

const getItemCategoryId = (item) => {
  const raw = item?.category_id ?? item?.category?.id ?? null
  return raw !== null && raw !== undefined && raw !== '' ? Number(raw) : null
}

// الأصناف المتاحة للبيع السريع مع احترام إعداد ضبط المخزون
const sellableItems = computed(() => {
  const list = Array.isArray(lookupStore.items) ? lookupStore.items : []
  if (!shouldHideOutOfStock.value) return list

  return list.filter((item) => {
    if (item.is_composite || item.item_type === 'service') return true
    return getItemAvailableStock(item) > 0.0001
  })
})

// بناء خريطة التصنيفات الفرعية ليشمل التصنيف الأب أصناف فروعه تلقائياً
const categoryDescendantsMap = computed(() => {
  const categories = Array.isArray(lookupStore.categories) ? lookupStore.categories : []
  const childrenByParent = new Map()

  categories.forEach((cat) => {
    const parentId =
      cat.parent_id !== null && cat.parent_id !== undefined && cat.parent_id !== ''
        ? Number(cat.parent_id)
        : null
    if (parentId !== null) {
      if (!childrenByParent.has(parentId)) {
        childrenByParent.set(parentId, [])
      }
      childrenByParent.get(parentId).push(Number(cat.id))
    }
  })

  const map = new Map()
  const collectIds = (rootId) => {
    if (map.has(rootId)) return map.get(rootId)
    const visited = new Set([rootId])
    const queue = [rootId]
    while (queue.length > 0) {
      const curr = queue.shift()
      const children = childrenByParent.get(curr) || []
      children.forEach((childId) => {
        if (!visited.has(childId)) {
          visited.add(childId)
          queue.push(childId)
        }
      })
    }
    map.set(rootId, visited)
    return visited
  }

  categories.forEach((cat) => collectIds(Number(cat.id)))
  return map
})

// التصنيفات التي تحتوي على أصناف متاحة فقط (مع عدد الأصناف)
const categoryPills = computed(() => {
  const categories = Array.isArray(lookupStore.categories) ? lookupStore.categories : []
  const pills = []
  const seenIds = new Set()

  categories.forEach((cat) => {
    if (cat.is_active === false || cat.is_active === 0) return
    const catId = Number(cat.id)
    if (seenIds.has(catId)) return
    seenIds.add(catId)

    const matchingSet = categoryDescendantsMap.value.get(catId) || new Set([catId])
    const count = sellableItems.value.filter((item) => {
      const itemCatId = getItemCategoryId(item)
      return itemCatId !== null && matchingSet.has(itemCatId)
    }).length

    if (count > 0) {
      pills.push({
        id: catId,
        name: cat.name,
        count,
      })
    }
  })

  // احتياط في حال وجدت أصناف بتصنيف غير موجود في قائمة التصنيفات المحمّلة
  if (pills.length === 0) {
    const fallbackMap = new Map()
    sellableItems.value.forEach((item) => {
      const itemCatId = getItemCategoryId(item)
      if (itemCatId !== null) {
        const entry = fallbackMap.get(itemCatId) || {
          id: itemCatId,
          name: item.category_name || item.category?.name || `تصنيف #${itemCatId}`,
          count: 0,
        }
        entry.count += 1
        fallbackMap.set(itemCatId, entry)
      }
    })
    fallbackMap.forEach((val) => pills.push(val))
  }

  return pills
})

watch(categoryPills, (pills) => {
  if (
    selectedCategoryId.value !== 'all' &&
    !pills.some((p) => Number(p.id) === Number(selectedCategoryId.value))
  ) {
    selectedCategoryId.value = 'all'
  }
})

// الأصناف الظاهرة حسب التصنيف المختار
const visibleItems = computed(() => {
  if (selectedCategoryId.value === 'all') {
    return sellableItems.value
  }
  const catId = Number(selectedCategoryId.value)
  const matchingSet = categoryDescendantsMap.value.get(catId) || new Set([catId])
  return sellableItems.value.filter((item) => {
    const itemCatId = getItemCategoryId(item)
    return itemCatId !== null && matchingSet.has(itemCatId)
  })
})

const getDefaultUnitLabel = (item) => {
  const u = getDefaultUnitForStore(item, isWholesaleStore.value, prefersLargestUnit.value)
  return u?.unit_name || u?.name || ''
}

const getQtyInInvoice = (itemId) => {
  return Number(props.quickItemQtyMap?.[Number(itemId)] || 0)
}

const formatQtyBadge = (qty) => {
  if (!qty) return '0'
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '')
}

const formatStockLabel = (item) => {
  if (item.item_type === 'service') return 'خدمة'
  if (item.is_composite) return 'تجميعي'
  const field = props.isBatchesEnabled && props.resolveItemUsesBatchTracking(item)
    ? 'sellable_stock'
    : 'current_stock'
  return getDisplayStockInfo(item, isWholesaleStore.value, field).label
}

const isLowStock = (item) => {
  if (item.item_type === 'service' || item.is_composite) return false
  return getItemAvailableStock(item) <= 0
}

// إدارة فتح وإغلاق اللوحة المنزلقة الذكية في وضع الـ Drawer
const isEffectiveDrawerOpen = computed(() => {
  return props.mode === 'drawer' && (props.pinned || isDrawerOpen.value)
})

const isCatalogVisible = computed(() => {
  return props.mode === 'split' || isEffectiveDrawerOpen.value
})

const asideClass = computed(() => {
  if (props.mode === 'split') {
    return 'invoice-stage-3d rounded-2xl flex flex-col overflow-hidden lg:sticky lg:top-3 lg:max-h-[calc(100vh-5.5rem)]'
  }
  return 'fixed top-16 bottom-14 left-0 z-40 w-[min(92vw,470px)] bg-surface-section border-r-2 border-primary/40 shadow-2xl rounded-r-2xl flex flex-col overflow-hidden'
})

const gridColumnsClass = computed(() => {
  return props.mode === 'split' ? 'grid-cols-2 xl:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
})

const clearHoverTimer = () => {
  if (hoverCloseTimer) {
    clearTimeout(hoverCloseTimer)
    hoverCloseTimer = null
  }
}

const openDrawerOnHover = () => {
  if (props.mode !== 'drawer') return
  clearHoverTimer()
  isDrawerOpen.value = true
}

const scheduleDrawerClose = () => {
  if (props.mode !== 'drawer' || props.pinned) return
  clearHoverTimer()
  hoverCloseTimer = setTimeout(() => {
    isDrawerOpen.value = false
  }, 280)
}

const toggleDrawerClick = () => {
  if (props.mode !== 'drawer') return
  clearHoverTimer()
  if (props.pinned) {
    emit('toggle-pin')
    isDrawerOpen.value = false
  } else {
    isDrawerOpen.value = !isDrawerOpen.value
  }
}

const closeDrawerManually = () => {
  if (props.pinned) {
    emit('toggle-pin')
  }
  isDrawerOpen.value = false
}

const handleKeydown = (e) => {
  if (e.key === 'Escape' && props.mode === 'drawer' && isDrawerOpen.value && !props.pinned) {
    isDrawerOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  clearHoverTimer()
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <!-- الشريط الطرفي البارز على الحافة اليسرى في وضع اللوحة المنزلقة -->
  <button
    v-if="mode === 'drawer'"
    type="button"
    @mouseenter="openDrawerOnHover"
    @mouseleave="scheduleDrawerClose"
    @click="toggleDrawerClick"
    class="fixed left-0 top-1/2 -translate-y-1/2 z-40 flex flex-col items-center gap-2 py-3.5 px-2 rounded-r-2xl border border-l-0 border-primary/50 bg-surface-section text-text-primary shadow-xl hover:bg-primary hover:text-white transition-all duration-200 cursor-pointer group"
    title="مرّر الماوس أو انقر لفتح قائمة البيع السريع"
  >
    <span class="text-base leading-none">⚡</span>
    <span
      class="text-[11px] font-black tracking-wide [writing-mode:vertical-rl] rotate-180 select-none"
    >
      البيع السريع
    </span>
    <span
      v-if="invoiceLinesCount > 0"
      class="w-5 h-5 rounded-full bg-primary text-white group-hover:bg-white group-hover:text-primary text-[10px] font-mono font-black flex items-center justify-center shadow-2xs"
    >
      {{ invoiceLinesCount }}
    </span>
  </button>

  <!-- خلفية خفيفة للشاشات الصغيرة عند فتح اللوحة المنزلقة -->
  <div
    v-if="mode === 'drawer' && isEffectiveDrawerOpen && !pinned"
    @click="isDrawerOpen = false"
    class="fixed inset-0 bg-black/20 z-40 lg:hidden"
  ></div>

  <!-- حاوية الكتالوج (عمود مقسم في /pos أو لوحة منزلقة في شاشة المبيعات العادية) -->
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="-translate-x-full opacity-0"
    enter-to-class="translate-x-0 opacity-100"
    leave-active-class="transition duration-150 ease-in"
    leave-from-class="translate-x-0 opacity-100"
    leave-to-class="-translate-x-full opacity-0"
  >
    <aside
      v-if="isCatalogVisible"
      @mouseenter="openDrawerOnHover"
      @mouseleave="scheduleDrawerClose"
      :class="asideClass"
      dir="rtl"
    >
      <!-- ترويسة الكتالوج -->
      <div
        class="px-3.5 py-2.5 bg-surface-header/80 border-b border-surface-border flex items-center justify-between gap-2 shrink-0"
      >
        <div class="flex items-center gap-2">
          <span
            class="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shadow-2xs text-sm"
          >
            ⚡
          </span>
          <div>
            <h2 class="text-xs font-black text-text-primary leading-tight">كتالوج البيع السريع</h2>
            <p class="text-[10px] text-text-muted font-medium">
              اختر التصنيف ثم انقر على الصنف للإضافة الفورية
            </p>
          </div>
        </div>

        <div v-if="mode === 'split'" class="flex items-center gap-1.5">
          <span
            class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-surface-card text-text-secondary border border-surface-border"
          >
            {{ visibleItems.length }} صنف
          </span>
        </div>

        <div v-else class="flex items-center gap-1.5">
          <button
            type="button"
            @click="emit('toggle-pin')"
            :class="[
              'px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1',
              pinned
                ? 'bg-primary text-white border-primary shadow-2xs'
                : 'bg-surface-card text-text-secondary border-surface-border hover:border-primary/50 hover:text-text-primary',
            ]"
            :title="
              pinned ? 'إلغاء تثبيت اللوحة (العودة للانزلاق التلقائي)' : 'تثبيت اللوحة مفتوحة'
            "
          >
            <span>📌</span>
            <span>{{ pinned ? 'مثبّت' : 'تثبيت' }}</span>
          </button>

          <button
            type="button"
            @click="closeDrawerManually"
            class="w-7 h-7 rounded-lg border border-surface-border bg-surface-card text-text-muted hover:text-danger hover:border-danger/40 flex items-center justify-center text-xs font-bold cursor-pointer transition-colors"
            title="طيّ اللوحة"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- شريط التصنيفات في الأعلى -->
      <div
        v-if="categoryPills.length > 0"
        class="px-3 py-2 bg-surface-section border-b border-surface-border/80 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar shrink-0"
      >
        <button
          type="button"
          @click="selectedCategoryId = 'all'"
          :class="[
            'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 border',
            selectedCategoryId === 'all'
              ? 'bg-primary text-white border-primary shadow-2xs font-black'
              : 'bg-surface-ground text-text-secondary border-surface-border hover:border-primary/50 hover:text-text-primary',
          ]"
        >
          <span>الكل</span>
          <span
            class="text-[10px] px-1.5 rounded-full font-mono"
            :class="
              selectedCategoryId === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-surface-card text-text-muted'
            "
          >
            {{ sellableItems.length }}
          </span>
        </button>

        <button
          v-for="cat in categoryPills"
          :key="cat.id"
          type="button"
          @click="selectedCategoryId = cat.id"
          :class="[
            'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 border',
            Number(selectedCategoryId) === Number(cat.id)
              ? 'bg-primary text-white border-primary shadow-2xs font-black'
              : 'bg-surface-ground text-text-secondary border-surface-border hover:border-primary/50 hover:text-text-primary',
          ]"
        >
          <span class="truncate max-w-[130px]">{{ cat.name }}</span>
          <span
            class="text-[10px] px-1.5 rounded-full font-mono"
            :class="
              Number(selectedCategoryId) === Number(cat.id)
                ? 'bg-white/20 text-white'
                : 'bg-surface-card text-text-muted'
            "
          >
            {{ cat.count }}
          </span>
        </button>
      </div>

      <!-- شبكة بطاقات الأصناف -->
      <div class="p-3 flex-1 overflow-y-auto custom-scrollbar bg-surface-ground/45">
        <div v-if="!storeId" class="py-10 text-center text-xs font-bold text-text-muted">
          يرجى اختيار المخزن أولاً لعرض الأصناف المتاحة.
        </div>

        <div
          v-else-if="lookupStore.itemsLoading && sellableItems.length === 0"
          :class="['grid gap-2.5', gridColumnsClass]"
        >
          <div
            v-for="n in 6"
            :key="n"
            class="h-24 rounded-xl bg-surface-card border border-surface-border animate-pulse"
          ></div>
        </div>

        <div
          v-else-if="visibleItems.length === 0"
          class="py-10 text-center space-y-1 text-text-muted"
        >
          <p class="text-xs font-bold">لا توجد أصناف متاحة للعرض في هذا التصنيف.</p>
        </div>

        <div v-else :class="['grid gap-2.5', gridColumnsClass]">
          <div
            v-for="item in visibleItems"
            :key="item.id"
            role="button"
            tabindex="0"
            @click="emit('select-item', item)"
            @keydown.enter.prevent="emit('select-item', item)"
            @keydown.space.prevent="emit('select-item', item)"
            :class="[
              'group relative rounded-xl border p-2.5 text-right transition-all duration-150 select-none cursor-pointer flex flex-col justify-between min-h-[104px] bg-surface-card hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/30',
              getQtyInInvoice(item.id) > 0
                ? 'border-primary ring-2 ring-primary/20 shadow-sm'
                : 'border-surface-border hover:border-primary/60',
            ]"
          >
            <!-- شارة الكمية الحالية في الفاتورة -->
            <span
              v-if="getQtyInInvoice(item.id) > 0"
              class="absolute -top-2 -left-1.5 px-2 py-0.5 rounded-full bg-primary text-white text-[10px] font-mono font-black shadow-sm z-10"
            >
              ×{{ formatQtyBadge(getQtyInInvoice(item.id)) }}
            </span>

            <!-- الاسم والوحدة -->
            <div class="space-y-1">
              <p class="text-xs font-black text-text-primary leading-snug line-clamp-2">
                {{ item.name }}
              </p>
              <span
                v-if="getDefaultUnitLabel(item)"
                class="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-surface-ground text-text-muted border border-surface-border/70"
              >
                {{ getDefaultUnitLabel(item) }}
              </span>
            </div>

            <!-- السعر والمخزون وأزرار -/+ -->
            <div
              class="mt-2 pt-1.5 border-t border-surface-border/60 flex items-center justify-between gap-1"
            >
              <div class="flex flex-col">
                <span class="text-xs font-mono font-black text-primary leading-none">
                  {{ formatNumber(getQuickItemPrice(item)) }}
                </span>
                <span
                  class="text-[10px] font-bold mt-1"
                  :class="
                    item.item_type === 'service'
                      ? 'text-info'
                      : item.is_composite
                        ? 'text-primary'
                        : isLowStock(item)
                          ? 'text-danger'
                          : 'text-success'
                  "
                >
                  <template v-if="item.item_type === 'service' || item.is_composite">
                    {{ formatStockLabel(item) }}
                  </template>
                  <template v-else> متاح: {{ formatStockLabel(item) }} </template>
                </span>
              </div>

              <!-- أزرار التحكم السريع بالكمية -->
              <div
                v-if="getQtyInInvoice(item.id) > 0"
                class="flex items-center gap-1"
                @click.stop
              >
                <button
                  type="button"
                  @click="emit('decrement-item', item)"
                  class="w-6 h-6 rounded-lg border border-surface-border bg-surface-ground text-danger hover:bg-danger hover:text-white hover:border-danger flex items-center justify-center font-black text-xs transition-colors cursor-pointer"
                  title="إنقاص الكمية"
                >
                  -
                </button>
                <button
                  type="button"
                  @click="emit('select-item', item)"
                  class="w-6 h-6 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary hover:text-white flex items-center justify-center font-black text-xs transition-colors cursor-pointer"
                  title="زيادة الكمية"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- شريط ملخص سريع أسفل اللوحة المنزلقة -->
      <div
        v-if="mode === 'drawer'"
        class="px-3.5 py-2 bg-surface-section border-t border-surface-border flex items-center justify-between text-xs shrink-0"
      >
        <span class="font-bold text-text-secondary">
          الأصناف المضافة:
          <span class="font-mono font-black text-text-primary">{{ invoiceLinesCount }}</span>
        </span>
        <span class="font-bold text-text-secondary">
          صافي الفاتورة:
          <span class="font-mono font-black text-primary text-sm">
            {{ formatNumber(grandTotal) }}
          </span>
        </span>
      </div>
    </aside>
  </Transition>
</template>
