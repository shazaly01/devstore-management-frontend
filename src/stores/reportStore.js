// src/stores/reportStore.js
import { defineStore } from 'pinia'
import { ref } from 'vue'
import reportsService from '@/services/reportsService'

export const useReportStore = defineStore('report', () => {
  // ==========================================
  // 1. الحالات العامة والتحكم (General States)
  // ==========================================
  const loading = ref(false)
  const error = ref(null)

  // ==========================================
  // 2. حالات تقارير المخازن والمستودعات (Inventory)
  // ==========================================
  const currentStockList = ref([])
  const currentStockSummary = ref({
    total_items: 0,
    grand_total_quantity: 0,
    grand_total_cost_value: 0,
  })
  let currentStockRequestId = 0

  const stockCardList = ref([])
  const stockCardSummary = ref({
    item_id: 0,
    item_name: '',
    opening_balance: 0,
    total_incoming: 0,
    total_outgoing: 0,
    closing_balance: 0,
  })

  const stockCardItemSearchResults = ref([])
  const stockCardItemSearchLoading = ref(false)
  const stockCardItemSearchError = ref(null)
  let stockCardItemSearchRequestId = 0

  const stockValuationList = ref([])
  const stockValuationSummary = ref({
    total_items: 0,
    grand_total_inventory_value: 0,
  })

  const adjustmentsList = ref([])
  const adjustmentsSummary = ref({
    total_adjustments_count: 0,
    grand_total_shortage: 0,
    grand_total_surplus: 0,
  })

  // ==========================================
  // 3. حالات التقارير المالية والمحاسبية (Financial)
  // ==========================================
  const accountLedgerList = ref([])
  const accountLedgerSummary = ref({
    account_id: 0,
    account_name: '',
    account_code: '',
    nature: 'debit',
    nature_lbl: 'مدين',
    opening_balance: 0,
    total_period_debit: 0,
    total_period_credit: 0,
    closing_balance: 0,
  })

  const subLedgerList = ref([])
  const subLedgerSummary = ref({
    sub_ledger_type: '',
    sub_ledger_id: 0,
    opening_balance: 0,
    total_period_debit: 0,
    total_period_credit: 0,
    closing_balance: 0,
  })

  const trialBalanceList = ref([])
  const trialBalanceSummary = ref({
    total_opening_debit: 0,
    total_opening_credit: 0,
    total_period_debit: 0,
    total_period_credit: 0,
    total_closing_debit: 0,
    total_closing_credit: 0,
    is_balanced: true,
    is_balances_balanced: true,
  })

  const subLedgerSummaryList = ref([])
  const subLedgerSummaryMeta = ref(null)

  const incomeStatementData = ref({
    revenues: [],
    expenses: [],
  })
  const incomeStatementSections = ref(null)
  const incomeStatementSummary = ref({
    from_date: '',
    to_date: '',
    operating_revenues: 0,
    cost_of_goods_sold: 0,
    gross_profit: 0,
    operating_expenses: 0,
    operating_profit: 0,
    other_revenues: 0,
    total_revenues: 0,
    total_expenses: 0,
    net_profit: 0,
    outcome_type: 'profit',
    outcome_lbl: '',
  })

  const profitAndLossData = ref({
    debit_side: [],
    credit_side: [],
  })
  const profitAndLossSummary = ref(null)

  const balanceSheetData = ref({
    assets: [],
    liabilities_and_equity: [],
  })
  const balanceSheetSections = ref(null)
  const balanceSheetSummary = ref({
    as_of_date: '',
    total_current_assets: 0,
    total_fixed_assets: 0,
    total_assets: 0,
    total_current_liabilities: 0,
    total_equity: 0,
    current_period_net_profit: 0,
    total_liabilities_and_equity: 0,
    is_perfectly_balanced: true,
  })

  const cashFlowData = ref({
    inflows: [],
    outflows: [],
  })
  const cashFlowSummary = ref(null)

  // ==========================================
  // 4. حالات تقارير المبيعات وتحليل الأصناف والخدمات (Sales)
  // ==========================================
  const itemSalesList = ref([])
  const itemSalesSummary = ref({
    total_items: 0,
    total_sold_quantity: 0,
    total_returned_quantity: 0,
    total_net_quantity: 0,
    total_sales_subtotal: 0,
    total_sales_discount: 0,
    total_sales_amount: 0,
    total_returns_amount: 0,
    total_net_sales: 0,
  })

  const salesReportItemSearchResults = ref([])
  const salesReportItemSearchLoading = ref(false)
  const salesReportItemSearchError = ref(null)
  let salesReportItemSearchRequestId = 0

  const representativesPerformanceList = ref([])
  const representativesPerformanceSummary = ref({
    total_representatives: 0,
    total_sales_invoices: 0,
    total_returns_invoices: 0,
    total_receipt_vouchers: 0,
    total_sales_amount: 0,
    total_returns_amount: 0,
    total_net_sales: 0,
    total_net_collections: 0,
    total_earned_sales_commission: 0,
    total_earned_collection_commission: 0,
    total_earned_commission: 0,
    total_paid_out_amount: 0,
    total_current_balance: 0,
  })

  // ==========================================
  // 5. قوائم المساعدة والتصفية (Lookups)
  // ==========================================
  const itemsList = ref([])
  const storesList = ref([])
  const accountsList = ref([])
  const lookupsCustomers = ref([])
  const lookupsSuppliers = ref([])
  const lookupsBanks = ref([])
  const fiscalYearsList = ref([])

  // ==========================================
  // 6. التوابع المساعدة (Helpers)
  // ==========================================
  function cleanFilters(filters) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== '') {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  // ==========================================
  // 7. إجراءات تقارير المخازن (Inventory Actions)
  // ==========================================
  async function fetchCurrentStock(filters = {}) {
    // تجاهل أي استجابة قديمة تصل بعد طلب أحدث (مهم أثناء الكتابة في حقل البحث)
    const requestId = ++currentStockRequestId
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getCurrentStock(cleaned)
      if (requestId !== currentStockRequestId) return
      if (response.data && response.data.success) {
        currentStockList.value = response.data.data || []
        currentStockSummary.value = response.data.summary || response.data.grandSummary || {
          total_items: 0,
          grand_total_quantity: 0,
          grand_total_cost_value: 0,
        }
      }
    } catch (err) {
      if (requestId !== currentStockRequestId) return
      error.value = 'فشل في جلب تقرير الأرصدة اللحظية.'
      console.error(err)
      currentStockList.value = []
    } finally {
      if (requestId === currentStockRequestId) {
        loading.value = false
      }
    }
  }

  async function fetchStockCard(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getStockCard(cleaned)
      if (response.data && response.data.success) {
        const lines = response.data.data || []
        stockCardList.value = lines
        const meta = response.data.meta || response.data.grandSummary || null
        if (meta) {
          const totalIncoming = lines
            .filter((l) => l.direction === 'in')
            .reduce((sum, l) => sum + Number(l.base_quantity || 0), 0)
          const totalOutgoing = lines
            .filter((l) => l.direction === 'out')
            .reduce((sum, l) => sum + Math.abs(Number(l.base_quantity || 0)), 0)
          const factor = Number(meta.display_factor) > 0 ? Number(meta.display_factor) : 1
          const displayIncoming = meta.store_wholesale_only
            ? Number((totalIncoming / factor).toFixed(4))
            : totalIncoming
          const displayOutgoing = meta.store_wholesale_only
            ? Number((totalOutgoing / factor).toFixed(4))
            : totalOutgoing

          stockCardSummary.value = {
            ...meta,
            total_incoming: meta.total_incoming ?? totalIncoming,
            total_outgoing: meta.total_outgoing ?? totalOutgoing,
            display_total_incoming: displayIncoming,
            display_total_outgoing: displayOutgoing,
          }
        } else {
          stockCardSummary.value = null
        }
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير كارت حركة الصنف.'
      console.error(err)
      stockCardList.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchStockValuation(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getStockValuation(cleaned)
      if (response.data && response.data.success) {
        stockValuationList.value = response.data.data || []
        stockValuationSummary.value = response.data.grandSummary || null
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير تقييم المخزون المالي.'
      console.error(err)
      stockValuationList.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchAdjustmentsSummary(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getAdjustmentsSummary(cleaned)
      if (response.data && response.data.success) {
        adjustmentsList.value = response.data.data || []
        adjustmentsSummary.value = response.data.grandSummary || null
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير ملخص التسويات.'
      console.error(err)
      adjustmentsList.value = []
    } finally {
      loading.value = false
    }
  }

  // ==========================================
  // 8. إجراءات التقارير المالية (Financial Actions)
  // ==========================================
  async function fetchAccountLedger(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getAccountLedger(cleaned)
      if (response.data && response.data.success) {
        accountLedgerList.value = response.data.data || []
        accountLedgerSummary.value = response.data.grandSummary || response.data.meta || null
      }
    } catch (err) {
      error.value = 'فشل في جلب دفتر الأستاذ العام التفصيلي.'
      console.error(err)
      accountLedgerList.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchSubLedgerStatement(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getSubLedger(cleaned)
      if (response.data && response.data.success) {
        subLedgerList.value = response.data.data || []
        subLedgerSummary.value = response.data.grandSummary || response.data.meta || null
      }
    } catch (err) {
      error.value = 'فشل في جلب كشف الحساب المساعد.'
      console.error(err)
      subLedgerList.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchSubLedgerSummary(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getSubLedgerSummary(cleaned)
      if (response.data && response.data.success) {
        subLedgerSummaryList.value = response.data.data || []
        subLedgerSummaryMeta.value = response.data.grandSummary || response.data.meta || null
      }
    } catch (err) {
      error.value = 'فشل في جلب ملخص أرصدة الأستاذ المساعد.'
      console.error(err)
      subLedgerSummaryList.value = []
      subLedgerSummaryMeta.value = null
    } finally {
      loading.value = false
    }
  }

  async function fetchTrialBalance(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getTrialBalance(cleaned)
      if (response.data && response.data.success) {
        trialBalanceList.value = response.data.data || []
        trialBalanceSummary.value = response.data.grandSummary || response.data.totals || null
      }
    } catch (err) {
      error.value = 'فشل في توليد ميزان المراجعة.'
      console.error(err)
      trialBalanceList.value = []
    } finally {
      loading.value = false
    }
  }

  async function fetchIncomeStatement(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getIncomeStatement(cleaned)
      if (response.data && response.data.success) {
        const rawData = response.data.data || {}
        const revenues = rawData.revenues || response.data.revenues || []
        const expenses = rawData.expenses || response.data.expenses || []

        incomeStatementData.value = {
          revenues: Array.isArray(revenues) ? revenues : [],
          expenses: Array.isArray(expenses) ? expenses : [],
        }
        incomeStatementSections.value = response.data.sections || null

        incomeStatementSummary.value = response.data.grandSummary || {
          from_date: response.data.meta?.from || '',
          to_date: response.data.meta?.to || '',
          total_revenues: response.data.total_revenues || 0,
          total_expenses: response.data.total_expenses || 0,
          net_profit: response.data.net_profit || 0,
          outcome_type: response.data.outcome_type || 'profit',
          outcome_lbl: response.data.outcome_lbl || '',
        }
      }
    } catch (err) {
      error.value = 'فشل في جلب قائمة الدخل الختامية.'
      console.error(err)
      incomeStatementData.value = { revenues: [], expenses: [] }
      incomeStatementSections.value = null
    } finally {
      loading.value = false
    }
  }

  async function fetchProfitAndLoss(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getProfitAndLoss(cleaned)
      if (response.data && response.data.success) {
        const rawData = response.data.data || {}
        profitAndLossData.value = {
          debit_side: Array.isArray(rawData.debit_side) ? rawData.debit_side : [],
          credit_side: Array.isArray(rawData.credit_side) ? rawData.credit_side : [],
        }
        profitAndLossSummary.value = response.data.grandSummary || null
      }
    } catch (err) {
      error.value = 'فشل في جلب حساب الأرباح والخسائر.'
      console.error(err)
      profitAndLossData.value = { debit_side: [], credit_side: [] }
      profitAndLossSummary.value = null
    } finally {
      loading.value = false
    }
  }

  async function fetchBalanceSheet(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getBalanceSheet(cleaned)
      if (response.data && response.data.success) {
        const rawData = response.data.data || {}
        const assets = rawData.assets || response.data.assets?.items || response.data.assets || []
        const liabilities =
          rawData.liabilities_and_equity ||
          response.data.liabilities_and_equity?.items ||
          response.data.liabilities_and_equity ||
          []

        balanceSheetData.value = {
          assets: Array.isArray(assets) ? assets : [],
          liabilities_and_equity: Array.isArray(liabilities) ? liabilities : [],
        }
        balanceSheetSections.value = response.data.sections || null

        balanceSheetSummary.value = response.data.grandSummary || {
          as_of_date: response.data.as_of_date || '',
          total_assets: response.data.assets?.total_assets || 0,
          current_period_net_profit:
            response.data.liabilities_and_equity?.current_period_net_profit || 0,
          total_liabilities_and_equity:
            response.data.liabilities_and_equity?.total_liabilities_and_equity || 0,
          is_perfectly_balanced: response.data.is_perfectly_balanced ?? true,
        }
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير الميزانية العمومية.'
      console.error(err)
      balanceSheetData.value = { assets: [], liabilities_and_equity: [] }
      balanceSheetSections.value = null
    } finally {
      loading.value = false
    }
  }

  async function fetchCashFlow(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getCashFlow(cleaned)
      if (response.data && response.data.success) {
        const rawData = response.data.data || {}
        cashFlowData.value = {
          inflows: Array.isArray(rawData.inflows) ? rawData.inflows : [],
          outflows: Array.isArray(rawData.outflows) ? rawData.outflows : [],
        }
        cashFlowSummary.value = response.data.grandSummary || null
      }
    } catch (err) {
      error.value = 'فشل في جلب قائمة التدفقات النقدية.'
      console.error(err)
      cashFlowData.value = { inflows: [], outflows: [] }
      cashFlowSummary.value = null
    } finally {
      loading.value = false
    }
  }

  // ==========================================
  // 9. إجراءات تقارير المبيعات (Sales Actions)
  // ==========================================
  async function fetchItemSalesReport(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getItemSalesReport(cleaned)
      if (response.data && response.data.success) {
        itemSalesList.value = response.data.data || []
        itemSalesSummary.value = response.data.summary ||
          response.data.grandSummary || {
            total_items: 0,
            total_sold_quantity: 0,
            total_returned_quantity: 0,
            total_net_quantity: 0,
            total_sales_subtotal: 0,
            total_sales_discount: 0,
            total_sales_amount: 0,
            total_returns_amount: 0,
            total_net_sales: 0,
          }
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير مبيعات الأصناف والخدمات.'
      console.error(err)
      itemSalesList.value = []
    } finally {
      loading.value = false
    }
  }

  async function searchSalesReportItems(search) {
    const requestId = ++salesReportItemSearchRequestId
    const normalizedSearch = String(search ?? '').trim()

    if (normalizedSearch.length < 1) {
      salesReportItemSearchResults.value = []
      salesReportItemSearchError.value = null
      salesReportItemSearchLoading.value = false
      return []
    }

    salesReportItemSearchLoading.value = true
    salesReportItemSearchError.value = null

    try {
      const response = await reportsService.searchSalesReportItems(normalizedSearch)

      if (requestId !== salesReportItemSearchRequestId) {
        return []
      }

      const results = response.data?.data
      salesReportItemSearchResults.value = Array.isArray(results) ? results : []
      return salesReportItemSearchResults.value
    } catch (err) {
      if (requestId === salesReportItemSearchRequestId) {
        salesReportItemSearchError.value = 'فشل في البحث عن الأصناف.'
        salesReportItemSearchResults.value = []
      }
      console.error(err)
      return []
    } finally {
      if (requestId === salesReportItemSearchRequestId) {
        salesReportItemSearchLoading.value = false
      }
    }
  }

  async function fetchSalesRepresentativesPerformance(filters = {}) {
    loading.value = true
    error.value = null
    const cleaned = cleanFilters(filters)
    try {
      const response = await reportsService.getSalesRepresentativesPerformance(cleaned)
      if (response.data && response.data.success) {
        representativesPerformanceList.value = response.data.data || []
        representativesPerformanceSummary.value = response.data.summary ||
          response.data.grandSummary || {
            total_representatives: 0,
            total_sales_invoices: 0,
            total_returns_invoices: 0,
            total_receipt_vouchers: 0,
            total_sales_amount: 0,
            total_returns_amount: 0,
            total_net_sales: 0,
            total_net_collections: 0,
            total_earned_commission: 0,
            total_paid_out_amount: 0,
            total_current_balance: 0,
          }
      }
    } catch (err) {
      error.value = 'فشل في جلب تقرير أداء مناديب المبيعات.'
      console.error(err)
      representativesPerformanceList.value = []
    } finally {
      loading.value = false
    }
  }

  // ==========================================
  // 10. إجراءات جلب الفلاتر المساعدة عبر الـ Service
  // ==========================================
  async function searchStockCardItems(search) {
    const requestId = ++stockCardItemSearchRequestId
    const normalizedSearch = String(search ?? '').trim()

    if (normalizedSearch.length < 2) {
      stockCardItemSearchResults.value = []
      stockCardItemSearchError.value = null
      stockCardItemSearchLoading.value = false
      return []
    }

    stockCardItemSearchLoading.value = true
    stockCardItemSearchError.value = null

    try {
      const response = await reportsService.searchStockCardItems(normalizedSearch)

      if (requestId !== stockCardItemSearchRequestId) {
        return []
      }

      const results = response.data?.data
      stockCardItemSearchResults.value = Array.isArray(results) ? results : []
      return stockCardItemSearchResults.value
    } catch (err) {
      if (requestId === stockCardItemSearchRequestId) {
        stockCardItemSearchError.value = 'فشل في البحث عن الأصناف.'
        stockCardItemSearchResults.value = []
      }
      console.error(err)
      return []
    } finally {
      if (requestId === stockCardItemSearchRequestId) {
        stockCardItemSearchLoading.value = false
      }
    }
  }

  async function fetchStockCardLookups() {
    try {
      const storesRes = await reportsService.getStores()
      storesList.value = storesRes.data.data || storesRes.data || []
    } catch (err) {
      console.error('Error fetching stock card lookups:', err)
    }
  }

  async function fetchLookups() {
    try {
      const [itemsRes, storesRes] = await Promise.all([
        reportsService.getItems(),
        reportsService.getStores(),
      ])
      itemsList.value = itemsRes.data.data || itemsRes.data || []
      storesList.value = storesRes.data.data || storesRes.data || []
    } catch (err) {
      console.error('Error fetching inventory lookups:', err)
    }
  }

  async function fetchFiscalYearsLookup() {
    try {
      const res = await reportsService.getFiscalYears()
      fiscalYearsList.value = Array.isArray(res.data?.data) ? res.data.data : []
    } catch {
      fiscalYearsList.value = []
    }
  }

  async function fetchFinancialLookups() {
    // كل قائمة مستقلة: رفض صلاحية إحداها لا يُفرغ بقية القوائم
    const emptyOnFailure = () => ({ data: { data: [] } })
    try {
      const [accountsRes, customersRes, suppliersRes, banksRes, storesRes, fiscalYearsRes] =
        await Promise.all([
          reportsService.getAccounts({ flat: 1 }).catch(emptyOnFailure),
          reportsService.getCustomers().catch(emptyOnFailure),
          reportsService.getSuppliers().catch(emptyOnFailure),
          reportsService.getBanks().catch(emptyOnFailure),
          reportsService.getStores().catch(emptyOnFailure),
          reportsService.getFiscalYears().catch(emptyOnFailure),
        ])
      accountsList.value = accountsRes.data.data || accountsRes.data || []
      lookupsCustomers.value = customersRes.data.data || customersRes.data || []
      lookupsSuppliers.value = suppliersRes.data.data || suppliersRes.data || []
      lookupsBanks.value = banksRes.data.data || banksRes.data || []
      storesList.value = storesRes.data.data || storesRes.data || []
      fiscalYearsList.value = Array.isArray(fiscalYearsRes.data?.data)
        ? fiscalYearsRes.data.data
        : []
    } catch (err) {
      console.error(err)
    }
  }

  return {
    loading,
    error,
    currentStockList,
    currentStockSummary,
    stockCardList,
    stockCardSummary,
    stockCardItemSearchResults,
    stockCardItemSearchLoading,
    stockCardItemSearchError,
    stockValuationList,
    stockValuationSummary,
    adjustmentsList,
    adjustmentsSummary,
    accountLedgerList,
    accountLedgerSummary,
    subLedgerList,
    subLedgerSummary,
    subLedgerSummaryList,
    subLedgerSummaryMeta,
    trialBalanceList,
    trialBalanceSummary,
    incomeStatementData,
    incomeStatementSections,
    incomeStatementSummary,
    profitAndLossData,
    profitAndLossSummary,
    balanceSheetData,
    balanceSheetSections,
    balanceSheetSummary,
    cashFlowData,
    cashFlowSummary,
    itemSalesList,
    itemSalesSummary,
    salesReportItemSearchResults,
    salesReportItemSearchLoading,
    salesReportItemSearchError,
    representativesPerformanceList,
    representativesPerformanceSummary,
    itemsList,
    storesList,
    accountsList,
    lookupsCustomers,
    lookupsSuppliers,
    lookupsBanks,
    fiscalYearsList,
    fetchCurrentStock,
    fetchStockCard,
    searchStockCardItems,
    fetchStockCardLookups,
    fetchStockValuation,
    fetchAdjustmentsSummary,
    fetchAccountLedger,
    fetchSubLedgerStatement,
    fetchSubLedgerSummary,
    fetchTrialBalance,
    fetchIncomeStatement,
    fetchProfitAndLoss,
    fetchBalanceSheet,
    fetchCashFlow,
    fetchItemSalesReport,
    searchSalesReportItems,
    fetchSalesRepresentativesPerformance,
    fetchLookups,
    fetchFinancialLookups,
    fetchFiscalYearsLookup,
  }
})
