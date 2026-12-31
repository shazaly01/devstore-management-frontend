// src/composables/useListQueryState.js
import { ref, computed, watch, toValue, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const OPENED_ROW_KEY = 'openedRowId'

const asText = (value) => (value === null || value === undefined ? '' : String(value))

/**
 * حفظ فلاتر القائمة ورقم صفحتها في رابط الشاشة، حتى تعود كما كانت بعد فتح سجل والرجوع منه أو تحديث المتصفح.
 *
 * @param {Object} fields تعريف الفلاتر: { key: { default, type: 'number'?, locked? } }
 *   - default: القيمة الافتراضية (قيمة أو دالة)، ولا تُكتب في الرابط
 *   - type: 'number' لمعرّفات القوائم المنسدلة التي تُطابق كأرقام
 *   - locked: قيمة مثبتة للمستخدم لا يغيّرها الرابط
 * @param {Function} onExternalChange تُستدعى عند تغيّر الرابط من خارج الشاشة (القائمة الجانبية أو أزرار المتصفح)
 */
export function useListQueryState(fields, onExternalChange) {
  const route = useRoute()
  const router = useRouter()
  const keys = Object.keys(fields)
  let isActive = true

  const parseField = (key, query) => {
    const { type, locked, default: defaultValue } = fields[key]
    if (toValue(locked) || !(key in query)) return toValue(defaultValue)

    const raw = asText(Array.isArray(query[key]) ? query[key][0] : query[key])
    if (type !== 'number' || raw === '') return raw

    const number = Number(raw)
    return Number.isInteger(number) && number > 0 ? number : toValue(defaultValue)
  }

  const parsePage = (query) => {
    const number = Number(query.page)
    return Number.isInteger(number) && number > 0 ? number : 1
  }

  const filters = Object.fromEntries(keys.map((key) => [key, ref(parseField(key, route.query))]))
  const page = ref(parsePage(route.query))

  const isChanged = (key) =>
    !toValue(fields[key].locked) &&
    asText(filters[key].value) !== asText(toValue(fields[key].default))

  const hasActiveFilters = computed(() => keys.some(isChanged))

  const resetFilters = () => {
    keys.forEach((key) => {
      filters[key].value = toValue(fields[key].default)
    })
    page.value = 1
  }

  /** كتابة الحالة الحالية في الرابط دون إضافة خطوة جديدة لسجل المتصفح */
  const syncUrl = async () => {
    if (!isActive) return

    const query = {}
    keys.filter(isChanged).forEach((key) => {
      query[key] = asText(filters[key].value)
    })
    if (page.value > 1) query.page = String(page.value)

    await router.replace({ query })
  }

  /** تُستدعى قبل فتح سجل من القائمة، لتمييز صفه عند الرجوع */
  const rememberOpenedRow = async (id) => {
    await syncUrl()
    window.history.replaceState({ ...window.history.state, [OPENED_ROW_KEY]: id }, '')
  }

  /** قراءة آخر سجل فُتح من هذه القائمة مرة واحدة فقط */
  const takeOpenedRow = () => {
    const id = window.history.state?.[OPENED_ROW_KEY] ?? null
    if (id !== null) {
      window.history.replaceState({ ...window.history.state, [OPENED_ROW_KEY]: null }, '')
    }
    return id
  }

  // flush: 'post' حتى تكون خصائص المسار الجديد (القيم الافتراضية) قد وصلت للشاشة قبل المقارنة
  watch(
    () => route.fullPath,
    () => {
      const nextPage = parsePage(route.query)
      const nextValues = keys.map((key) => parseField(key, route.query))
      const isSame =
        nextPage === page.value &&
        keys.every((key, index) => asText(nextValues[index]) === asText(filters[key].value))
      if (isSame) return

      keys.forEach((key, index) => {
        filters[key].value = nextValues[index]
      })
      page.value = nextPage
      onExternalChange?.()
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => {
    isActive = false
  })

  return {
    filters,
    page,
    hasActiveFilters,
    resetFilters,
    syncUrl,
    rememberOpenedRow,
    takeOpenedRow,
  }
}

/**
 * الرجوع من شاشة النموذج إلى القائمة التي فُتح منها بنفس فلاترها، أو إلى القائمة الافتراضية إن فُتح برابط مباشر.
 *
 * @param {string} fallbackPath مسار القائمة الافتراضية
 * @param {string[]} listRouteNames أسماء مسارات القوائم المسموح بالرجوع إليها
 */
export function useReturnToList(fallbackPath, listRouteNames) {
  const router = useRouter()

  return () => {
    const previousPath = router.options.history.state.back
    if (
      typeof previousPath === 'string' &&
      listRouteNames.includes(router.resolve(previousPath).name)
    ) {
      router.back()
    } else {
      router.push(fallbackPath)
    }
  }
}
