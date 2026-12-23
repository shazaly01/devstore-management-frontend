// src/stores/repPortalStore.js
import { defineStore } from 'pinia'
import repPortalService from '@/services/repPortalService'

// رموز رفض بوابة المندوب القادمة من الخادم (EnsureActiveSalesRepresentative)
const BLOCKING_CODES = ['rep_portal_disabled', 'rep_not_linked', 'rep_inactive']

export const useRepPortalStore = defineStore('repPortal', {
  state: () => ({
    summary: null,
    summaryLoading: false,

    customers: [],
    customersMeta: { current_page: 1, last_page: 1, total: 0 },
    customersLoading: false,
    customersFilters: { search: '', only_debtors: false, only_overdue: false },

    customerDetails: null,
    customerLoading: false,

    customerStatement: null,
    customerStatementLoading: false,

    myStatement: null,
    myStatementLoading: false,

    receipts: [],
    receiptsMeta: { current_page: 1, last_page: 1, total: 0 },
    receiptsLoading: false,
    receiptsStatus: '',

    sales: [],
    salesMeta: { current_page: 1, last_page: 1, total: 0 },
    salesLoading: false,
    salesStatus: '',

    // حالة الحجب الكامل للبوابة (ميزة معطلة / حساب غير مربوط / مندوب موقوف)
    blocked: null,
    error: null,
  }),

  getters: {
    hasMoreCustomers: (state) => state.customersMeta.current_page < state.customersMeta.last_page,
    hasMoreReceipts: (state) => state.receiptsMeta.current_page < state.receiptsMeta.last_page,
    hasMoreSales: (state) => state.salesMeta.current_page < state.salesMeta.last_page,
    saleContext: (state) =>
      state.summary?.sale_context || {
        enabled: false,
        store_name: null,
        cash: false,
        stock_control: false,
        message: null,
      },
    collectionMethods: (state) =>
      state.summary?.collection_methods || {
        cash: false,
        bank: false,
        treasury_name: null,
        bank_name: null,
      },
  },

  actions: {
    /**
     * معالجة موحدة للأخطاء: رموز الحجب تُحوَّل لشاشة حجب كاملة، وغيرها رسالة عادية
     */
    handleError(error) {
      const data = error?.response?.data
      if (error?.response?.status === 403 && BLOCKING_CODES.includes(data?.code)) {
        this.blocked = { code: data.code, message: data.message }
        return
      }
      this.error = data?.message || 'تعذر الاتصال بالخادم. تحقق من الشبكة وحاول مرة أخرى.'
    },

    async fetchSummary() {
      this.summaryLoading = true
      this.error = null
      try {
        const response = await repPortalService.getSummary()
        this.summary = response.data.data
        this.blocked = null
      } catch (error) {
        this.handleError(error)
      } finally {
        this.summaryLoading = false
      }
    },

    /**
     * جلب العملاء مع التمرير اللانهائي (append) أو إعادة التحميل من الصفحة الأولى
     */
    async fetchCustomers({ append = false } = {}) {
      if (this.customersLoading) return
      this.customersLoading = true
      this.error = null

      const page = append ? this.customersMeta.current_page + 1 : 1
      const filters = {
        search: this.customersFilters.search || undefined,
        only_debtors: this.customersFilters.only_debtors ? 1 : undefined,
        only_overdue: this.customersFilters.only_overdue ? 1 : undefined,
      }

      try {
        const response = await repPortalService.getCustomers(page, filters)
        const rows = response.data.data || []
        this.customers = append ? [...this.customers, ...rows] : rows
        this.customersMeta = {
          current_page: response.data.meta?.current_page ?? page,
          last_page: response.data.meta?.last_page ?? page,
          total: response.data.meta?.total ?? rows.length,
        }
      } catch (error) {
        this.handleError(error)
      } finally {
        this.customersLoading = false
      }
    },

    async fetchCustomer(id) {
      this.customerLoading = true
      this.error = null
      if (this.customerDetails?.customer?.id !== Number(id)) {
        this.customerDetails = null
      }
      try {
        const response = await repPortalService.getCustomer(id)
        this.customerDetails = response.data.data
      } catch (error) {
        this.handleError(error)
      } finally {
        this.customerLoading = false
      }
    },

    async fetchCustomerStatement(id, params = {}) {
      this.customerStatementLoading = true
      this.error = null
      try {
        const response = await repPortalService.getCustomerStatement(id, params)
        this.customerStatement = response.data.data
      } catch (error) {
        this.handleError(error)
      } finally {
        this.customerStatementLoading = false
      }
    },

    async fetchReceipts({ append = false } = {}) {
      if (this.receiptsLoading) return
      this.receiptsLoading = true
      this.error = null

      const page = append ? this.receiptsMeta.current_page + 1 : 1
      try {
        const response = await repPortalService.getReceipts(page, {
          status: this.receiptsStatus || undefined,
        })
        const rows = response.data.data || []
        this.receipts = append ? [...this.receipts, ...rows] : rows
        this.receiptsMeta = {
          current_page: response.data.meta?.current_page ?? page,
          last_page: response.data.meta?.last_page ?? page,
          total: response.data.meta?.total ?? rows.length,
        }
      } catch (error) {
        this.handleError(error)
      } finally {
        this.receiptsLoading = false
      }
    },

    /**
     * عمليات الكتابة ترجع الخطأ للشاشة لتعرضه بجانب الحقول دون إخفاء النموذج
     */
    async saveReceipt(payload, voucherId = null) {
      const response = voucherId
        ? await repPortalService.updateReceipt(voucherId, payload)
        : await repPortalService.createReceipt(payload)
      // تحديث الأرقام المعلقة في الشاشة الرئيسية وبطاقة العميل بعد أي تحصيل
      this.summary = null
      this.customerDetails = null
      return response.data
    },

    async deleteReceipt(voucherId) {
      await repPortalService.deleteReceipt(voucherId)
      this.receipts = this.receipts.filter((r) => r.id !== voucherId)
      this.receiptsMeta.total = Math.max(0, this.receiptsMeta.total - 1)
      this.summary = null
      this.customerDetails = null
    },

    async fetchSales({ append = false } = {}) {
      if (this.salesLoading) return
      this.salesLoading = true
      this.error = null

      const page = append ? this.salesMeta.current_page + 1 : 1
      try {
        const response = await repPortalService.getSales(page, {
          status: this.salesStatus || undefined,
        })
        const rows = response.data.data || []
        this.sales = append ? [...this.sales, ...rows] : rows
        this.salesMeta = {
          current_page: response.data.meta?.current_page ?? page,
          last_page: response.data.meta?.last_page ?? page,
          total: response.data.meta?.total ?? rows.length,
        }
      } catch (error) {
        this.handleError(error)
      } finally {
        this.salesLoading = false
      }
    },

    async saveSale(payload, saleId = null) {
      const response = saleId
        ? await repPortalService.updateSale(saleId, payload)
        : await repPortalService.createSale(payload)
      // تحديث الأرقام المعلقة في الشاشة الرئيسية وبطاقة العميل بعد أي طلب
      this.summary = null
      this.customerDetails = null
      return response.data
    },

    async deleteSale(saleId) {
      await repPortalService.deleteSale(saleId)
      this.sales = this.sales.filter((s) => s.id !== saleId)
      this.salesMeta.total = Math.max(0, this.salesMeta.total - 1)
      this.summary = null
      this.customerDetails = null
    },

    async fetchMyStatement(params = {}) {
      this.myStatementLoading = true
      this.error = null
      try {
        const response = await repPortalService.getStatement(params)
        this.myStatement = response.data.data
      } catch (error) {
        this.handleError(error)
      } finally {
        this.myStatementLoading = false
      }
    },
  },
})
