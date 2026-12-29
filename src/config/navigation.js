// src/config/navigation.js
import {
  HomeIcon,
  Squares2X2Icon,
  BanknotesIcon,
  DocumentChartBarIcon,
  Cog6ToothIcon,
  ShoppingCartIcon,
  ReceiptRefundIcon,
  ArchiveBoxIcon,
  UserCircleIcon,
} from '@heroicons/vue/24/outline'

/**
 * إعدادات القائمة الجانبية للنظام
 * - تم تقسيم القائمة إلى فئات هيكلية واضحة (Headers)
 * - إسناد خاصية theme لكل مجموعة للفرز البصري الدلالي
 */
export const navigationConfig = [
  // ==========================================================================
  // الكتلة الأولى: الرئيسية والعمليات اليومية (Daily Operations)
  // ==========================================================================
  {
    type: 'header',
    name: 'الرئيسية والعمليات اليومية',
  },
  {
    name: 'لوحة التحكم',
    routeName: 'Dashboard',
    icon: HomeIcon,
    permission: 'dashboard.view',
    theme: 'primary',
  },
  {
    name: 'حسابي',
    routeName: 'MyAccount',
    icon: UserCircleIcon,
    requiresEmployeeLink: true,
    theme: 'primary',
  },
  {
    name: 'المبيعات والمشتريات',
    icon: ShoppingCartIcon,
    theme: 'primary',
    children: [
      {
        name: 'فواتير المبيعات',
        routeName: 'SalesList',
        permission: 'sale.view',
      },
      {
        name: 'طلبات المناديب',
        routeName: 'RepSaleDraftsList',
        permission: 'sale.view',
        requiresSetting: 'sales_enable_representatives',
        badgeKey: 'pendingRepSales',
      },
      {
        name: 'السدادات والأقساط',
        routeName: 'InstallmentsList',
        permission: 'installment.view',
        requiresSetting: 'sales_enable_installments',
      },
      {
        name: 'فواتير المشتريات',
        routeName: 'PurchasesList',
        permission: 'purchase.view',
      },
    ],
  },
  {
    name: 'إدارة المخازن',
    icon: ArchiveBoxIcon,
    theme: 'amber',
    children: [
      {
        name: 'التحويلات بين المخازن',
        routeName: 'StockTransfersList',
        permission: 'stock_transfer.view',
      },
      {
        name: 'التسويات الجردية',
        routeName: 'StockAdjustmentsList',
        permission: 'stock_adjustment.view',
      },
      {
        name: 'أذونات التفكيك والتجزئة',
        routeName: 'DisassemblyList',
        permission: 'disassembly.view',
      },
      {
        name: 'بضاعة أول المدة',
        routeName: 'OpeningStocksList',
        permission: 'opening_stock.view',
      },
    ],
  },
  {
    name: 'السندات والحركات المالية',
    icon: ReceiptRefundIcon,
    theme: 'emerald',
    children: [
      {
        name: 'سندات القبض',
        routeName: 'ReceiptVouchersList',
        permission: 'receipt_voucher.view',
      },
      {
        name: 'تحصيلات المناديب',
        routeName: 'RepCollectionVouchersList',
        permission: 'receipt_voucher.view',
        requiresSetting: 'sales_enable_representatives',
        badgeKey: 'pendingRepCollections',
      },
      {
        name: 'سندات الصرف',
        routeName: 'PaymentVouchersList',
        permission: 'payment_voucher.view',
      },
      {
        name: 'كشف الحساب المساعد',
        routeName: 'SubLedgerReport',
        permission: 'report.sub_ledger',
      },
    ],
  },

  // ==========================================================================
  // الكتلة الثانية: التهيئة والبيانات الأساسية (Master Data)
  // ==========================================================================
  {
    type: 'header',
    name: 'التهيئة والمحاسبة',
  },
  {
    name: 'البيانات الأساسية',
    icon: Squares2X2Icon,
    theme: 'sky',
    children: [
      {
        name: 'مجموعات الأصناف',
        routeName: 'CategoriesList',
        permission: 'category.view',
      },
      {
        name: 'وحدات القياس',
        routeName: 'UnitsList',
        permission: 'unit.view',
      },
      {
        name: 'فئات أسعار البيع',
        routeName: 'PriceListsList',
        permission: 'price_list.view',
      },
      {
        name: 'المخازن والمستودعات',
        routeName: 'StoresList',
        permission: 'store.view',
      },
      {
        name: 'العملة وسياسات التسعير',
        routeName: 'PricingView',
        permission: [
          'pricing.bulk-reprice',
          'pricing.view-radar',
          'pricing.rollback',
          'pricing.manage-exchange-rates',
        ],
      },
      {
        name: 'دليل الأصناف والخدمات',
        routeName: 'ItemsList',
        permission: 'item.view',
      },
      {
        name: 'إدارة العملاء',
        routeName: 'CustomersList',
        permission: 'customer.view',
      },
      {
        name: 'إدارة المناديب',
        routeName: 'SalesRepresentativesList',
        permission: 'sales_representative.view',
        requiresSetting: 'sales_enable_representatives',
      },
      {
        name: 'الموظفون',
        routeName: 'EmployeesList',
        permission: 'employee.view',
      },
      {
        name: 'ترحيل وصرف الرواتب',
        routeName: 'PayrollRun',
        permission: 'employee.payroll',
      },
      {
        name: 'إدارة الموردين',
        routeName: 'SuppliersList',
        permission: 'supplier.view',
      },
    ],
  },
  {
    name: 'المالية والمحاسبة',
    icon: BanknotesIcon,
    permission: 'account.view',
    theme: 'emerald',
    children: [
      {
        name: 'شجرة الحسابات',
        routeName: 'AccountsList',
        permission: 'account.view',
      },
      {
        name: 'الخزائن المالية',
        routeName: 'TreasuriesList',
        permission: 'treasury.view',
      },
      {
        name: 'الحسابات البنكية',
        routeName: 'BanksList',
        permission: 'bank.view',
      },
      {
        name: 'بنود المصروفات',
        routeName: 'ExpensesList',
        permission: 'expense.view',
      },
      {
        name: 'دفتر القيود اليومية',
        routeName: 'JournalEntriesList',
        permission: 'journal_entry.view',
      },
      {
        name: 'السنوات المالية',
        routeName: 'FiscalYearsList',
        permission: 'fiscal_year.view',
      },
      {
        name: 'مراكز التكلفة',
        routeName: 'CostCentersList',
        permission: 'cost_center.view',
      },
    ],
  },

  // ==========================================================================
  // الكتلة الثالثة: التقارير والرقابة (Reports & BI)
  // ==========================================================================
  {
    type: 'header',
    name: 'المخرجات والتقارير',
  },
  {
    name: 'قسم التقارير',
    icon: DocumentChartBarIcon,
    theme: 'indigo',
    children: [
      {
        type: 'header',
        name: 'تقارير المبيعات',
      },
      {
        name: 'مبيعات الأصناف',
        routeName: 'ItemSalesReport',
        permission: 'report.item_sales',
      },
      {
        name: 'أداء المناديب والعمولات',
        routeName: 'SalesRepresentativesReport',
        permission: 'report.representatives',
        requiresSetting: 'sales_enable_representatives',
      },
      {
        type: 'header',
        name: 'تقارير المخازن والمستودعات',
      },
      {
        name: 'تقرير المخزون الحالي',
        routeName: 'CurrentStockReport',
        permission: 'report.current_stock',
      },
      {
        name: 'تقرير كارت الصنف',
        routeName: 'StockCardReport',
        permission: 'report.stock_card',
      },
      {
        name: 'تقرير تقييم المخزون',
        routeName: 'StockValuationReport',
        permission: 'report.stock_valuation',
      },
      {
        name: 'ملخص التسويات الجردية',
        routeName: 'AdjustmentsSummaryReport',
        permission: 'report.adjustments_summary',
      },
      {
        type: 'header',
        name: 'التقارير المالية والختامية',
      },
      {
        name: 'دفتر الأستاذ العام',
        routeName: 'AccountLedgerReport',
        permission: 'report.account_statement',
      },
      {
        name: 'أرصدة الأستاذ المساعد',
        routeName: 'SubLedgerSummaryReport',
        permission: 'report.sub_ledger_summary',
      },
      {
        name: 'ميزان المراجعة بالأرصدة',
        routeName: 'TrialBalanceReport',
        permission: 'report.trial_balance',
      },
      {
        name: 'قائمة الدخل المالي',
        routeName: 'IncomeStatementReport',
        permission: 'report.income_statement',
      },
      {
        name: 'حساب الأرباح والخسائر',
        routeName: 'ProfitAndLossReport',
        permission: 'report.profit_and_loss',
      },
      {
        name: 'قائمة المركز المالي',
        routeName: 'BalanceSheetReport',
        permission: 'report.balance_sheet',
      },
      {
        name: 'قائمة التدفقات النقدية',
        routeName: 'CashFlowReport',
        permission: 'report.cash_flow',
      },
    ],
  },

  // ==========================================================================
  // الكتلة الرابعة: الإدارة العامة والنظام (Administration)
  // ==========================================================================
  {
    type: 'header',
    name: 'إدارة النظام',
  },
  {
    name: 'الإدارة العامة',
    icon: Cog6ToothIcon,
    permission: 'user.view',
    theme: 'slate',
    children: [
      {
        name: 'إدارة المستخدمين',
        routeName: 'UsersList',
        permission: 'user.view',
      },
      {
        name: 'الأدوار والصلاحيات',
        routeName: 'RolesList',
        permission: 'role.view',
      },
      {
        name: 'النسخ الاحتياطي للبيانات',
        routeName: 'BackupsList',
        permission: 'backup.view',
      },
      {
        name: 'إعدادات النظام',
        routeName: 'SettingsView',
        permission: 'setting.view',
      },
    ],
  },
]
