// src/composables/useSaleFormLogic.js
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useSaleStore } from '@/stores/saleStore'
import { useItemStore } from '@/stores/itemStore'
import { useAuthStore } from '@/stores/authStore'
import { useCustomerStore } from '@/stores/customerStore'
import { useDynamicDetails } from '@/composables/useDynamicDetails'
import { useToast } from 'vue-toastification'

export function useSaleFormLogic() {
  const router = useRouter()
  const route = useRoute()
  const toast = useToast()

  const saleStore = useSaleStore()
  const itemStore = useItemStore()
  const authStore = useAuthStore()
  const customerStore = useCustomerStore()

  // إرجاع تاريخ اليوم بالتوقيت المحلي بصيغة YYYY-MM-DD لتفادي انزياح المنطقة الزمنية
  const getTodayDateString = () => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  // صلاحية منح الخصم في المبيعات
  const canApplyDiscount = computed(() => authStore.can('sale.discount'))

  // مفتاح تخزين تفضيل المعاينة التلقائية في ذاكرة المتصفح
  const STORAGE_KEY_AUTO_PREVIEW = 'panda_pos_auto_preview'

  // خيار المعاينة التلقائية بعد الترحيل (يُقرأ افتراضياً من المتصفح، وافتراضياً مفعل true)
  const autoPreviewAfterSave = ref(
    localStorage.getItem(STORAGE_KEY_AUTO_PREVIEW) !== null
      ? localStorage.getItem(STORAGE_KEY_AUTO_PREVIEW) === 'true'
      : true,
  )

  watch(autoPreviewAfterSave, (newVal) => {
    localStorage.setItem(STORAGE_KEY_AUTO_PREVIEW, String(newVal))
  })

  // حالات التحكم بنافذة المعاينة المنبثقة
  const isPreviewModalOpen = ref(false)
  const previewSaleData = ref(null)
  const lastSavedSale = ref(null)

  // تمييز ما إذا كانت الشاشة مفتوحة في وضع التعديل
  const isEdit = computed(() => !isPos.value && !!route.params.id)

  // تحديد ما إذا كانت الشاشة مفتوحة لإنشاء مردود من فاتورة مباعة
  const isReturnFromInvoice = computed(() => !isPos.value && !!route.query.return_from)

  // تمييز وضع الكاشير ونقطة البيع المستقلة
  const isPos = computed(() => route.path === '/pos' || !!route.meta.isPos)

  // بوابة التحكم الهندسية لحالة استعداد البيانات في دورة الحياة (Lifecycle Guard)
  const isFormLoaded = ref(false)

  // إدارة وضع ملء الشاشة البرمجي للمتصفح (Fullscreen API)
  const isFullscreen = ref(false)

  // إنشاء قناة بث حية للمتصفح لمزامنة التحديثات اللحظية مع شاشة القائمة في الخلفية
  const posChannel =
    typeof window !== 'undefined' && 'BroadcastChannel' in window
      ? new BroadcastChannel('panda_pos_sales_channel')
      : null

  const form = ref({
    invoice_type: 'sale',
    parent_id: null,
    store_id: '',
    treasury_id: '',
    bank_id: '',
    cash_amount: 0,
    bank_amount: 0,
    payment_mode: 'bank',
    customer_id: '',
    invoice_date: getTodayDateString(),
    payment_type: 'card',
    discount_amount: 0,
    tax_amount: 0,
    customer_name_text: null,
    notes: '',
  })

  const items = ref([])

  // تحديث ملخص مبيعات المستخدم الحالي لليوم
  const refreshDailySummary = () => {
    return saleStore.fetchDailySummary()
  }

  // دالة تحديد العميل الافتراضي (عام / مباشر)
  const resolveDefaultCustomer = () => {
    const defaultCust = customerStore.customers?.find((c) => {
      const name = (c.name || c.display_label || '').trim()
      return name.includes('عميل عام') || name.includes('عميل مباشر')
    })
    return defaultCust ? defaultCust.id : ''
  }

  // التحقق مما إذا كان العميل المختار حالياً هو العميل الافتراضي (عام / مباشر)
  const isDefaultCustomer = (customerId) => {
    if (!customerId) return false
    const defaultId = resolveDefaultCustomer()
    if (defaultId && Number(customerId) === Number(defaultId)) return true

    const cust = customerStore.customers?.find((c) => Number(c.id) === Number(customerId))
    if (!cust) return false

    const name = (cust.name || cust.display_label || '').trim()
    return name.includes('عميل عام') || name.includes('عميل مباشر')
  }

  // تفريغ العميل الافتراضي عند وجود دفع آجل، وإعادته عند الرجوع للدفع الفوري إذا ظل الحقل فارغاً
  const syncCustomerWithCreditState = (hasCreditBalance) => {
    if (hasCreditBalance) {
      if (isDefaultCustomer(form.value.customer_id)) {
        form.value.customer_id = ''
      }
    } else if (!form.value.customer_id) {
      form.value.customer_id = resolveDefaultCustomer()
    }
  }

  // طريقة الدفع القديمة تبقى مؤثرة في المرتجعات فقط.
  watch(
    () => form.value.payment_type,
    (newType) => {
      if (form.value.invoice_type !== 'return') return

      if (newType === 'cash') {
        form.value.bank_id = ''
        form.value.treasury_id =
          isEdit.value && saleStore.currentSale?.treasury_id
            ? saleStore.currentSale.treasury_id
            : authStore.user?.treasury_id || ''
      } else if (newType === 'card') {
        form.value.treasury_id = ''
        form.value.bank_id =
          isEdit.value && saleStore.currentSale?.bank_id
            ? saleStore.currentSale.bank_id
            : authStore.user?.bank_id || ''
      } else if (newType === 'credit') {
        form.value.treasury_id = ''
        form.value.bank_id = ''
      }

      if (isFormLoaded.value && !form.value.parent_id) {
        syncCustomerWithCreditState(newType === 'credit')
      }
    },
  )

  // ضبط الحسابات الفرعية بما يتوافق مع أزرار الدفع الكامل.
  watch(
    () => form.value.payment_mode,
    (mode) => {
      if (form.value.invoice_type !== 'sale') return

      if (mode === 'cash') {
        form.value.bank_id = ''
        if (!form.value.treasury_id) {
          form.value.treasury_id = authStore.user?.treasury_id || ''
        }
      } else if (mode === 'bank') {
        form.value.treasury_id = ''
        if (!form.value.bank_id) {
          form.value.bank_id = authStore.user?.bank_id || ''
        }
      } else if (mode === 'credit') {
        form.value.treasury_id = ''
        form.value.bank_id = ''
      }
    },
  )

  // اختيار الخزينة أو البنك تلقائياً عند إدخال مبلغ في القناة المقابلة.
  watch(
    () => form.value.cash_amount,
    (amount) => {
      if (form.value.invoice_type !== 'sale') return

      if (Number(amount) > 0) {
        if (!form.value.treasury_id) {
          form.value.treasury_id = authStore.user?.treasury_id || ''
        }
      } else {
        form.value.treasury_id = ''
      }
    },
  )

  watch(
    () => form.value.bank_amount,
    (amount) => {
      if (form.value.invoice_type !== 'sale') return

      if (Number(amount) > 0) {
        if (!form.value.bank_id) {
          form.value.bank_id = authStore.user?.bank_id || ''
        }
      } else {
        form.value.bank_id = ''
      }
    },
  )

  // في وضع التقسيم يُحفظ payment_type القديم كقناة رئيسية للتوافق فقط.
  watch(
    () => [form.value.cash_amount, form.value.bank_amount, form.value.payment_mode],
    ([cashAmount, bankAmount, mode]) => {
      if (form.value.invoice_type !== 'sale' || mode !== 'split') return

      if (Number(bankAmount) > 0) {
        form.value.payment_type = 'card'
      } else if (Number(cashAmount) > 0) {
        form.value.payment_type = 'cash'
      } else {
        form.value.payment_type = 'credit'
      }
    },
  )

  const detailSchema = [
    // أعمدة مخفية
    {
      key: 'item_id',
      extractFromItem: (item) => item.id,
    },
    {
      key: 'available_units',
      defaultValue: [],
      extractFromItem: (item) => item.units || [],
    },
    {
      key: 'base_stock',
      extractFromItem: (item) => parseFloat(item.current_stock) || 0,
    },

    // أعمدة مرئية بالترتيب المحدث لنظام مبيعات التجزئة
    {
      key: 'item_id_display',
      label: 'رقم الصنف',
      widthClass: 'w-[15%]',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => (item.id ? `PRD-${item.id}` : ''),
    },
    {
      key: 'item_name',
      label: 'اسم الصنف التجاري المعتمد',
      widthClass: 'w-[30%]',
      readonly: true,
      type: 'text',
      extractFromItem: (item) => item.name || '',
    },
    {
      key: 'item_unit_id',
      label: 'وحدة البيع',
      slot: 'cell-item_unit_id',
      widthClass: 'w-[15%]',
      type: 'text',
      extractFromItem: (item) => item.units?.[0]?.id || '',
    },
    {
      key: 'quantity',
      label: 'الكمية المباعة',
      type: 'number',
      defaultValue: 1,
      widthClass: 'w-[12%]',
      slot: 'cell-quantity',
    },
    {
      key: 'unit_price',
      label: 'سعر الوحدة',
      type: 'number',
      defaultValue: 0,
      widthClass: 'w-[13%]',
      // استخراج السعر المبدئي تلقائياً بناءً على فئة العميل المختار
      extractFromItem: (item) => {
        const matchedUnit = item.units?.[0]
        if (!matchedUnit) return 0

        const currentCustomer = customerStore.customers?.find(
          (c) => c.id === form.value.customer_id,
        )
        const priceListId = currentCustomer ? currentCustomer.price_list_id : null

        const matchedPriceEntry =
          priceListId && matchedUnit.prices
            ? matchedUnit.prices.find((p) => p.price_list_id === priceListId)
            : null

        if (
          matchedPriceEntry &&
          matchedPriceEntry.price !== null &&
          matchedPriceEntry.price !== undefined
        ) {
          return matchedPriceEntry.price
        }

        return matchedUnit.price || 0
      },
      slot: 'cell-unit_price',
    },
    {
      key: 'grand_total',
      label: 'الإجمالي',
      type: 'calculated',
      readonly: true,
      summary: true,
      widthClass: 'w-[15%]',
      formula: (row) => {
        const q = parseFloat(row.quantity) || 0
        const p = parseFloat(row.unit_price) || 0
        return parseFloat((q * p).toFixed(4))
      },
      slot: 'cell-grand_total',
    },
    {
      key: 'available_stock',
      label: 'المخزون المتاح',
      type: 'calculated',
      readonly: true,
      widthClass: 'w-[10%]',
      formula: (row) => {
        if (row.base_stock === null || row.base_stock === undefined) return 0
        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        const factor = matchedUnit ? parseFloat(matchedUnit.conversion_factor) || 1 : 1
        return parseFloat((row.base_stock / factor).toFixed(2))
      },
    },
  ]

  const visibleTableSchema = computed(() => detailSchema.filter((col) => col.label))

  // ربط useDynamicDetails بالـ ref الأصلي
  const { createEmptyRow, handleItemSelected, removeRow } = useDynamicDetails(items, detailSchema, {
    uniqueKeys: ['item_id', 'item_unit_id'],
    mergeQtyKey: 'quantity',
  })

  const triggerAddNewEmptyLine = () => {
    items.value.push(createEmptyRow())
  }

  const handleGlobalItemSelect = (selectedItem) => {
    if (!selectedItem) return
    handleItemSelected(selectedItem)
  }

  const headerSubtotal = computed(() => {
    return items.value.reduce((sum, row) => sum + (parseFloat(row.grand_total) || 0), 0)
  })

  const headerGrandTotal = computed(() => {
    const sub = headerSubtotal.value
    const disc = parseFloat(form.value.discount_amount) || 0
    const tax = parseFloat(form.value.tax_amount) || 0
    return parseFloat(Math.max(0, sub - disc + tax).toFixed(4))
  })

  const roundCurrency = (value) => {
    const amount = Number(value)
    return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0
  }

  // مراقبة وجود رصيد آجل على الفاتورة لتفريغ العميل الافتراضي تلقائياً وإلزام اختيار عميل
  watch(
    () => [
      form.value.invoice_type,
      form.value.payment_mode,
      form.value.cash_amount,
      form.value.bank_amount,
      headerGrandTotal.value,
    ],
    ([invoiceType, paymentMode, cashAmount, bankAmount, grandTotal]) => {
      if (!isFormLoaded.value || invoiceType !== 'sale') return

      const total = roundCurrency(grandTotal)
      const paid = roundCurrency(roundCurrency(cashAmount) + roundCurrency(bankAmount))
      const hasCreditBalance =
        paymentMode === 'credit' || (paymentMode === 'split' && roundCurrency(total - paid) > 0)

      syncCustomerWithCreditState(hasCreditBalance)
    },
  )

  const resolveExistingPayment = (sale) => {
    const total = roundCurrency(sale.grand_total)
    const hasStoredAmounts =
      (sale.cash_amount !== null && sale.cash_amount !== undefined) ||
      (sale.bank_amount !== null && sale.bank_amount !== undefined)

    let cashAmount
    let bankAmount

    if (hasStoredAmounts) {
      cashAmount = roundCurrency(sale.cash_amount)
      bankAmount = roundCurrency(sale.bank_amount)
    } else {
      cashAmount = sale.payment_type === 'cash' ? total : 0
      bankAmount = sale.payment_type === 'card' ? total : 0
    }

    let paymentMode
    if (total === 0 && cashAmount === 0 && bankAmount === 0) {
      paymentMode =
        sale.payment_type === 'cash' ? 'cash' : sale.payment_type === 'card' ? 'bank' : 'credit'
    } else if (cashAmount === total && bankAmount === 0 && cashAmount > 0) {
      paymentMode = 'cash'
    } else if (bankAmount === total && cashAmount === 0 && bankAmount > 0) {
      paymentMode = 'bank'
    } else if (cashAmount === 0 && bankAmount === 0) {
      paymentMode = 'credit'
    } else {
      paymentMode = 'split'
    }

    return { cashAmount, bankAmount, paymentMode }
  }

  // في الدفع الكامل يبقى كامل الإجمالي على القناة المختارة عند تغيّر تفاصيل الفاتورة.
  watch(headerGrandTotal, (newTotal) => {
    if (form.value.invoice_type !== 'sale') return

    const total = roundCurrency(newTotal)
    if (form.value.payment_mode === 'bank') {
      form.value.cash_amount = 0
      form.value.bank_amount = total
    } else if (form.value.payment_mode === 'cash') {
      form.value.cash_amount = total
      form.value.bank_amount = 0
    } else if (form.value.payment_mode === 'credit') {
      form.value.cash_amount = 0
      form.value.bank_amount = 0
    }
  })

  const getValidationError = (path) => {
    return saleStore.validationErrors?.[path]?.[0] || null
  }

  // إعادة تعيين وتصفير الفاتورة تلقائياً للبدء الفوري بالفاتورة التالية في وضع الـ POS
  const resetFormForNextSale = async () => {
    // 1. تصفير عناصر الفاتورة
    items.value = []

    // 2. تصفير الحقول المالية مع الحفاظ التلقائي على المستودع والخزينة والبنك الافتراضيين
    form.value.invoice_type = 'sale'
    form.value.parent_id = null
    form.value.store_id = authStore.user?.store_id || form.value.store_id || ''
    form.value.treasury_id = authStore.user?.treasury_id || ''
    form.value.bank_id = authStore.user?.bank_id || ''
    form.value.cash_amount = 0
    form.value.bank_amount = 0
    form.value.payment_mode = 'bank'
    form.value.payment_type = 'card'
    form.value.discount_amount = 0
    form.value.tax_amount = 0
    form.value.customer_name_text = null
    form.value.notes = ''
    form.value.invoice_date = getTodayDateString()

    // 3. إعادة تعيين العميل الافتراضي
    form.value.customer_id = resolveDefaultCustomer()

    // 4. تحديث قائمة الأصناف للمستودع المعتمد للتأكد من جاهزية المخزون وفلترة ضبط المخزون
    if (form.value.store_id) {
      await itemStore.fetchItems(1, {
        is_active: 1,
        store_id: form.value.store_id,
        all: true,
        for_sale: 1,
      })
    }

    // 5. إذا كان النمط الحديث، يتم إنشاء سطر فارغ جاهز فوراً للإدخال
    const searchMode = localStorage.getItem('panda_sales_search_mode') || 'classic'
    if (searchMode === 'modern') {
      triggerAddNewEmptyLine()
    }

    // 6. إطلاق حدث مخصص لإعادة تركيز مؤشر الكتابة فوراً في حقل قراءة الباركود
    await nextTick()
    window.dispatchEvent(new CustomEvent('pos:focus-barcode'))
  }

  // التعامل مع أجهزة وشاشات العرض كاملة (Fullscreen API)
  const checkFullscreen = () => {
    isFullscreen.value = !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    )
  }

  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen.value) {
        const root = document.documentElement
        if (root.requestFullscreen) {
          await root.requestFullscreen()
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen()
        } else if (root.msRequestFullscreen) {
          await root.msRequestFullscreen()
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen()
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen()
        }
      }
    } catch (err) {
      console.warn('تعذر تبديل وضع ملء الشاشة برمجياً:', err)
    }
  }

  // خروج آمن من شاشة الكاشير والرجوع للنظام العادي
  const exitPosTerminal = async () => {
    if (isFullscreen.value) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        }
      } catch (e) {
        console.warn(e)
      }
    }

    // إذا كانت الشاشة مفتوحة عبر window.open بنافذة مستقلة، يتم إغلاقها فوراً
    if (window.opener) {
      window.close()
    } else {
      router.push('/app/sales')
    }
  }

  // فتح معاينة مسودة الفاتورة الحالية من واقع المدخلات المعروضة على الشاشة
  const openDraftPreview = () => {
    const validItems = items.value.filter((row) => row.item_id && row.item_unit_id)
    if (validItems.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل لمعاينة الفاتورة.')
      return
    }

    const currentCustomer = customerStore.customers?.find((c) => c.id === form.value.customer_id)

    previewSaleData.value = {
      ...form.value,
      id: isEdit.value ? route.params.id : null,
      invoice_number: isEdit.value
        ? saleStore.currentSale?.invoice_number || `#${route.params.id}`
        : 'مسودة جديدة (قيد الإدخال)',
      customer_name: currentCustomer?.name || form.value.customer_name_text || 'غير محدد',
      customer_phone: currentCustomer?.phone || '',
      subtotal: headerSubtotal.value,
      grand_total: headerGrandTotal.value,
      items: validItems.map((row) => {
        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        return {
          item_id: row.item_id,
          item_name: row.item_name,
          item_unit_id: row.item_unit_id,
          unit_name: matchedUnit?.unit_name || matchedUnit?.name || '',
          quantity: parseFloat(row.quantity) || 0,
          unit_price: parseFloat(row.unit_price) || 0,
          grand_total: parseFloat(row.grand_total) || 0,
        }
      }),
    }

    isPreviewModalOpen.value = true
  }

  // فتح معاينة آخر فاتورة تم حفظها بنجاح
  const openLastSavedPreview = () => {
    if (lastSavedSale.value) {
      previewSaleData.value = lastSavedSale.value
      isPreviewModalOpen.value = true
    } else {
      toast.info('لا توجد فاتورة مرحلة سابقة في هذه الجلسة لمعاينتها.')
    }
  }

  onMounted(async () => {
    document.addEventListener('fullscreenchange', checkFullscreen)
    document.addEventListener('webkitfullscreenchange', checkFullscreen)

    // جلب ملخص مبيعات اليوم للمستخدم الحالي بالتوازي مع تحميل بيانات الشاشة
    refreshDailySummary()

    // جلب العملاء لضمان مطابقة الفئات السعرية بأمان
    await customerStore.fetchCustomers(1, { is_active: 1 })

    if (isEdit.value) {
      await saleStore.fetchSale(route.params.id)
      if (saleStore.currentSale) {
        const cur = saleStore.currentSale

        const existingPayment = resolveExistingPayment(cur)

        form.value = {
          invoice_type: cur.invoice_type,
          parent_id: cur.parent_id,
          store_id: cur.store_id || '',
          treasury_id: cur.treasury_id || '',
          bank_id: cur.bank_id || '',
          cash_amount: existingPayment.cashAmount,
          bank_amount: existingPayment.bankAmount,
          payment_mode: existingPayment.paymentMode,
          customer_id: cur.customer_id,
          invoice_date: cur.invoice_date.substr(0, 10),
          payment_type: cur.payment_type,
          discount_amount: cur.discount_amount || 0,
          tax_amount: cur.tax_amount || 0,
          customer_name_text: cur.customer_name_text || null,
          notes: cur.notes || '',
        }

        items.value = cur.items.map((it) => {
          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            quantity: it.quantity,
            unit_price: it.unit_price,
            grand_total: it.grand_total,
            available_units: it.available_units || [],
            base_stock: parseFloat(it.current_stock) || 0,
            _flashing: false,
          }
        })

        if (cur.store_id) {
          await itemStore.fetchItems(1, {
            is_active: 1,
            store_id: cur.store_id,
            all: true,
            for_sale: cur.invoice_type === 'sale' ? 1 : 0,
          })

          // حقن مصفوفة الوحدات والأسعار المحدثة لكل صنف تم تحميله تاريخياً
          items.value.forEach((row) => {
            const matchedStoreItem = itemStore.items?.find((it) => it.id === row.item_id)
            if (matchedStoreItem) {
              row.available_units = matchedStoreItem.units || []
            }
          })
        }
      }
    } else if (route.query.return_from) {
      // وضعية المردود التلقائي
      await saleStore.fetchSale(route.query.return_from)
      if (saleStore.currentSale) {
        const cur = saleStore.currentSale

        form.value = {
          invoice_type: 'return',
          parent_id: cur.id,
          store_id: cur.store_id || '',
          treasury_id: cur.treasury_id || '',
          bank_id: cur.bank_id || '',
          cash_amount: null,
          bank_amount: null,
          payment_mode:
            cur.payment_type === 'cash' ? 'cash' : cur.payment_type === 'card' ? 'bank' : 'credit',
          customer_id: cur.customer_id,
          invoice_date: getTodayDateString(),
          payment_type: cur.payment_type,
          discount_amount: 0,
          tax_amount: 0,
          customer_name_text: cur.customer_name_text || null,
          notes: `مردود مبيعات تلقائي ناتج عن الفاتورة المرجعية رقم: ${cur.invoice_number || cur.id}`,
        }

        // نسخ عناصر وأسطر الفاتورة
        items.value = cur.items.map((it) => {
          return {
            item_id_display: it.item_id ? `PRD-${it.item_id}` : '',
            item_name: it.item_name || '',
            item_id: it.item_id,
            item_unit_id: it.item_unit_id,
            quantity: it.quantity,
            unit_price: it.unit_price,
            grand_total: it.grand_total,
            available_units: it.available_units || [],
            base_stock: parseFloat(it.current_stock) || 0,
            _flashing: false,
          }
        })

        if (cur.store_id) {
          await itemStore.fetchItems(1, {
            is_active: 1,
            store_id: cur.store_id,
            all: true,
            for_sale: 0,
          })

          items.value.forEach((row) => {
            const matchedStoreItem = itemStore.items?.find((it) => it.id === row.item_id)
            if (matchedStoreItem) {
              row.available_units = matchedStoreItem.units || []
            }
          })
        }
      }
    } else {
      if (authStore.user) {
        form.value.store_id = authStore.user.store_id || ''
        form.value.treasury_id = authStore.user.treasury_id || ''
        form.value.bank_id = authStore.user.bank_id || ''
        form.value.customer_name_text = null
      }

      // 1. الوضع الافتراضي هو كامل المبلغ على البنك، وفق حساب المستخدم.
      form.value.invoice_date = getTodayDateString()
      form.value.payment_type = 'card'
      form.value.payment_mode = 'bank'
      form.value.cash_amount = 0
      form.value.bank_amount = roundCurrency(headerGrandTotal.value)
      if (authStore.user?.bank_id) {
        form.value.bank_id = authStore.user.bank_id
      }

      // 2. تعيين العميل الافتراضي (عام / مباشر)
      form.value.customer_id = resolveDefaultCustomer()
    }

    isFormLoaded.value = true
  })

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', checkFullscreen)
    document.removeEventListener('webkitfullscreenchange', checkFullscreen)
    if (posChannel) {
      posChannel.close()
    }
  })

  const handleSubmit = async () => {
    // ضمان إرسال تاريخ اليوم الفعلي في الفواتير الجديدة
    if (!isEdit.value) {
      form.value.invoice_date = getTodayDateString()
    }

    // التحقق من اختيار العميل (خاصة في الفواتير الآجلة التي يتم فيها تفريغ العميل الافتراضي)
    if (!form.value.customer_id) {
      toast.warning('يرجى اختيار العميل أولاً قبل ترحيل الفاتورة.')
      return
    }

    // ضمان عدم تمرير خصم غير مصرح به من الواجهة
    if (!canApplyDiscount.value) {
      form.value.discount_amount = isEdit.value
        ? parseFloat(saleStore.currentSale?.discount_amount) || 0
        : 0
    }

    // 1. الفحص الصارم لسقف السعر الأدنى ومنع الإرسال فوراً عند وجود مخالفة (لفواتير البيع فقط)
    if (form.value.invoice_type === 'sale') {
      for (let i = 0; i < items.value.length; i++) {
        const row = items.value[i]
        if (!row.item_id || !row.item_unit_id) continue

        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        const minPrice =
          matchedUnit && matchedUnit.min_allowed_price !== undefined
            ? Number(matchedUnit.min_allowed_price) || 0
            : 0

        const currentUnitPrice = parseFloat(row.unit_price) || 0

        if (minPrice > 0 && currentUnitPrice < minPrice) {
          const itemName = row.item_name || `الصنف في السطر (${i + 1})`
          const unitName = matchedUnit?.unit_name || 'الوحدة المختارة'
          toast.error(
            `لا يمكن حفظ الفاتورة: سعر الصنف [${itemName}] لوحدة [${unitName}] (${formatNumber(currentUnitPrice)}) أقل من السعر الأدنى المسموح به (${formatNumber(minPrice)}).`,
          )
          return
        }
      }
    }

    const dynamicItemsPayload = items.value
      .filter((row) => row.item_id && row.item_unit_id)
      .map((row) => {
        return {
          item_id: row.item_id,
          item_unit_id: row.item_unit_id,
          quantity: parseFloat(row.quantity) || 0,
          unit_price: parseFloat(row.unit_price) || 0,
          subtotal: parseFloat(row.grand_total) || 0,
          discount_amount: 0,
          grand_total: parseFloat(row.grand_total) || 0,
        }
      })

    if (dynamicItemsPayload.length === 0) {
      toast.warning('يرجى إضافة صنف واحد على الأقل لإصدار الفاتورة.')
      return
    }

    const finalPayload = {
      ...form.value,
      subtotal: headerSubtotal.value,
      grand_total: headerGrandTotal.value,
      cash_amount: roundCurrency(form.value.cash_amount),
      bank_amount: roundCurrency(form.value.bank_amount),
      items: dynamicItemsPayload,
    }

    // تجهيز لقطة بنود الفاتورة بالأسماء والوحدات لعرضها في المعاينة حتى بعد تصفير الشاشة
    const previewSnapshotItems = items.value
      .filter((row) => row.item_id && row.item_unit_id)
      .map((row) => {
        const matchedUnit = row.available_units?.find((u) => u.id === row.item_unit_id)
        return {
          item_id: row.item_id,
          item_name: row.item_name,
          item_unit_id: row.item_unit_id,
          unit_name: matchedUnit?.unit_name || matchedUnit?.name || '',
          quantity: parseFloat(row.quantity) || 0,
          unit_price: parseFloat(row.unit_price) || 0,
          grand_total: parseFloat(row.grand_total) || 0,
        }
      })

    const currentCustomer = customerStore.customers?.find((c) => c.id === form.value.customer_id)

    // payment_mode حالة واجهة فقط، ولا تُرسل إلى الخادم.
    delete finalPayload.payment_mode

    // لا تُرسل حقول الدفع الجديدة في المرتجعات، للحفاظ على مسارها الحالي.
    if (finalPayload.invoice_type === 'return') {
      delete finalPayload.cash_amount
      delete finalPayload.bank_amount
    }

    try {
      if (isEdit.value) {
        await saleStore.updateSale(route.params.id, finalPayload)
        await refreshDailySummary()
        toast.success('تم تحديث ومزامنة مستند المبيعات بنجاح.')
        router.push('/app/sales')
      } else {
        const response = await saleStore.createSale(finalPayload)
        const savedSaleObj = response?.data || response

        // تكوين كائن الفاتورة المكتمل والنهائي للاحتفاظ به للمعاينة
        const completedSavedSale = {
          ...finalPayload,
          id: savedSaleObj?.id || null,
          invoice_number:
            savedSaleObj?.invoice_number || (savedSaleObj?.id ? `#${savedSaleObj.id}` : null),
          customer_name: currentCustomer?.name || 'عميل عام / مباشر',
          customer_phone: currentCustomer?.phone || '',
          pdf_url: savedSaleObj?.pdf_url || null,
          created_at: savedSaleObj?.created_at || new Date().toISOString(),
          items: previewSnapshotItems,
        }

        lastSavedSale.value = completedSavedSale

        // تحديث ملخص مبيعات اليوم للمستخدم الحالي فوراً بعد حفظ الفاتورة
        refreshDailySummary()

        toast.success(
          form.value.invoice_type === 'return'
            ? 'تم ترحيل مستند مردود المبيعات وإدخال الأرصدة للمخازن بنجاح.'
            : 'تم ترحيل فاتورة المبيعات بنجاح، والشاشة جاهزة للفاتورة التالية.',
        )

        // إرسال إشعار عبر قناة البث الحية لتحديث شاشة SalesList في الخلفية
        if (posChannel) {
          posChannel.postMessage({
            type: 'SALE_SAVED',
            saleId: savedSaleObj?.id,
            timestamp: Date.now(),
          })
        }

        // إظهار نافذة المعاينة تلقائياً إذا كان الخيار مفعلاً
        if (autoPreviewAfterSave.value) {
          previewSaleData.value = completedSavedSale
          isPreviewModalOpen.value = true
        }

        // السلوك الحاسم لوضع الـ POS: البقاء في الشاشة والتصفير الذكي للفاتورة التالية
        if (isPos.value) {
          await resetFormForNextSale()
        } else {
          router.push('/app/sales')
        }
      }
    } catch {
      toast.error('فشلت عملية الحفظ، يرجى التحقق من نواقص الكميات والأخطاء.')
    }
  }

  const handleCancel = () => {
    if (isPos.value) {
      exitPosTerminal()
    } else {
      router.push('/app/sales')
    }
  }

  const formatNumber = (value) => {
    if (value === null || value === undefined || value === '') return ''
    const num = Number(value)
    if (isNaN(num)) return ''
    const options = {
      style: 'decimal',
      maximumFractionDigits: 2,
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    }
    return new Intl.NumberFormat('en-US', options).format(num)
  }

  const unformatNumber = (text) => {
    if (!text) return 0
    const cleaned = text.replace(/[^0-9.]/g, '')
    const num = parseFloat(cleaned)
    return isNaN(num) ? 0 : num
  }

  return {
    isFormLoaded,
    isEdit,
    isReturnFromInvoice,
    isPos,
    isFullscreen,
    toggleFullscreen,
    exitPosTerminal,
    resetFormForNextSale,
    canApplyDiscount,
    refreshDailySummary,
    autoPreviewAfterSave,
    isPreviewModalOpen,
    previewSaleData,
    lastSavedSale,
    openDraftPreview,
    openLastSavedPreview,
    form,
    items,
    detailSchema,
    visibleTableSchema,
    headerSubtotal,
    headerGrandTotal,
    getValidationError,
    handleSubmit,
    handleCancel,
    formatNumber,
    unformatNumber,
    removeRow,
    triggerAddNewEmptyLine,
    handleGlobalItemSelect,
    saleStore,
    itemStore,
  }
}
