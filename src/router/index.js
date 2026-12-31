import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'

// --- استيراد التخطيطات الرئيسية (Layouts) ---
import AppLayout from '@/components/layout/AppLayout.vue'
import AuthLayout from '@/components/layout/AuthLayout.vue'

// --- استيراد الصفحات الأساسية الثابتة ---
import LoginView from '@/views/LoginView.vue'
import DashboardView from '@/views/dashboard/DashboardView.vue'

// --- 1. مسارات البيانات الأساسية والتهيئة (Lazy Loading) ---
const CategoriesList = () => import('@/views/categories/CategoriesList.vue')
const UnitsList = () => import('@/views/units/UnitsList.vue')
const PriceListsList = () => import('@/views/price-lists/PriceListsList.vue')
const StoresList = () => import('@/views/stores/StoresList.vue')
const ItemsList = () => import('@/views/items/ItemsList.vue')
const CustomersList = () => import('@/views/customers/CustomersList.vue')
const SalesRepresentativesList = () =>
  import('@/views/sales-representatives/SalesRepresentativesList.vue')
const EmployeesList = () => import('@/views/employees/EmployeesList.vue')
const PayrollRun = () => import('@/views/employees/PayrollRun.vue')
const MyAccountView = () => import('@/views/employees/MyAccountView.vue')
const SuppliersList = () => import('@/views/suppliers/SuppliersList.vue')

// --- 2. مسارات موديول المحاسبة والمالية ---
const AccountsList = () => import('@/views/accounts/AccountsList.vue')
const TreasuriesList = () => import('@/views/treasuries/TreasuriesList.vue')
const BanksList = () => import('@/views/banks/BanksList.vue')
const ExpensesList = () => import('@/views/expenses/ExpensesList.vue')
const JournalEntriesList = () => import('@/views/journal-entries/JournalEntriesList.vue')
const JournalEntryForm = () => import('@/views/journal-entries/JournalEntryForm.vue')
const FiscalYearsList = () => import('@/views/fiscal-years/FiscalYearsList.vue')
const CostCentersList = () => import('@/views/cost-centers/CostCentersList.vue')
const VouchersList = () => import('@/views/vouchers/VouchersList.vue')
const ItemForm = () => import('@/views/items/ItemForm.vue')

// --- 3. مسارات موديول الحركات والعمليات التجارية ---
const OpeningStocksList = () => import('@/views/opening-stocks/OpeningStocksList.vue')
const OpeningStockForm = () => import('@/views/opening-stocks/OpeningStockForm.vue')
const PurchasesList = () => import('@/views/purchases/PurchasesList.vue')
const PurchaseForm = () => import('@/views/purchases/PurchaseForm.vue')
const SalesList = () => import('@/views/sales/SalesList.vue')
const SaleForm = () => import('@/views/sales/SaleForm.vue')
const InstallmentsList = () => import('@/views/installments/InstallmentsList.vue')
const MaterialConsumptionList = () => import('@/views/technician/MaterialConsumptionList.vue')
const TechnicianSaleForm = () => import('@/views/technician/TechnicianSaleForm.vue')

const StockAdjustmentsList = () => import('@/views/stock-adjustments/StockAdjustmentsList.vue')
const StockAdjustmentForm = () => import('@/views/stock-adjustments/StockAdjustmentForm.vue')

const StockTransfersList = () => import('@/views/stock-transfers/StockTransfersList.vue')
const StockTransferForm = () => import('@/views/stock-transfers/StockTransferForm.vue')

// مسارات موديول تفكيك وتجزئة الأصناف المخزنية
const DisassemblyList = () => import('@/views/disassembly/DisassemblyList.vue')
const DisassemblyForm = () => import('@/views/disassembly/DisassemblyForm.vue')

// --- 4. مسارات قسم التقارير الموحد والمعزول ---
const CurrentStockReport = () => import('@/views/reports/inventory/CurrentStockReport.vue')
const StockCardReport = () => import('@/views/reports/inventory/StockCardReport.vue')
const StockValuationReport = () => import('@/views/reports/inventory/StockValuationReport.vue')
const AdjustmentsSummaryReport = () =>
  import('@/views/reports/inventory/StockAdjustmentsReport.vue')
const AccountLedgerReport = () => import('@/views/reports/financial/AccountLedgerReport.vue')
const SubLedgerReport = () => import('@/views/reports/financial/SubLedgerReport.vue')
const SubLedgerSummaryReport = () => import('@/views/reports/financial/SubLedgerSummaryReport.vue')
const TrialBalanceReport = () => import('@/views/reports/financial/TrialBalanceReport.vue')
const IncomeStatementReport = () => import('@/views/reports/financial/IncomeStatementReport.vue')
const ProfitAndLossReport = () => import('@/views/reports/financial/ProfitAndLossReport.vue')
const BalanceSheetReport = () => import('@/views/reports/financial/BalanceSheetReport.vue')
const CashFlowReport = () => import('@/views/reports/financial/CashFlowReport.vue')
const ItemSalesReport = () => import('@/views/reports/sales/ItemSalesReport.vue')
const SalesRepresentativesReport = () =>
  import('@/views/reports/sales/SalesRepresentativesReport.vue')

// --- 5. مسارات إدارة النظام والنسخ الاحتياطي ---
const UsersList = () => import('@/views/users/UsersList.vue')
const RolesList = () => import('@/views/roles/RolesList.vue')
const BackupsList = () => import('@/views/settings/BackupsList.vue')
const SettingsView = () => import('@/views/settings/SettingsView.vue')
const PrintSummary = () => import('@/views/reports/PrintSummary.vue')

// --- مسارات موديول التسعير المتقدم وأسعار الصرف ---
const PricingView = () => import('@/views/pricing/PricingView.vue')

// --- 6. تطبيق المندوب على الجوال (تخطيط مستقل بشريط تنقل سفلي) ---
const RepLayout = () => import('@/components/layout/RepLayout.vue')
const RepHomeView = () => import('@/views/rep/RepHomeView.vue')
const RepCustomersView = () => import('@/views/rep/RepCustomersView.vue')
const RepCustomerDetailsView = () => import('@/views/rep/RepCustomerDetailsView.vue')
const RepCustomerStatementView = () => import('@/views/rep/RepCustomerStatementView.vue')
const RepAccountView = () => import('@/views/rep/RepAccountView.vue')
const RepCollectView = () => import('@/views/rep/RepCollectView.vue')
const RepReceiptsView = () => import('@/views/rep/RepReceiptsView.vue')
const RepSaleView = () => import('@/views/rep/RepSaleView.vue')
const RepSalesView = () => import('@/views/rep/RepSalesView.vue')

const routes = [
  // --- المسارات العامة (لا تتطلب مصادقة) ---
  {
    path: '/',
    component: AuthLayout,
    children: [
      { path: 'login', name: 'Login', component: LoginView },
      { path: '', redirect: '/login' },
    ],
  },

  // --- مسار نقطة البيع وشاشة الكاشير المستقلة بالكامل خارج إطار التطبيق ---
  {
    path: '/pos',
    name: 'PosTerminal',
    component: SaleForm,
    meta: {
      requiresAuth: true,
      permission: 'sale.create',
      isPos: true,
      title: 'شاشة نقطة البيع والكاشير السريع',
    },
  },

  // --- المسارات المحمية داخل النظام (تتطلب مصادقة وصلاحيات) ---
  {
    path: '/app',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      // لوحة التحكم الأساسية (متاحة لجميع المستخدمين المسجلين كصفحة هبوط افتراضية آمنة)
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: DashboardView,
      },

      // حساب الموظف المرتبط بالمستخدم الحالي (بلا صلاحية: السيرفر لا يعيد إلا حساب صاحب الجلسة)
      {
        path: 'my-account',
        name: 'MyAccount',
        component: MyAccountView,
      },

      // ==========================================
      // أ. مجموعة مسارات البيانات الأساسية (Simple Screens)
      // ==========================================
      {
        path: 'categories',
        name: 'CategoriesList',
        component: CategoriesList,
        meta: { permission: 'category.view' },
      },
      {
        path: 'units',
        name: 'UnitsList',
        component: UnitsList,
        meta: { permission: 'unit.view' },
      },
      {
        path: 'price-lists',
        name: 'PriceListsList',
        component: PriceListsList,
        meta: { permission: 'price_list.view' },
      },
      {
        path: 'stores',
        name: 'StoresList',
        component: StoresList,
        meta: { permission: 'store.view' },
      },
      {
        path: 'items',
        name: 'ItemsList',
        component: ItemsList,
        meta: { permission: 'item.view' },
      },
      {
        path: 'items/create',
        name: 'ItemCreate',
        component: ItemForm,
        meta: { permission: 'item.create' },
      },
      {
        path: 'items/:id/edit',
        name: 'ItemEdit',
        component: ItemForm,
        meta: { permission: 'item.update' },
      },
      // ==========================================
      // موديول التسعير المتقدم وأسعار الصرف
      // ==========================================
      {
        path: 'pricing',
        name: 'PricingView',
        component: PricingView,
        meta: {
          permission: [
            'pricing.bulk-reprice',
            'pricing.view-radar',
            'pricing.rollback',
            'pricing.manage-exchange-rates',
          ],
        },
      },
      {
        path: 'customers',
        name: 'CustomersList',
        component: CustomersList,
        meta: { permission: 'customer.view' },
      },
      {
        path: 'sales-representatives',
        name: 'SalesRepresentativesList',
        component: SalesRepresentativesList,
        meta: {
          permission: 'sales_representative.view',
          requiresSetting: 'sales_enable_representatives',
        },
      },
      {
        path: 'employees',
        name: 'EmployeesList',
        component: EmployeesList,
        meta: { permission: 'employee.view' },
      },
      {
        path: 'employees/payroll',
        name: 'PayrollRun',
        component: PayrollRun,
        meta: { permission: 'employee.payroll' },
      },
      {
        path: 'suppliers',
        name: 'SuppliersList',
        component: SuppliersList,
        meta: { permission: 'supplier.view' },
      },

      // ==========================================
      // ب. مجموعة مسارات موديول الحسابات والمالية
      // ==========================================
      {
        path: 'accounts',
        name: 'AccountsList',
        component: AccountsList,
        meta: { permission: 'account.view' },
      },
      {
        path: 'treasuries',
        name: 'TreasuriesList',
        component: TreasuriesList,
        meta: { permission: 'treasury.view' },
      },
      {
        path: 'banks',
        name: 'BanksList',
        component: BanksList,
        meta: { permission: 'bank.view' },
      },
      {
        path: 'expenses',
        name: 'ExpensesList',
        component: ExpensesList,
        meta: { permission: 'expense.view' },
      },
      {
        path: 'fiscal-years',
        name: 'FiscalYearsList',
        component: FiscalYearsList,
        meta: { permission: 'fiscal_year.view' },
      },
      {
        path: 'cost-centers',
        name: 'CostCentersList',
        component: CostCentersList,
        meta: { permission: 'cost_center.view' },
      },
      {
        path: 'journal-entries',
        name: 'JournalEntriesList',
        component: JournalEntriesList,
        meta: { permission: 'journal_entry.view' },
      },
      {
        path: 'journal-entries/create',
        name: 'JournalEntryCreate',
        component: JournalEntryForm,
        meta: { permission: 'journal_entry.create' },
      },
      {
        path: 'journal-entries/:id/edit',
        name: 'JournalEntryEdit',
        component: JournalEntryForm,
        meta: { permission: 'journal_entry.update' },
      },
      {
        path: 'vouchers/payment',
        name: 'PaymentVouchersList',
        component: VouchersList,
        meta: { permission: 'payment_voucher.view' },
        props: { forcedType: 'payment' },
      },
      {
        path: 'vouchers/receipt',
        name: 'ReceiptVouchersList',
        component: VouchersList,
        meta: { permission: 'receipt_voucher.view' },
        props: { forcedType: 'receipt' },
      },
      {
        // نفس شاشة سندات القبض مقصورة على مسودات تطبيق المندوب بانتظار الاعتماد
        path: 'vouchers/receipt/rep-collections',
        name: 'RepCollectionVouchersList',
        component: VouchersList,
        meta: {
          permission: 'receipt_voucher.view',
          requiresSetting: 'sales_enable_representatives',
        },
        props: { forcedType: 'receipt', forcedSource: 'rep_app', initialStatus: 'draft' },
      },

      // ==========================================
      // جـ. مجموعة مسارات موديول الحركات والعمليات التجارية
      // ==========================================
      {
        path: 'opening-stocks',
        name: 'OpeningStocksList',
        component: OpeningStocksList,
        meta: { permission: 'opening_stock.view' },
      },
      {
        path: 'opening-stocks/create',
        name: 'OpeningStockCreate',
        component: OpeningStockForm,
        meta: { permission: 'opening_stock.create' },
      },
      {
        path: 'opening-stocks/:id/edit',
        name: 'OpeningStockEdit',
        component: OpeningStockForm,
        meta: { permission: 'opening_stock.update' },
      },
      {
        path: 'purchases',
        name: 'PurchasesList',
        component: PurchasesList,
        meta: { permission: 'purchase.view' },
      },
      {
        path: 'purchases/create',
        name: 'PurchaseCreate',
        component: PurchaseForm,
        meta: { permission: ['purchase.draft', 'purchase.confirm'] },
      },
      {
        path: 'purchases/:id/edit',
        name: 'PurchaseEdit',
        component: PurchaseForm,
        meta: {
          permission: ['purchase.view', 'purchase.draft', 'purchase.confirm', 'purchase.update'],
        },
      },
      {
        path: 'sales',
        name: 'SalesList',
        component: SalesList,
        meta: { permission: 'sale.view' },
      },
      {
        // نفس شاشة الفواتير مفتوحة على مسودات تطبيق المندوب بانتظار الاعتماد (الفلاتر قابلة للتغيير)
        path: 'sales/rep-orders',
        name: 'RepSaleDraftsList',
        component: SalesList,
        meta: {
          permission: 'sale.view',
          requiresSetting: 'sales_enable_representatives',
        },
        props: { initialSource: 'rep_app', initialStatus: 'draft' },
      },
      {
        path: 'sales/create',
        name: 'SaleCreate',
        component: SaleForm,
        meta: { permission: 'sale.create' },
      },
      {
        path: 'sales/:id/edit',
        name: 'SaleEdit',
        component: SaleForm,
        meta: { permission: 'sale.update' },
      },
      {
        path: 'installments',
        name: 'InstallmentsList',
        component: InstallmentsList,
        meta: {
          permission: 'installment.view',
          requiresSetting: 'sales_enable_installments',
        },
      },
      {
        path: 'technician/sales',
        name: 'MaterialConsumptionList',
        component: MaterialConsumptionList,
        meta: { permission: 'sale.swap_raw_materials' },
      },
      {
        path: 'technician/sales/:id/edit',
        name: 'TechnicianSaleEdit',
        component: TechnicianSaleForm,
        meta: { permission: 'sale.swap_raw_materials' },
      },
      {
        path: 'stock-adjustments',
        name: 'StockAdjustmentsList',
        component: StockAdjustmentsList,
        meta: { permission: 'stock_adjustment.view' },
      },
      {
        path: 'stock-adjustments/create',
        name: 'StockAdjustmentCreate',
        component: StockAdjustmentForm,
        meta: { permission: 'stock_adjustment.create' },
      },
      {
        path: 'stock-adjustments/:id/edit',
        name: 'StockAdjustmentEdit',
        component: StockAdjustmentForm,
        meta: { permission: 'stock_adjustment.update' },
      },
      {
        path: 'stock-transfers',
        name: 'StockTransfersList',
        component: StockTransfersList,
        meta: { permission: 'stock_transfer.view' },
      },
      {
        path: 'stock-transfers/create',
        name: 'StockTransferCreate',
        component: StockTransferForm,
        meta: { permission: ['stock_transfer.draft', 'stock_transfer.confirm'] },
      },
      {
        path: 'stock-transfers/:id/edit',
        name: 'StockTransferEdit',
        component: StockTransferForm,
        meta: {
          permission: [
            'stock_transfer.view',
            'stock_transfer.draft',
            'stock_transfer.confirm',
            'stock_transfer.update',
          ],
        },
      },

      // مسارات موديول تفكيك وتجزئة الأصناف
      {
        path: 'disassemblies',
        name: 'DisassemblyList',
        component: DisassemblyList,
        meta: { permission: 'disassembly.view' },
      },
      {
        path: 'disassemblies/create',
        name: 'DisassemblyCreate',
        component: DisassemblyForm,
        meta: { permission: 'disassembly.create' },
      },
      {
        path: 'disassemblies/:id/edit',
        name: 'DisassemblyEdit',
        component: DisassemblyForm,
        meta: { permission: 'disassembly.create' },
      },

      // ==========================================
      // د. مجموعة مسارات قسم التقارير الموحد
      // ==========================================
      {
        path: 'reports/current-stock',
        name: 'CurrentStockReport',
        component: CurrentStockReport,
        meta: { permission: 'report.current_stock' },
      },
      {
        path: 'reports/stock-card',
        name: 'StockCardReport',
        component: StockCardReport,
        meta: { permission: 'report.stock_card' },
      },
      {
        path: 'reports/stock-valuation',
        name: 'StockValuationReport',
        component: StockValuationReport,
        meta: { permission: 'report.stock_valuation' },
      },
      {
        path: 'reports/adjustments-summary',
        name: 'AdjustmentsSummaryReport',
        component: AdjustmentsSummaryReport,
        meta: { permission: 'report.adjustments_summary' },
      },
      {
        path: 'reports/account-ledger',
        name: 'AccountLedgerReport',
        component: AccountLedgerReport,
        meta: { permission: 'report.account_statement' },
      },
      {
        path: 'reports/sub-ledger',
        name: 'SubLedgerReport',
        component: SubLedgerReport,
        meta: { permission: 'report.sub_ledger' },
      },
      {
        path: 'reports/sub-ledger-summary',
        name: 'SubLedgerSummaryReport',
        component: SubLedgerSummaryReport,
        meta: { permission: 'report.sub_ledger_summary' },
      },
      {
        path: 'reports/trial-balance',
        name: 'TrialBalanceReport',
        component: TrialBalanceReport,
        meta: { permission: 'report.trial_balance' },
      },
      {
        path: 'reports/income-statement',
        name: 'IncomeStatementReport',
        component: IncomeStatementReport,
        meta: { permission: 'report.income_statement' },
      },
      {
        path: 'reports/profit-and-loss',
        name: 'ProfitAndLossReport',
        component: ProfitAndLossReport,
        meta: { permission: 'report.profit_and_loss' },
      },
      {
        path: 'reports/balance-sheet',
        name: 'BalanceSheetReport',
        component: BalanceSheetReport,
        meta: { permission: 'report.balance_sheet' },
      },
      {
        path: 'reports/cash-flow',
        name: 'CashFlowReport',
        component: CashFlowReport,
        meta: { permission: 'report.cash_flow' },
      },
      {
        path: 'reports/item-sales',
        name: 'ItemSalesReport',
        component: ItemSalesReport,
        meta: { permission: 'report.item_sales' },
      },
      {
        path: 'reports/sales-representatives',
        name: 'SalesRepresentativesReport',
        component: SalesRepresentativesReport,
        meta: {
          permission: 'report.representatives',
          requiresSetting: 'sales_enable_representatives',
        },
      },

      // ==========================================
      // هـ. مسارات إدارة النظام وحسابات المستخدمين
      // ==========================================
      {
        path: 'users',
        name: 'UsersList',
        component: UsersList,
        meta: { permission: 'user.view' },
      },
      {
        path: 'roles',
        name: 'RolesList',
        component: RolesList,
        meta: { permission: 'role.view' },
      },
      {
        path: 'settings/backups',
        name: 'BackupsList',
        component: BackupsList,
        meta: { permission: 'backup.view' },
      },
      {
        path: 'settings',
        name: 'SettingsView',
        component: SettingsView,
        meta: { permission: 'setting.view' },
      },

      // التوجيه التلقائي للمسار الفارغ داخل التطبيق
      { path: '', redirect: '/app/dashboard' },
    ],
  },

  // --- تطبيق المندوب على الجوال (البيانات مقيّدة في الخادم بالمندوب المرتبط بالمستخدم) ---
  {
    path: '/rep',
    component: RepLayout,
    meta: { requiresAuth: true, permission: 'rep_portal.access' },
    children: [
      {
        path: '',
        name: 'RepHome',
        component: RepHomeView,
        meta: { title: 'الرئيسية', repSection: 'home' },
      },
      {
        path: 'customers',
        name: 'RepCustomers',
        component: RepCustomersView,
        meta: { title: 'عملائي', repSection: 'customers' },
      },
      {
        path: 'customers/:id',
        name: 'RepCustomerDetails',
        component: RepCustomerDetailsView,
        meta: { title: 'بطاقة العميل', repSection: 'customers', repBack: 'RepCustomers' },
      },
      {
        path: 'customers/:id/statement',
        name: 'RepCustomerStatement',
        component: RepCustomerStatementView,
        meta: { title: 'كشف حساب العميل', repSection: 'customers', repBack: 'RepCustomers' },
      },
      {
        path: 'customers/:id/collect',
        name: 'RepCollect',
        component: RepCollectView,
        meta: {
          title: 'تحصيل',
          repSection: 'customers',
          repBack: 'RepCustomers',
          permission: 'rep_portal.receipt_draft',
        },
      },
      {
        path: 'customers/:id/order',
        name: 'RepSaleCreate',
        component: RepSaleView,
        meta: {
          title: 'طلب جديد',
          repSection: 'customers',
          repBack: 'RepCustomers',
          permission: 'rep_portal.sale_draft',
        },
      },
      {
        path: 'sales',
        name: 'RepSales',
        component: RepSalesView,
        meta: { title: 'طلباتي', repSection: 'sales' },
      },
      {
        path: 'sales/:saleId/edit',
        name: 'RepSaleEdit',
        component: RepSaleView,
        meta: {
          title: 'تعديل الطلب',
          repSection: 'sales',
          repBack: 'RepSales',
          permission: 'rep_portal.sale_draft',
        },
      },
      {
        path: 'receipts',
        name: 'RepReceipts',
        component: RepReceiptsView,
        meta: { title: 'تحصيلاتي', repSection: 'receipts' },
      },
      {
        path: 'receipts/:voucherId/edit',
        name: 'RepReceiptEdit',
        component: RepCollectView,
        meta: {
          title: 'تعديل التحصيل',
          repSection: 'receipts',
          repBack: 'RepReceipts',
          permission: 'rep_portal.receipt_draft',
        },
      },
      {
        path: 'account',
        name: 'RepAccount',
        component: RepAccountView,
        meta: { title: 'حسابي', repSection: 'account' },
      },
    ],
  },

  // --- صفحة إلزامية لمن دخل بكلمة مرور مؤقتة ---
  {
    path: '/change-password',
    name: 'ForcePasswordChange',
    component: () => import('@/views/account/ForcePasswordChangeView.vue'),
    meta: { requiresAuth: true },
  },

  // --- مسارات نوافذ الطباعة الكاملة المعزولة ---
  {
    path: '/print/companies-summary',
    name: 'PrintSummary',
    component: PrintSummary,
    meta: { requiresAuth: true },
  },
  {
    path: '/print/company-statement',
    name: 'PrintCompanyStatement',
    component: () => import('@/views/reports/CompanyStatementPrint.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/print/sales/:id',
    name: 'PrintSale',
    component: () => import('@/views/sales/SalePrint.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/print/purchases/:id',
    name: 'PrintPurchase',
    component: () => import('@/views/purchases/PurchasePrint.vue'),
    meta: { requiresAuth: true, permission: 'purchase.view' },
  },
  {
    path: '/print/stock-transfers/:id',
    name: 'PrintStockTransfer',
    component: () => import('@/views/stock-transfers/StockTransferPrint.vue'),
    meta: { requiresAuth: true, permission: 'stock_transfer.view' },
  },
  {
    path: '/print/vouchers/:id',
    name: 'PrintVoucher',
    component: () => import('@/views/vouchers/VoucherPrint.vue'),
    meta: { requiresAuth: true },
  },

  {
    path: '/reports/financial/sub-ledger/print',
    name: 'SubLedgerPrint',
    component: () => import('@/views/reports/financial/SubLedgerPrint.vue'),
    meta: {
      requiresAuth: true,
      permission: 'report.sub_ledger',
      title: 'طباعة كشف الحساب المساعد',
    },
  },

  // جدار الحماية ضد أي مسارات عشوائية أو غير معرفة
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

// تحديث صلاحيات المستخدم من الخادم مرة واحدة عند كل فتح للنظام (الصلاحيات المحفوظة محلياً تعود لوقت تسجيل الدخول)
let userRefreshPromise = null

// --- حارس التنقل العام والمحمي (Global Navigation Guard) ---
router.beforeEach(async (to, from, next) => {
  const authStore = useAuthStore()

  // التحقق الفوري ما إذا كانت الصفحة تتطلب تسجيل دخول
  if (to.meta.requiresAuth) {
    if (!authStore.token) {
      authStore.returnUrl = to.fullPath
      next({ name: 'Login' })
    } else {
      // الجلسة منتهية وقد اختار المستخدم مغادرة الصفحة: لا فائدة من فتح شاشة أخرى قبل الدخول
      if (authStore.sessionExpired && to.path !== from.path) {
        next(false)
        authStore.endLocalSession()
        return
      }

      // قبل أي توجيه آخر (بما فيه تطبيق المندوب) حتى لا يتجاوز أحد تغيير الكلمة المؤقتة
      const mustChangePassword = Boolean(authStore.user?.must_change_password)
      if (mustChangePassword) {
        next(to.name === 'ForcePasswordChange' ? undefined : { name: 'ForcePasswordChange' })
        return
      }
      if (to.name === 'ForcePasswordChange') {
        next({ name: 'Dashboard' })
        return
      }

      if (!userRefreshPromise) {
        userRefreshPromise = authStore.refreshCurrentUser()
      }

      // المندوب الذي لا يملك لوحة التحكم يُوجَّه دائماً إلى تطبيق الجوال الخاص به
      const isRepOnlyUser =
        typeof authStore.can === 'function' &&
        authStore.can('rep_portal.access') &&
        !authStore.can('dashboard.view')
      if (isRepOnlyUser && !to.path.startsWith('/rep')) {
        next({ name: 'RepHome' })
        return
      }

      const requiredPermission = to.meta.permission

      if (requiredPermission && typeof authStore.can === 'function') {
        const hasAccess = () =>
          Array.isArray(requiredPermission)
            ? requiredPermission.some((perm) => authStore.can(perm))
            : authStore.can(requiredPermission)

        // قبل رفض الدخول ننتظر الصلاحيات المحدّثة من الخادم، فقد تكون مُنحت بعد آخر تسجيل دخول
        if (!hasAccess()) {
          await userRefreshPromise
        }

        if (!hasAccess()) {
          console.warn(
            `Access denied: route "${String(to.name)}" requires permission "${JSON.stringify(requiredPermission)}"`,
          )
          // منع حلقة إعادة التوجيه اللانهائية في حال كان المسار المستهدف هو لوحة التحكم بالفعل
          if (to.name === 'Dashboard') {
            next(false)
          } else {
            // إعادة التوجيه التلقائي الآمن إلى لوحة التحكم عند محاولة تخطي جدار الحماية
            next({ name: 'Dashboard' })
          }
          return
        }
      }

      // التحقق من تفعيل الميزة في إعدادات التشغيل العامة إن اشترط المسار ذلك
      if (to.meta.requiresSetting) {
        const settingStore = useSettingStore()
        if (!settingStore.runtimeLoaded) {
          await settingStore.fetchRuntimeSettings()
        }
        if (!settingStore.get(to.meta.requiresSetting, false)) {
          if (to.name === 'Dashboard') {
            next(false)
          } else {
            next({ name: 'Dashboard' })
          }
          return
        }
      }

      next()
    }
  } else {
    next()
  }
})

export default router
