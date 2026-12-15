import apiClient from './apiClient' // المسار النسبي الصحيح والمجرب في مشروعك

const prefix = '/reports'

export default {
  // --- تقارير المخازن والمستودعات ---
  getCurrentStock(filters = {}) {
    return apiClient.get(`${prefix}/inventory/current-stock`, { params: filters })
  },

  searchStockCardItems(search) {
    return apiClient.get(`${prefix}/inventory/stock-card/items`, {
      params: { search },
    })
  },

  getStockCard(filters = {}) {
    return apiClient.get(`${prefix}/inventory/stock-card`, { params: filters })
  },

  getStockValuation(filters = {}) {
    return apiClient.get(`${prefix}/inventory/valuation`, { params: filters })
  },

  getAdjustmentsSummary(filters = {}) {
    return apiClient.get(`${prefix}/inventory/adjustments-summary`, { params: filters })
  },

  // --- التقارير المالية والمحاسبية ---
  getAccountLedger(filters = {}) {
    return apiClient.get(`${prefix}/financial/account-ledger`, { params: filters })
  },

  getSubLedger(filters = {}) {
    return apiClient.get(`${prefix}/financial/sub-ledger`, { params: filters })
  },

  getSubLedgerSummary(filters = {}) {
    return apiClient.get(`${prefix}/financial/sub-ledger-summary`, { params: filters })
  },

  getTrialBalance(filters = {}) {
    return apiClient.get(`${prefix}/financial/trial-balance`, { params: filters })
  },

  getIncomeStatement(filters = {}) {
    return apiClient.get(`${prefix}/financial/income-statement`, { params: filters })
  },

  getProfitAndLoss(filters = {}) {
    return apiClient.get(`${prefix}/financial/profit-and-loss`, { params: filters })
  },

  getBalanceSheet(filters = {}) {
    return apiClient.get(`${prefix}/financial/balance-sheet`, { params: filters })
  },

  getCashFlow(filters = {}) {
    return apiClient.get(`${prefix}/financial/cash-flow`, { params: filters })
  },

  // --- تقارير المبيعات وتحليل الأصناف والخدمات ---
  searchSalesReportItems(search) {
    return apiClient.get(`${prefix}/sales/items-search`, {
      params: { search },
    })
  },

  getItemSalesReport(filters = {}) {
    return apiClient.get(`${prefix}/sales/items-summary`, { params: filters })
  },

  getSalesRepresentativesPerformance(filters = {}) {
    return apiClient.get(`${prefix}/sales/representatives-performance`, { params: filters })
  },

  // --- قوائم المساعدة والتصفية (Lookups) لخدمة التقارير الشاملة ---
  getItems() {
    return apiClient.get('/items')
  },

  getStores() {
    return apiClient.get('/stores')
  },

  getAccounts(params = {}) {
    return apiClient.get('/accounts', { params })
  },

  getEmployees(params = { per_page: 1000 }) {
    return apiClient.get('/employees', { params })
  },

  getCustomers() {
    return apiClient.get('/customers')
  },

  getSuppliers() {
    return apiClient.get('/suppliers')
  },

  getBanks() {
    return apiClient.get('/banks')
  },

  getFiscalYears() {
    return apiClient.get('/fiscal-years')
  },
}
