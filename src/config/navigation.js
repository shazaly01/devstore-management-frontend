// src/config/navigation.js
import {
  HomeIcon,
  Squares2X2Icon,
  BanknotesIcon,
  DocumentChartBarIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  ShoppingCartIcon,
  ShoppingBagIcon,
  ReceiptRefundIcon,
  AdjustmentsHorizontalIcon,
  ArrowsRightLeftIcon,
  ScissorsIcon,
  CalendarDaysIcon,
  ArchiveBoxIcon,
} from '@heroicons/vue/24/outline'

/**
 * إعدادات القائمة الجانبية للنظام
 * - تم تقسيم القائمة إلى فئات هيكلية واضحة (Headers)
 * - إسناد خاصية theme لكل مجموعة للفرز البصري الدلالي
 */
export const navigationConfig = [
  // ==========================================================================
  // الكتلة الأولى: العمليات والمدخلات اليومية (Daily Operations)
  // ==========================================================================
  {
    type: 'header',
    name: 'العمليات والمدخلات اليومية',
  },
  {
    name: 'لوحة التحكم',
    routeName: 'Dashboard',
    icon: HomeIcon,
    permission: 'dashboard.view',
    theme: 'primary',
  },
  {
    name: 'فواتير المبيعات',
    routeName: 'SalesList',
    icon: ShoppingCartIcon,
    permission: 'sale.view',
    theme: 'primary',
  },
  {
    name: 'السدادات والأقساط',
    routeName: 'InstallmentsList',
    icon: CalendarDaysIcon,
    permission: 'installment.view',
    requiresSetting: 'sales_enable_installments',
    theme: 'primary',
  },
  {
    name: 'فواتير المشتريات',
    routeName: 'PurchasesList',
    icon: ShoppingBagIcon,
    permission: 'purchase.view',
    theme: 'primary',
  },
  {
    name: 'أذونات التفكيك والتجزئة',
    routeName: 'DisassemblyList',
    icon: ScissorsIcon,
    permission: 'disassembly.view',
    theme: 'primary',
  },
  {
    name: 'سندات الصرف',
    routeName: 'PaymentVouchersList',
    icon: ReceiptRefundIcon,
    permission: 'payment_voucher.view',
    theme: 'primary',
  },
  {
    name: 'سندات القبض',
    routeName: 'ReceiptVouchersList',
    icon: ReceiptRefundIcon,
    permission: 'receipt_voucher.view',
    theme: 'primary',
  },
  {
    name: 'بضاعة أول المدة',
    routeName: 'OpeningStocksList',
    icon: ArchiveBoxIcon,
    permission: 'opening_stock.view',
    theme: 'primary',
  },
  {
    name: 'التسويات الجردية',
    routeName: 'StockAdjustmentsList',
    icon: AdjustmentsHorizontalIcon,
    permission: 'stock_adjustment.view',
    theme: 'primary',
  },
  {
    name: 'التحويلات بين المخازن',
    routeName: 'StockTransfersList',
    icon: ArrowsRightLeftIcon,
    permission: 'stock_transfer.view',
    theme: 'primary',
  },
  {
    name: 'كشف الحساب المساعد',
    routeName: 'SubLedgerReport',
    icon: DocumentTextIcon,
    permission: 'report.sub_ledger',
    theme: 'primary',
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
        name: 'المخازن والمستودعات',
        routeName: 'StoresList',
        permission: 'store.view',
      },
      {
        name: 'العملة وسياسات التسعير',
        routeName: 'PricingView',
        permission: 'pricing.view',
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
    permission: 'report.view',
    theme: 'indigo',
    children: [
      {
        type: 'header',
        name: 'تقارير المبيعات',
      },
      {
        name: 'مبيعات الأصناف',
        routeName: 'ItemSalesReport',
        permission: 'report.financial',
      },
      {
        name: 'أداء المناديب والعمولات',
        routeName: 'SalesRepresentativesReport',
        permission: 'report.financial',
        requiresSetting: 'sales_enable_representatives',
      },
      {
        type: 'header',
        name: 'تقارير المخازن والمستودعات',
      },
      {
        name: 'تقرير المخزون الحالي',
        routeName: 'CurrentStockReport',
        permission: 'report.inventory',
      },
      {
        name: 'تقرير كارت الصنف',
        routeName: 'StockCardReport',
        permission: 'report.inventory',
      },
      {
        name: 'تقرير تقييم المخزون',
        routeName: 'StockValuationReport',
        permission: 'report.inventory',
      },
      {
        name: 'ملخص التسويات الجردية',
        routeName: 'AdjustmentsSummaryReport',
        permission: 'report.inventory',
      },
      {
        type: 'header',
        name: 'التقارير المالية والختامية',
      },
      {
        name: 'دفتر الأستاذ العام',
        routeName: 'AccountLedgerReport',
        permission: 'report.financial',
      },
      {
        name: 'أرصدة الأستاذ المساعد',
        routeName: 'SubLedgerSummaryReport',
        permission: 'report.financial',
      },
      {
        name: 'ميزان المراجعة بالأرصدة',
        routeName: 'TrialBalanceReport',
        permission: 'report.financial',
      },
      {
        name: 'قائمة الدخل المالي',
        routeName: 'IncomeStatementReport',
        permission: 'report.financial',
      },
      {
        name: 'حساب الأرباح والخسائر',
        routeName: 'ProfitAndLossReport',
        permission: 'report.financial',
      },
      {
        name: 'قائمة المركز المالي',
        routeName: 'BalanceSheetReport',
        permission: 'report.financial',
      },
      {
        name: 'قائمة التدفقات النقدية',
        routeName: 'CashFlowReport',
        permission: 'report.financial',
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
