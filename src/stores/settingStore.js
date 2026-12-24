import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import settingService from '@/services/settingService'

function toBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || value === 'true') return true
  if (value === 0 || value === '0' || value === 'false') return false
  return fallback
}

function toPositiveInteger(value, fallback = 90) {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? Math.trunc(num) : fallback
}

function normalizeLogoPath(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

function normalizePhones(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean)
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return [value.trim()]
  }
  return []
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

const DEFAULT_PRINT_PRIMARY_COLOR = '#f97316'
const DEFAULT_PRINT_SECONDARY_COLOR = '#334155'

function normalizeColor(value, fallback) {
  const color = normalizeText(value)
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback
}

export const useSettingStore = defineStore('setting', () => {
  // --- State ---
  const settings = ref([])
  const groupedSettings = ref({})
  const runtimeSettings = ref({
    company_name: '',
    company_logo: null,
    company_phones: [],
    company_address: '',
    company_tax_number: '',
    print_invoice_footer_text: '',
    print_show_tax_number: false,
    print_show_phone: true,
    print_receipt_width: 80,
    print_bordered_invoice_enabled: false,
    print_business_activity: '',
    print_manager_line: '',
    print_payment_line: '',
    print_primary_color: DEFAULT_PRINT_PRIMARY_COLOR,
    print_secondary_color: DEFAULT_PRINT_SECONDARY_COLOR,
    print_amount_in_words: true,
    inventory_enable_batches: false,
    inventory_expiry_warning_days: 90,
    inventory_block_expired_sale: true,
    inventory_blind_count: false,
    sales_enable_installments: false,
    sales_installment_default_interval_days: 7,
    sales_enable_representatives: false,
  })
  const runtimeLoaded = ref(false)
  const runtimeLoading = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const uploadingLogo = ref(false)
  const error = ref(null)
  const validationErrors = ref(null)

  let runtimePromise = null

  // --- Computed Runtime Getters ---
  const companyName = computed(() => runtimeSettings.value.company_name || '')
  const companyLogoUrl = computed(() =>
    settingService.getLogoUrl(runtimeSettings.value.company_logo),
  )
  const companyPhones = computed(() =>
    Array.isArray(runtimeSettings.value.company_phones)
      ? runtimeSettings.value.company_phones
      : [],
  )
  const companyAddress = computed(() => runtimeSettings.value.company_address || '')
  const companyTaxNumber = computed(() => runtimeSettings.value.company_tax_number || '')
  const printInvoiceFooterText = computed(
    () => runtimeSettings.value.print_invoice_footer_text || '',
  )
  const printShowTaxNumber = computed(() => Boolean(runtimeSettings.value.print_show_tax_number))
  const printShowPhone = computed(() => Boolean(runtimeSettings.value.print_show_phone))
  const printReceiptWidth = computed(() => {
    const width = toPositiveInteger(runtimeSettings.value.print_receipt_width, 80)
    return width === 57 || width === 58 ? 58 : 80
  })
  const isBorderedInvoiceEnabled = computed(() =>
    Boolean(runtimeSettings.value.print_bordered_invoice_enabled),
  )
  const printBusinessActivity = computed(() => runtimeSettings.value.print_business_activity || '')
  const printManagerLine = computed(() => runtimeSettings.value.print_manager_line || '')
  const printPaymentLine = computed(() => runtimeSettings.value.print_payment_line || '')
  const printPrimaryColor = computed(() => runtimeSettings.value.print_primary_color)
  const printSecondaryColor = computed(() => runtimeSettings.value.print_secondary_color)
  const printAmountInWords = computed(() => Boolean(runtimeSettings.value.print_amount_in_words))
  const isBatchesEnabled = computed(() => Boolean(runtimeSettings.value.inventory_enable_batches))
  const expiryWarningDays = computed(() =>
    toPositiveInteger(runtimeSettings.value.inventory_expiry_warning_days, 90),
  )
  const blockExpiredSale = computed(() =>
    Boolean(runtimeSettings.value.inventory_block_expired_sale),
  )
  const isBlindCountEnabled = computed(() => Boolean(runtimeSettings.value.inventory_blind_count))
  const isInstallmentsEnabled = computed(() =>
    Boolean(runtimeSettings.value.sales_enable_installments),
  )
  const installmentDefaultIntervalDays = computed(() => {
    const days = toPositiveInteger(runtimeSettings.value.sales_installment_default_interval_days, 7)
    return days > 0 ? days : 7
  })
  const isRepresentativesEnabled = computed(() =>
    Boolean(runtimeSettings.value.sales_enable_representatives),
  )

  // --- Internal Helpers ---
  function syncRuntimeFromSettings(settingsList) {
    if (!Array.isArray(settingsList) || settingsList.length === 0) return

    const map = new Map(settingsList.map((item) => [item.key, item.value]))

    if (map.has('company_name')) {
      const rawName = map.get('company_name')
      runtimeSettings.value.company_name = typeof rawName === 'string' ? rawName : ''
    }

    if (map.has('company_logo')) {
      runtimeSettings.value.company_logo = normalizeLogoPath(map.get('company_logo'))
    }

    if (map.has('company_phones')) {
      runtimeSettings.value.company_phones = normalizePhones(map.get('company_phones'))
    }

    if (map.has('company_address')) {
      const rawAddress = map.get('company_address')
      runtimeSettings.value.company_address = typeof rawAddress === 'string' ? rawAddress : ''
    }

    if (map.has('company_tax_number')) {
      const rawTax = map.get('company_tax_number')
      runtimeSettings.value.company_tax_number = typeof rawTax === 'string' ? rawTax : ''
    }

    if (map.has('print_invoice_footer_text')) {
      const rawFooter = map.get('print_invoice_footer_text')
      runtimeSettings.value.print_invoice_footer_text =
        typeof rawFooter === 'string' ? rawFooter : ''
    }

    if (map.has('print_show_tax_number')) {
      runtimeSettings.value.print_show_tax_number = toBoolean(
        map.get('print_show_tax_number'),
        false,
      )
    }

    if (map.has('print_show_phone')) {
      runtimeSettings.value.print_show_phone = toBoolean(map.get('print_show_phone'), true)
    }

    if (map.has('print_receipt_width')) {
      runtimeSettings.value.print_receipt_width = toPositiveInteger(
        map.get('print_receipt_width'),
        80,
      )
    }

    if (map.has('print_bordered_invoice_enabled')) {
      runtimeSettings.value.print_bordered_invoice_enabled = toBoolean(
        map.get('print_bordered_invoice_enabled'),
        false,
      )
    }

    for (const key of ['print_business_activity', 'print_manager_line', 'print_payment_line']) {
      if (map.has(key)) {
        runtimeSettings.value[key] = normalizeText(map.get(key))
      }
    }

    if (map.has('print_primary_color')) {
      runtimeSettings.value.print_primary_color = normalizeColor(
        map.get('print_primary_color'),
        DEFAULT_PRINT_PRIMARY_COLOR,
      )
    }

    if (map.has('print_secondary_color')) {
      runtimeSettings.value.print_secondary_color = normalizeColor(
        map.get('print_secondary_color'),
        DEFAULT_PRINT_SECONDARY_COLOR,
      )
    }

    if (map.has('print_amount_in_words')) {
      runtimeSettings.value.print_amount_in_words = toBoolean(
        map.get('print_amount_in_words'),
        true,
      )
    }

    if (map.has('inventory_enable_batches')) {
      runtimeSettings.value.inventory_enable_batches = toBoolean(
        map.get('inventory_enable_batches'),
        false,
      )
      runtimeLoaded.value = true
    }

    if (map.has('inventory_expiry_warning_days')) {
      runtimeSettings.value.inventory_expiry_warning_days = toPositiveInteger(
        map.get('inventory_expiry_warning_days'),
        90,
      )
    }

    if (map.has('inventory_block_expired_sale')) {
      runtimeSettings.value.inventory_block_expired_sale = toBoolean(
        map.get('inventory_block_expired_sale'),
        true,
      )
    }

    if (map.has('inventory_blind_count')) {
      runtimeSettings.value.inventory_blind_count = toBoolean(
        map.get('inventory_blind_count'),
        false,
      )
    }

    if (map.has('sales_enable_installments')) {
      runtimeSettings.value.sales_enable_installments = toBoolean(
        map.get('sales_enable_installments'),
        false,
      )
    }

    if (map.has('sales_installment_default_interval_days')) {
      const days = toPositiveInteger(map.get('sales_installment_default_interval_days'), 7)
      runtimeSettings.value.sales_installment_default_interval_days = days > 0 ? days : 7
    }

    if (map.has('sales_enable_representatives')) {
      runtimeSettings.value.sales_enable_representatives = toBoolean(
        map.get('sales_enable_representatives'),
        false,
      )
    }
  }

  // --- Getters / Helper ---
  /**
   * استرجاع قيمة إعداد محدد مباشرة بواسطة المفتاح مع دعم قيمة افتراضية
   * يبحث أولاً في الإعدادات الكاملة ثم في إعدادات التشغيل العامة
   */
  function get(key, defaultValue = null) {
    const item = settings.value.find((s) => s.key === key)
    if (item && item.value !== null && item.value !== undefined) {
      return item.value
    }

    if (Object.prototype.hasOwnProperty.call(runtimeSettings.value, key)) {
      const runtimeVal = runtimeSettings.value[key]
      if (runtimeVal !== null && runtimeVal !== undefined) {
        return runtimeVal
      }
    }

    return defaultValue
  }

  // --- Actions ---
  /**
   * جلب إعدادات التشغيل العامة غير الحساسة مرة واحدة وتخزينها لجميع الشاشات
   */
  async function fetchRuntimeSettings(force = false) {
    if (runtimeLoaded.value && !force) {
      return runtimeSettings.value
    }

    if (runtimePromise && !force) {
      return runtimePromise
    }

    runtimeLoading.value = true

    const request = settingService
      .getRuntimeSettings()
      .then((response) => {
        const data = response.data?.data || {}
        const intervalDays = toPositiveInteger(data.sales_installment_default_interval_days, 7)

        runtimeSettings.value = {
          company_name: typeof data.company_name === 'string' ? data.company_name : '',
          company_logo: normalizeLogoPath(data.company_logo),
          company_phones: normalizePhones(data.company_phones),
          company_address: typeof data.company_address === 'string' ? data.company_address : '',
          company_tax_number:
            typeof data.company_tax_number === 'string' ? data.company_tax_number : '',
          print_invoice_footer_text:
            typeof data.print_invoice_footer_text === 'string'
              ? data.print_invoice_footer_text
              : '',
          print_show_tax_number: toBoolean(data.print_show_tax_number, false),
          print_show_phone: toBoolean(data.print_show_phone, true),
          print_receipt_width: toPositiveInteger(data.print_receipt_width, 80),
          print_bordered_invoice_enabled: toBoolean(data.print_bordered_invoice_enabled, false),
          print_business_activity: normalizeText(data.print_business_activity),
          print_manager_line: normalizeText(data.print_manager_line),
          print_payment_line: normalizeText(data.print_payment_line),
          print_primary_color: normalizeColor(
            data.print_primary_color,
            DEFAULT_PRINT_PRIMARY_COLOR,
          ),
          print_secondary_color: normalizeColor(
            data.print_secondary_color,
            DEFAULT_PRINT_SECONDARY_COLOR,
          ),
          print_amount_in_words: toBoolean(data.print_amount_in_words, true),
          inventory_enable_batches: toBoolean(data.inventory_enable_batches, false),
          inventory_expiry_warning_days: toPositiveInteger(data.inventory_expiry_warning_days, 90),
          inventory_block_expired_sale: toBoolean(data.inventory_block_expired_sale, true),
          inventory_blind_count: toBoolean(data.inventory_blind_count, false),
          sales_enable_installments: toBoolean(data.sales_enable_installments, false),
          sales_installment_default_interval_days: intervalDays > 0 ? intervalDays : 7,
          sales_enable_representatives: toBoolean(data.sales_enable_representatives, false),
        }
        runtimeLoaded.value = true
        return runtimeSettings.value
      })
      .catch((err) => {
        console.error('فشل في جلب إعدادات التشغيل العامة:', err)
        return runtimeSettings.value
      })
      .finally(() => {
        if (runtimePromise === request) {
          runtimeLoading.value = false
          runtimePromise = null
        }
      })

    runtimePromise = request
    return request
  }

  /**
   * جلب الإعدادات من الخادم وتخزينها بالشكل المسطح والمبوب
   */
  async function fetchSettings(group = null) {
    loading.value = true
    error.value = null
    try {
      const response = await settingService.getSettings(group)
      settings.value = response.data.data || []
      groupedSettings.value = response.data.grouped || {}
      syncRuntimeFromSettings(settings.value)
      return response.data
    } catch (err) {
      error.value = 'فشل في جلب إعدادات النظام.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * حفظ وتحديث حزمة الإعدادات دفعة واحدة
   */
  async function updateSettings(settingsPayload) {
    saving.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await settingService.updateSettings({
        settings: settingsPayload,
      })
      settings.value = response.data.data || []
      groupedSettings.value = response.data.grouped || {}
      syncRuntimeFromSettings(settings.value)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في حفظ وتحديث الإعدادات.'
      console.error(err)
      throw err
    } finally {
      saving.value = false
    }
  }

  /**
   * رفع وتحديث شعار الشركة
   */
  async function uploadCompanyLogo(file) {
    uploadingLogo.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await settingService.uploadLogo(file)
      settings.value = response.data.data || []
      groupedSettings.value = response.data.grouped || {}
      syncRuntimeFromSettings(settings.value)
      return response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors
      }
      error.value = err.response?.data?.message || 'فشل في رفع شعار الشركة.'
      console.error(err)
      throw err
    } finally {
      uploadingLogo.value = false
    }
  }

  /**
   * حذف شعار الشركة الحالي
   */
  async function deleteCompanyLogo() {
    uploadingLogo.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = await settingService.deleteLogo()
      settings.value = response.data.data || []
      groupedSettings.value = response.data.grouped || {}
      syncRuntimeFromSettings(settings.value)
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في حذف شعار الشركة.'
      console.error(err)
      throw err
    } finally {
      uploadingLogo.value = false
    }
  }

  return {
    settings,
    groupedSettings,
    runtimeSettings,
    runtimeLoaded,
    runtimeLoading,
    companyName,
    companyLogoUrl,
    companyPhones,
    companyAddress,
    companyTaxNumber,
    printInvoiceFooterText,
    printShowTaxNumber,
    printShowPhone,
    printReceiptWidth,
    isBorderedInvoiceEnabled,
    printBusinessActivity,
    printManagerLine,
    printPaymentLine,
    printPrimaryColor,
    printSecondaryColor,
    printAmountInWords,
    isBatchesEnabled,
    expiryWarningDays,
    blockExpiredSale,
    isBlindCountEnabled,
    isInstallmentsEnabled,
    installmentDefaultIntervalDays,
    isRepresentativesEnabled,
    loading,
    saving,
    uploadingLogo,
    error,
    validationErrors,
    get,
    fetchRuntimeSettings,
    fetchSettings,
    updateSettings,
    uploadCompanyLogo,
    deleteCompanyLogo,
  }
})
