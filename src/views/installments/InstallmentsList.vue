<!--src/views/installments/InstallmentsList.vue-->
<template>
  <div class="space-y-4 text-right font-sans" dir="rtl">
    <!-- 1. ترويسة الشاشة وأزرار الإجراءات السريعة -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-lg sm:text-xl font-black text-text-primary flex items-center gap-2">
          <span class="w-1.5 h-5 rounded-full bg-primary inline-block"></span>
          <span>متابعة السدادات والأقساط المستحقة</span>
        </h1>
        <p class="text-xs text-text-secondary mt-0.5">
          مراقبة مواعيد السداد اليومية، المتأخرات، وتقرير المديونيات الأسبوعي المجمّع للعملاء.
        </p>
      </div>

      <div class="flex items-center gap-2 flex-wrap no-print">
        <button
          type="button"
          @click="isReportShareModalOpen = true"
          class="px-3 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          title="حفظ التقرير الأسبوعي أو إرساله عبر واتساب"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <span>تقرير PDF</span>
        </button>

        <button
          type="button"
          @click="refreshAll"
          :disabled="installmentStore.loading || installmentStore.reportLoading"
          class="px-3 py-2 rounded-xl bg-surface-card hover:bg-surface-section border border-surface-border text-text-primary text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg
            class="w-4 h-4 text-primary"
            :class="{
              'animate-spin': installmentStore.loading || installmentStore.reportLoading,
            }"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <span>تحديث البيانات</span>
        </button>
      </div>
    </div>

    <!-- 1.5 شريط متابعة آخر عملية تحصيل تمت في الجلسة (للوصول الفوري للتعديل أو التراجع) -->
    <div
      v-if="lastCollectedAction"
      class="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3 no-print"
    >
      <div class="flex items-center gap-2.5 flex-wrap text-xs">
        <span
          class="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20 shrink-0"
        ></span>
        <span class="font-black text-text-primary">
          آخر تحصيل مسجّل:
          <span class="text-emerald-700 dark:text-emerald-300 font-mono">
            {{ formatCurrency(lastCollectedAction.voucher.amount) }}
          </span>
        </span>
        <span class="text-text-secondary">
          من العميل
          <strong class="text-text-primary">{{
            lastCollectedAction.installment?.customer_name || ''
          }}</strong>
        </span>
        <span
          class="px-2 py-0.5 rounded-md bg-surface-card border border-surface-border font-mono font-black text-[11px] text-primary"
        >
          {{ lastCollectedAction.voucher.voucher_number }}
        </span>
        <button
          type="button"
          @click="
            selectTab(lastCollectedAction.installment?.status === 'partial' ? 'partial' : 'paid')
          "
          class="text-[11px] font-bold text-primary hover:underline cursor-pointer"
        >
          ({{
            lastCollectedAction.installment?.status === 'partial'
              ? 'عرض في تبويب المسدد جزئياً'
              : 'عرض في تبويب المسددة'
          }})
        </button>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <button
          v-if="canEditPayment"
          type="button"
          @click="
            openPaymentActionModal(
              lastCollectedAction.voucher.id,
              lastCollectedAction.installment,
              'edit',
            )
          "
          class="px-2.5 py-1 rounded-lg bg-surface-card hover:bg-primary hover:text-white border border-surface-border text-[11px] font-bold text-text-primary transition-colors cursor-pointer"
        >
          تعديل السداد
        </button>

        <button
          v-if="canReversePayment"
          type="button"
          @click="
            openPaymentActionModal(
              lastCollectedAction.voucher.id,
              lastCollectedAction.installment,
              'reverse',
            )
          "
          class="px-2.5 py-1 rounded-lg bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/30 text-[11px] font-bold transition-colors cursor-pointer"
        >
          تراجع عن السداد
        </button>

        <button
          type="button"
          @click="openVoucherPrint(lastCollectedAction.voucher.id)"
          class="px-2.5 py-1 rounded-lg bg-surface-card hover:bg-surface-section border border-surface-border text-[11px] font-bold text-text-secondary transition-colors cursor-pointer"
        >
          طباعة السند
        </button>

        <button
          type="button"
          @click="lastCollectedAction = null"
          class="p-1 text-text-muted hover:text-text-primary rounded-lg cursor-pointer"
          title="إخفاء الشريط"
        >
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>

    <!-- 2. بطاقات المؤشرات السريعة (KPI Cards) -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
      <!-- مستحق اليوم -->
      <button
        type="button"
        @click="selectTab('today')"
        class="p-3.5 rounded-2xl bg-surface-section border text-right transition-all cursor-pointer shadow-2xs"
        :class="
          activeTab === 'today'
            ? 'border-warning ring-2 ring-warning/25'
            : 'border-surface-border hover:border-warning/50'
        "
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-text-secondary">مستحق اليوم</span>
          <span
            class="px-2 py-0.5 rounded-md bg-warning/15 text-warning font-mono font-black text-xs"
          >
            {{ summary.today_count }} قسط
          </span>
        </div>
        <div class="mt-2 text-lg sm:text-xl font-mono font-black text-warning">
          {{ formatCurrency(summary.today_amount) }}
        </div>
      </button>

      <!-- المتأخرات -->
      <button
        type="button"
        @click="selectTab('overdue')"
        class="p-3.5 rounded-2xl bg-surface-section border text-right transition-all cursor-pointer shadow-2xs"
        :class="
          activeTab === 'overdue'
            ? 'border-danger ring-2 ring-danger/25'
            : 'border-surface-border hover:border-danger/50'
        "
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-text-secondary">متأخرات السداد</span>
          <span
            class="px-2 py-0.5 rounded-md bg-danger/15 text-danger font-mono font-black text-xs"
          >
            {{ summary.overdue_count }} قسط
          </span>
        </div>
        <div class="mt-2 text-lg sm:text-xl font-mono font-black text-danger">
          {{ formatCurrency(summary.overdue_amount) }}
        </div>
      </button>

      <!-- القادمة خلال 7 أيام -->
      <button
        type="button"
        @click="selectTab('upcoming')"
        class="p-3.5 rounded-2xl bg-surface-section border text-right transition-all cursor-pointer shadow-2xs"
        :class="
          activeTab === 'upcoming'
            ? 'border-info ring-2 ring-info/25'
            : 'border-surface-border hover:border-info/50'
        "
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-text-secondary">القادمة (خلال 7 أيام)</span>
          <span class="px-2 py-0.5 rounded-md bg-info/15 text-info font-mono font-black text-xs">
            {{ summary.next_7_days_count }} قسط
          </span>
        </div>
        <div class="mt-2 text-lg sm:text-xl font-mono font-black text-info">
          {{ formatCurrency(summary.next_7_days_amount) }}
        </div>
      </button>

      <!-- إجمالي المديونية المجدولة المفتوحة -->
      <button
        type="button"
        @click="selectTab('weekly_report')"
        class="p-3.5 rounded-2xl bg-surface-section border text-right transition-all cursor-pointer shadow-2xs"
        :class="
          activeTab === 'weekly_report'
            ? 'border-primary ring-2 ring-primary/25'
            : 'border-surface-border hover:border-primary/50'
        "
      >
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-text-secondary">إجمالي الأقساط المفتوحة</span>
          <span
            class="px-2 py-0.5 rounded-md bg-primary/15 text-primary font-mono font-black text-xs"
          >
            {{ summary.total_open_count }} قسط
          </span>
        </div>
        <div class="mt-2 text-lg sm:text-xl font-mono font-black text-primary">
          {{ formatCurrency(summary.total_open_amount) }}
        </div>
      </button>
    </div>

    <!-- 3. شريط التبويبات والفلاتر -->
    <div
      class="p-3 rounded-2xl bg-surface-section border border-surface-border shadow-2xs space-y-3 no-print"
    >
      <!-- التبويبات -->
      <div class="flex items-center gap-1.5 flex-wrap border-b border-surface-border/70 pb-2.5">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          @click="selectTab(tab.key)"
          class="px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5"
          :class="
            activeTab === tab.key
              ? 'bg-primary text-white shadow-2xs'
              : 'bg-surface-ground text-text-secondary hover:bg-surface-card hover:text-text-primary border border-surface-border/60'
          "
        >
          <span>{{ tab.label }}</span>
          <span
            v-if="tab.badge !== null"
            class="px-1.5 py-0.2 rounded-md font-mono text-[10px]"
            :class="
              activeTab === tab.key ? 'bg-white/20 text-white' : 'bg-surface-card text-text-primary'
            "
          >
            {{ tab.badge }}
          </span>
        </button>
      </div>

      <!-- شريط البحث ونطاق التاريخ -->
      <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div :class="showDateFilters ? 'md:col-span-6' : 'md:col-span-9'">
          <label class="block text-[11px] font-bold text-text-secondary mb-1">
            بحث سريع (اسم العميل، الهاتف، رقم الفاتورة، أو مسمى الدفعة)
          </label>
          <input
            type="text"
            v-model="filters.search"
            @input="onSearchInput"
            placeholder="ابحث باسم العميل أو رقم الفاتورة..."
            class="w-full h-9 px-3 bg-surface-ground border border-surface-border rounded-xl text-xs text-text-primary placeholder:text-text-muted focus:border-primary focus:outline-none"
          />
        </div>

        <template v-if="showDateFilters">
          <div class="md:col-span-2">
            <label class="block text-[11px] font-bold text-text-secondary mb-1">من تاريخ</label>
            <input
              type="date"
              v-model="filters.from_date"
              @change="applyFilters"
              class="w-full h-9 px-2.5 bg-surface-ground border border-surface-border rounded-xl font-mono text-xs text-text-primary focus:border-primary focus:outline-none cursor-pointer"
            />
          </div>

          <div class="md:col-span-2">
            <label class="block text-[11px] font-bold text-text-secondary mb-1">إلى تاريخ</label>
            <input
              type="date"
              v-model="filters.to_date"
              @change="applyFilters"
              class="w-full h-9 px-2.5 bg-surface-ground border border-surface-border rounded-xl font-mono text-xs text-text-primary focus:border-primary focus:outline-none cursor-pointer"
            />
          </div>
        </template>

        <div :class="showDateFilters ? 'md:col-span-2' : 'md:col-span-3'">
          <button
            type="button"
            @click="resetFilters"
            class="w-full h-9 px-3 rounded-xl bg-surface-ground hover:bg-surface-card border border-surface-border text-text-secondary hover:text-text-primary text-xs font-bold transition-colors cursor-pointer"
          >
            إعادة ضبط الفلاتر
          </button>
        </div>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- 4.أ محتوى تبويب تقرير المديونيات الأسبوعي (تقرير السبت)               -->
    <!-- ===================================================================== -->
    <div
      v-if="activeTab === 'weekly_report'"
      id="weekly-debt-print-area"
      class="bg-surface-section rounded-2xl border border-surface-border shadow-2xs overflow-hidden"
    >
      <!-- ترويسة التقرير -->
      <div
        class="p-4 bg-surface-header/60 border-b border-surface-border flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h2 class="text-sm sm:text-base font-black text-text-primary">
            تقرير المديونيات الأسبوعي المجمّع للعملاء
          </h2>
          <p class="text-[11px] text-text-secondary mt-0.5 font-mono">
            تاريخ التقرير: {{ weeklyReport.report_date || '-' }} • نهاية الأسبوع الحالي:
            {{ weeklyReport.week_end || '-' }}
          </p>
        </div>

        <div class="flex items-center gap-3 flex-wrap text-xs">
          <div class="px-3 py-1.5 rounded-xl bg-surface-card border border-surface-border">
            <span class="text-text-muted ml-1">عدد العملاء المدينين:</span>
            <strong class="font-mono font-black text-text-primary">
              {{ weeklyReport.totals.customers_count }}
            </strong>
          </div>

          <div class="px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/30">
            <span class="text-primary font-bold ml-1">إجمالي المديونية المجدولة:</span>
            <strong class="font-mono font-black text-primary text-sm">
              {{ formatCurrency(weeklyReport.totals.total_scheduled_debt) }}
            </strong>
          </div>
        </div>
      </div>

      <!-- حالة التحميل -->
      <div v-if="installmentStore.reportLoading" class="p-10 text-center text-xs text-text-muted">
        جاري تجميع مديونيات العملاء...
      </div>

      <!-- حالة عدم وجود مديونيات -->
      <div
        v-else-if="weeklyReport.customers.length === 0"
        class="p-10 text-center text-xs font-bold text-text-muted"
      >
        لا توجد أقساط مفتوحة على العملاء حالياً.
      </div>

      <!-- جدول المديونيات المجمّع لكل عميل في سطر واحد -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-right border-collapse text-xs">
          <thead>
            <tr
              class="bg-surface-ground border-b border-surface-border text-text-secondary font-black text-[11px]"
            >
              <th class="p-3 w-10 text-center">#</th>
              <th class="p-3">اسم العميل</th>
              <th class="p-3 text-center">الفواتير / الأقساط</th>
              <th class="p-3 text-left text-danger">متأخرات</th>
              <th class="p-3 text-left text-warning">مستحق اليوم</th>
              <th class="p-3 text-left text-info">خلال 7 أيام</th>
              <th class="p-3 text-left">أقساط قادمة</th>
              <th class="p-3 text-left text-primary">إجمالي المديونية</th>
              <th class="p-3 text-center">أقرب استحقاق</th>
              <th class="p-3 text-center no-print">التفاصيل</th>
            </tr>
          </thead>

          <tbody>
            <template v-for="(cust, idx) in weeklyReport.customers" :key="cust.customer_id">
              <tr
                class="border-b border-surface-border/70 hover:bg-surface-ground/60 transition-colors"
              >
                <td class="p-3 text-center font-mono text-text-muted">{{ idx + 1 }}</td>

                <td class="p-3">
                  <div class="font-black text-text-primary">{{ cust.customer_name }}</div>
                  <div v-if="cust.customer_phone" class="text-[11px] font-mono text-text-muted">
                    {{ cust.customer_phone }}
                  </div>
                </td>

                <td class="p-3 text-center font-mono font-bold text-text-secondary">
                  {{ cust.invoices_count }} فاتورة / {{ cust.installments_count }} قسط
                </td>

                <td class="p-3 text-left font-mono font-black text-danger">
                  {{ cust.overdue_amount > 0 ? formatCurrency(cust.overdue_amount) : '-' }}
                </td>

                <td class="p-3 text-left font-mono font-black text-warning">
                  {{ cust.due_today_amount > 0 ? formatCurrency(cust.due_today_amount) : '-' }}
                </td>

                <td class="p-3 text-left font-mono font-bold text-info">
                  {{
                    cust.due_this_week_amount > 0 ? formatCurrency(cust.due_this_week_amount) : '-'
                  }}
                </td>

                <td class="p-3 text-left font-mono font-bold text-text-secondary">
                  {{ cust.future_amount > 0 ? formatCurrency(cust.future_amount) : '-' }}
                </td>

                <td class="p-3 text-left font-mono font-black text-primary text-sm">
                  {{ formatCurrency(cust.total_scheduled_debt) }}
                </td>

                <td class="p-3 text-center font-mono font-bold text-text-primary">
                  {{ cust.next_due_date || '-' }}
                </td>

                <td class="p-3 text-center no-print">
                  <div class="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      @click="toggleCustomerExpand(cust.customer_id)"
                      class="px-2.5 py-1 rounded-lg bg-surface-ground hover:bg-primary hover:text-white border border-surface-border text-[11px] font-bold text-text-secondary transition-colors cursor-pointer"
                    >
                      {{ expandedCustomers.includes(cust.customer_id) ? 'طي' : 'الأقساط' }}
                    </button>

                    <button
                      v-if="cust.customer_phone"
                      type="button"
                      @click="sendCustomerWeeklyWhatsApp(cust)"
                      class="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 hover:text-white border border-emerald-500/30 transition-colors cursor-pointer"
                      title="إرسال ملخص المديونية عبر واتساب"
                    >
                      <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path
                          d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.771.82 2.791.82 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.586-5.766-5.768-5.766zm9.969 5.766c0 5.518-4.482 10-10 10-1.705 0-3.32-.428-4.743-1.185l-5.257 1.376 1.4-5.122c-.832-1.482-1.3-3.195-1.3-5.011 0-5.518 4.482-10 10-10 5.518 0 10 4.482 10 10z"
                        />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>

              <!-- الصف الفرعي القابل للتوسيع لعرض أقساط العميل وسندات التحصيل الجزئية والتعديل والتراجع -->
              <tr
                v-if="expandedCustomers.includes(cust.customer_id)"
                class="bg-surface-ground/50 border-b border-surface-border no-print"
              >
                <td colspan="10" class="p-3">
                  <div
                    class="rounded-xl border border-surface-border bg-surface-card overflow-hidden"
                  >
                    <table class="w-full text-right border-collapse text-[11px]">
                      <thead>
                        <tr
                          class="bg-surface-ground text-text-muted border-b border-surface-border"
                        >
                          <th class="p-2">الفاتورة</th>
                          <th class="p-2">الدفعة</th>
                          <th class="p-2 text-center">تاريخ الاستحقاق</th>
                          <th class="p-2 text-left">قيمة القسط</th>
                          <th class="p-2 text-left">المسدد</th>
                          <th class="p-2 text-left">المتبقي</th>
                          <th class="p-2 text-center">الحالة</th>
                          <th class="p-2 text-center">سندات القبض (تعديل / تراجع)</th>
                          <th class="p-2 text-center">إجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr
                          v-for="subInst in cust.installments"
                          :key="subInst.id"
                          class="border-b border-surface-border/50 last:border-b-0"
                        >
                          <td class="p-2 font-mono font-bold text-primary">
                            {{ subInst.invoice_number }}
                            <span
                              v-if="subInst.pending_rep_collection_amount > 0"
                              class="block mt-1 w-fit px-1.5 py-0.5 rounded-md bg-warning/10 border border-warning/30 text-warning font-sans text-[10px] font-bold"
                              title="مبلغ حصّله المندوب على هذه الفاتورة ولم يُعتمد بعد من شاشة تحصيلات المناديب"
                            >
                              تحصيل مندوب بانتظار الاعتماد:
                              {{ formatCurrency(subInst.pending_rep_collection_amount) }}
                            </span>
                          </td>
                          <td class="p-2 font-mono font-black">{{ subInst.label }}</td>
                          <td class="p-2 text-center font-mono">
                            <span :class="subInst.is_overdue ? 'text-danger font-bold' : ''">
                              {{ subInst.due_date }}
                            </span>
                            <span
                              v-if="subInst.is_overdue"
                              class="mr-1 text-[10px] text-danger font-bold"
                            >
                              (متأخر {{ subInst.overdue_days }} ي)
                            </span>
                          </td>
                          <td class="p-2 text-left font-mono">
                            {{ formatCurrency(subInst.amount) }}
                          </td>
                          <td class="p-2 text-left font-mono text-success font-bold">
                            {{ formatCurrency(subInst.paid_amount) }}
                          </td>
                          <td class="p-2 text-left font-mono font-black text-warning">
                            {{ formatCurrency(subInst.remaining_amount) }}
                          </td>
                          <td class="p-2 text-center">
                            <span
                              class="px-2 py-0.5 rounded-lg text-[10px] font-black"
                              :class="statusBadgeClass(subInst)"
                            >
                              {{ subInst.status_label }}
                            </span>
                          </td>
                          <td class="p-2 text-center">
                            <div
                              v-if="Array.isArray(subInst.payments) && subInst.payments.length > 0"
                              class="flex flex-col items-center gap-1"
                            >
                              <div
                                v-for="pay in subInst.payments"
                                :key="pay.id"
                                class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px]"
                              >
                                <span
                                  class="font-mono font-black text-emerald-700 dark:text-emerald-300"
                                  :title="`التاريخ: ${pay.payment_date || '-'}`"
                                >
                                  {{ pay.voucher_number || `#${pay.voucher_id}` }}
                                </span>

                                <span class="font-mono font-bold text-text-secondary">
                                  ({{ formatCurrency(pay.amount) }})
                                </span>

                                <button
                                  v-if="canEditPayment"
                                  type="button"
                                  @click="
                                    openPaymentActionModal(
                                      pay.voucher_id,
                                      {
                                        ...subInst,
                                        customer_id: cust.customer_id,
                                        customer_name: cust.customer_name,
                                      },
                                      'edit',
                                    )
                                  "
                                  class="px-1.5 py-0.5 rounded bg-surface-card hover:bg-primary hover:text-white border border-surface-border text-text-primary font-bold transition-colors cursor-pointer"
                                  title="تعديل مبلغ أو تاريخ أو حساب السداد"
                                >
                                  تعديل
                                </button>

                                <button
                                  v-if="canReversePayment"
                                  type="button"
                                  @click="
                                    openPaymentActionModal(
                                      pay.voucher_id,
                                      {
                                        ...subInst,
                                        customer_id: cust.customer_id,
                                        customer_name: cust.customer_name,
                                      },
                                      'reverse',
                                    )
                                  "
                                  class="px-1.5 py-0.5 rounded bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/30 font-bold transition-colors cursor-pointer"
                                  title="التراجع عن السداد وإلغاء السند"
                                >
                                  تراجع
                                </button>

                                <button
                                  type="button"
                                  @click="openVoucherPrint(pay.voucher_id)"
                                  class="p-0.5 text-text-muted hover:text-primary transition-colors cursor-pointer"
                                  title="طباعة سند القبض"
                                >
                                  <svg
                                    class="w-3.5 h-3.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      stroke-linecap="round"
                                      stroke-linejoin="round"
                                      stroke-width="2"
                                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                                    />
                                  </svg>
                                </button>
                              </div>
                            </div>
                            <span v-else class="text-text-muted text-[10px]">-</span>
                          </td>
                          <td class="p-2 text-center">
                            <button
                              v-if="canCollect && subInst.remaining_amount > 0"
                              type="button"
                              @click="
                                openCollectModal({
                                  ...subInst,
                                  customer_id: cust.customer_id,
                                  customer_name: cust.customer_name,
                                })
                              "
                              class="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary-dark text-white text-[10px] font-black cursor-pointer"
                            >
                              تحصيل
                            </button>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>

          <!-- سطر الإجماليات النهائية -->
          <tfoot>
            <tr
              class="bg-surface-header border-t-2 border-surface-border font-black text-xs text-text-primary"
            >
              <td colspan="3" class="p-3 text-right">الإجمالي العام لجميع العملاء:</td>
              <td class="p-3 text-left font-mono text-danger">
                {{ formatCurrency(weeklyReport.totals.overdue_amount) }}
              </td>
              <td class="p-3 text-left font-mono text-warning">
                {{ formatCurrency(weeklyReport.totals.due_today_amount) }}
              </td>
              <td class="p-3 text-left font-mono text-info">
                {{ formatCurrency(weeklyReport.totals.due_this_week_amount) }}
              </td>
              <td class="p-3 text-left font-mono text-text-secondary">
                {{ formatCurrency(weeklyReport.totals.future_amount) }}
              </td>
              <td class="p-3 text-left font-mono text-primary text-sm">
                {{ formatCurrency(weeklyReport.totals.total_scheduled_debt) }}
              </td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- 4.ب جدول الأقساط التفصيلي (اليوم / المتأخرات / القادمة / الجزئية / المسددة / الكل) -->
    <!-- ===================================================================== -->
    <div
      v-else
      class="bg-surface-section rounded-2xl border border-surface-border shadow-2xs overflow-hidden"
    >
      <div v-if="installmentStore.loading" class="p-10 text-center text-xs text-text-muted">
        جاري تحميل جدول الأقساط...
      </div>

      <div
        v-else-if="installmentStore.installments.length === 0"
        class="p-10 text-center space-y-2"
      >
        <p class="text-xs font-bold text-text-muted">
          لا توجد أقساط مطابقة للتبويب أو الفلاتر المحددة حالياً.
        </p>
        <div class="flex items-center justify-center gap-2 flex-wrap">
          <button
            v-if="activeTab !== 'partial' && (summary.partial_count || 0) > 0"
            type="button"
            @click="selectTab('partial')"
            class="px-3 py-1.5 rounded-xl bg-info/10 hover:bg-info text-info hover:text-white border border-info/30 text-xs font-bold transition-colors cursor-pointer"
          >
            عرض المسدد جزئياً ({{ summary.partial_count }})
          </button>

          <button
            v-if="activeTab !== 'paid'"
            type="button"
            @click="selectTab('paid')"
            class="px-3 py-1.5 rounded-xl bg-surface-ground hover:bg-primary hover:text-white border border-surface-border text-xs font-bold text-text-secondary transition-colors cursor-pointer"
          >
            عرض سجل الدفعات المسددة بالكامل
          </button>
        </div>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-right border-collapse text-xs">
          <thead>
            <tr
              class="bg-surface-ground border-b border-surface-border text-text-secondary font-black text-[11px]"
            >
              <th class="p-3">العميل</th>
              <th class="p-3 text-center">رقم الفاتورة</th>
              <th class="p-3 text-center">الدفعة</th>
              <th class="p-3 text-center">تاريخ الاستحقاق</th>
              <th class="p-3 text-left">قيمة القسط</th>
              <th class="p-3 text-left">المسدد</th>
              <th class="p-3 text-left">المتبقي</th>
              <th class="p-3 text-center">الحالة</th>
              <th class="p-3 text-center">سندات القبض (تعديل / تراجع)</th>
              <th class="p-3 text-center">الإجراءات</th>
            </tr>
          </thead>

          <tbody>
            <tr
              v-for="inst in installmentStore.installments"
              :key="inst.id"
              class="border-b border-surface-border/70 hover:bg-surface-ground/60 transition-colors"
            >
              <!-- العميل -->
              <td class="p-3">
                <div class="font-black text-text-primary">
                  {{ inst.customer_name || 'غير محدد' }}
                </div>
                <div v-if="inst.customer_phone" class="text-[11px] font-mono text-text-muted">
                  {{ inst.customer_phone }}
                </div>
              </td>

              <!-- رقم الفاتورة -->
              <td class="p-3 text-center">
                <RouterLink
                  v-if="inst.sale_id"
                  :to="{ name: 'SaleEdit', params: { id: inst.sale_id } }"
                  class="font-mono font-black text-primary hover:underline"
                >
                  {{ inst.invoice_number }}
                </RouterLink>
                <span v-else class="font-mono text-text-muted">-</span>
                <RouterLink
                  v-if="inst.pending_rep_collection_amount > 0"
                  :to="{ name: 'RepCollectionVouchersList' }"
                  class="mt-1 mx-auto block w-fit px-1.5 py-0.5 rounded-md bg-warning/10 border border-warning/30 text-warning text-[10px] font-bold hover:underline"
                  title="مبلغ حصّله المندوب على هذه الفاتورة ولم يُعتمد بعد — اضغط للاعتماد من تحصيلات المناديب"
                >
                  تحصيل مندوب بانتظار الاعتماد:
                  {{ formatCurrency(inst.pending_rep_collection_amount) }}
                </RouterLink>
              </td>

              <!-- مسمى الدفعة -->
              <td class="p-3 text-center">
                <span
                  class="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-primary font-mono font-black text-[11px]"
                >
                  {{ inst.label }}
                </span>
              </td>

              <!-- تاريخ الاستحقاق والتأخير -->
              <td class="p-3 text-center font-mono">
                <div
                  class="font-bold"
                  :class="inst.is_overdue ? 'text-danger' : 'text-text-primary'"
                >
                  {{ inst.due_date }}
                </div>
                <span
                  v-if="inst.is_overdue"
                  class="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-danger/15 text-danger text-[10px] font-bold"
                >
                  متأخر {{ inst.overdue_days }} يوم
                </span>
              </td>

              <!-- قيمة القسط -->
              <td class="p-3 text-left font-mono font-bold text-text-primary">
                {{ formatCurrency(inst.amount) }}
                <div v-if="inst.returned_amount > 0" class="text-[10px] text-info font-normal">
                  مرتجع: -{{ formatCurrency(inst.returned_amount) }}
                </div>
              </td>

              <!-- المسدد -->
              <td class="p-3 text-left font-mono font-bold text-success">
                {{ formatCurrency(inst.paid_amount) }}
              </td>

              <!-- المتبقي -->
              <td class="p-3 text-left font-mono font-black text-sm">
                <span :class="inst.remaining_amount > 0 ? 'text-warning' : 'text-text-muted'">
                  {{ formatCurrency(inst.remaining_amount) }}
                </span>
              </td>

              <!-- الحالة -->
              <td class="p-3 text-center">
                <span
                  class="px-2 py-0.5 rounded-lg text-[10px] font-black"
                  :class="statusBadgeClass(inst)"
                >
                  {{ inst.status_label }}
                </span>
              </td>

              <!-- سندات القبض المرتبطة مع أزرار التعديل والتراجع والطباعة -->
              <td class="p-3 text-center">
                <div
                  v-if="Array.isArray(inst.payments) && inst.payments.length > 0"
                  class="flex flex-col items-center gap-1.5"
                >
                  <div
                    v-for="pay in inst.payments"
                    :key="pay.id"
                    class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-[10px]"
                  >
                    <span
                      class="font-mono font-black text-emerald-700 dark:text-emerald-300"
                      :title="`التاريخ: ${pay.payment_date || '-'}`"
                    >
                      {{ pay.voucher_number || `#${pay.voucher_id}` }}
                    </span>

                    <span class="font-mono font-bold text-text-secondary">
                      ({{ formatCurrency(pay.amount) }})
                    </span>

                    <button
                      v-if="canEditPayment"
                      type="button"
                      @click="openPaymentActionModal(pay.voucher_id, inst, 'edit')"
                      class="px-1.5 py-0.5 rounded bg-surface-card hover:bg-primary hover:text-white border border-surface-border text-text-primary font-bold transition-colors cursor-pointer"
                      title="تعديل مبلغ أو تاريخ أو حساب السداد"
                    >
                      تعديل
                    </button>

                    <button
                      v-if="canReversePayment"
                      type="button"
                      @click="openPaymentActionModal(pay.voucher_id, inst, 'reverse')"
                      class="px-1.5 py-0.5 rounded bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/30 font-bold transition-colors cursor-pointer"
                      title="التراجع عن السداد وإلغاء السند"
                    >
                      تراجع
                    </button>

                    <button
                      type="button"
                      @click="openVoucherPrint(pay.voucher_id)"
                      class="p-0.5 text-text-muted hover:text-primary transition-colors cursor-pointer"
                      title="طباعة سند القبض"
                    >
                      <svg
                        class="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          stroke-width="2"
                          d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
                <span v-else class="text-text-muted text-[11px]">-</span>
              </td>

              <!-- الإجراءات -->
              <td class="p-3 text-center">
                <div class="inline-flex items-center gap-1.5">
                  <button
                    v-if="canCollect && inst.remaining_amount > 0 && inst.status !== 'cancelled'"
                    type="button"
                    @click="openCollectModal(inst)"
                    class="px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-[11px] font-black transition-colors cursor-pointer shadow-2xs"
                  >
                    تحصيل
                  </button>

                  <button
                    v-if="inst.customer_phone && inst.remaining_amount > 0"
                    type="button"
                    @click="sendInstallmentWhatsAppReminder(inst)"
                    class="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 hover:text-white border border-emerald-500/30 transition-colors cursor-pointer"
                    title="إرسال تذكير سداد عبر واتساب"
                  >
                    <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                      <path
                        d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.771.82 2.791.82 3.181 0 5.767-2.586 5.768-5.766 0-3.18-2.586-5.766-5.768-5.766zm9.969 5.766c0 5.518-4.482 10-10 10-1.705 0-3.32-.428-4.743-1.185l-5.257 1.376 1.4-5.122c-.832-1.482-1.3-3.195-1.3-5.011 0-5.518 4.482-10 10-10 5.518 0 10 4.482 10 10z"
                      />
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- شريط التصفح (Pagination) -->
      <div
        v-if="pagination.last_page > 1"
        class="p-3 bg-surface-ground/50 border-t border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <span class="text-text-secondary">
          إجمالي السجلات: <strong class="font-mono">{{ pagination.total }}</strong> • صفحة
          <strong class="font-mono">{{ pagination.current_page }}</strong> من
          <strong class="font-mono">{{ pagination.last_page }}</strong>
        </span>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            :disabled="pagination.current_page <= 1"
            @click="changePage(pagination.current_page - 1)"
            class="px-3 py-1 rounded-lg bg-surface-card border border-surface-border text-text-primary font-bold disabled:opacity-40 cursor-pointer"
          >
            السابق
          </button>
          <button
            type="button"
            :disabled="pagination.current_page >= pagination.last_page"
            @click="changePage(pagination.current_page + 1)"
            class="px-3 py-1 rounded-lg bg-surface-card border border-surface-border text-text-primary font-bold disabled:opacity-40 cursor-pointer"
          >
            التالي
          </button>
        </div>
      </div>
    </div>

    <!-- 5. نافذة التحصيل السريع وإصدار سند القبض -->
    <CollectInstallmentModal
      v-model="isCollectModalOpen"
      :installment="selectedInstallment"
      @collected="handleInstallmentCollected"
    />

    <!-- 6. نافذة تعديل السداد أو التراجع الكامل وإلغاء سند القبض -->
    <EditInstallmentPaymentModal
      v-model="isPaymentActionModalOpen"
      :voucher-id="selectedVoucherId"
      :installment="selectedPaymentInstallment"
      :initial-mode="paymentActionMode"
      @updated="handlePaymentUpdated"
      @reversed="handlePaymentReversed"
    />

    <!-- 7. نافذة حفظ التقرير الأسبوعي PDF أو إرساله عبر واتساب -->
    <WeeklyReportShareModal v-model="isReportShareModalOpen" :report-date="summary.date" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/authStore'
import { useInstallmentStore } from '@/stores/installmentStore'
import { formatCurrency } from '@/utils/formatters'
import { useToast } from 'vue-toastification'
import CollectInstallmentModal from './components/CollectInstallmentModal.vue'
import EditInstallmentPaymentModal from './components/EditInstallmentPaymentModal.vue'
import WeeklyReportShareModal from './components/WeeklyReportShareModal.vue'

const toast = useToast()
const authStore = useAuthStore()
const installmentStore = useInstallmentStore()

const { summary, pagination, weeklyReport } = storeToRefs(installmentStore)

const canCollect = computed(() => authStore.can('installment.collect'))
const canEditPayment = computed(() => authStore.can('receipt_voucher.update'))
const canReversePayment = computed(() => authStore.can('receipt_voucher.delete'))

const activeTab = ref('today')
const expandedCustomers = ref([])
const isCollectModalOpen = ref(false)
const selectedInstallment = ref(null)
const isReportShareModalOpen = ref(false)

// حالات التعديل والتراجع الفوري على سندات التحصيل
const lastCollectedAction = ref(null)
const isPaymentActionModalOpen = ref(false)
const selectedVoucherId = ref(null)
const selectedPaymentInstallment = ref(null)
const paymentActionMode = ref('edit')

const filters = ref({
  search: '',
  from_date: '',
  to_date: '',
})

let searchTimeout = null

const tabs = computed(() => [
  { key: 'today', label: 'مستحق اليوم', badge: summary.value.today_count },
  { key: 'overdue', label: 'المتأخرات', badge: summary.value.overdue_count },
  { key: 'upcoming', label: 'القادمة', badge: summary.value.next_7_days_count },
  {
    key: 'weekly_report',
    label: 'تقرير المديونيات الأسبوعي (السبت)',
    badge: null,
  },
  { key: 'partial', label: 'مسدد جزئياً', badge: summary.value.partial_count || 0 },
  { key: 'paid', label: 'المسددة', badge: null },
  { key: 'all', label: 'الكل', badge: null },
])

const showDateFilters = computed(() => {
  return ['upcoming', 'paid', 'all'].includes(activeTab.value)
})

const statusBadgeClass = (inst) => {
  if (inst.status === 'paid') {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  }
  if (inst.status === 'cancelled') {
    return 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
  }
  if (inst.is_overdue) {
    return 'bg-danger/15 text-danger'
  }
  if (inst.status === 'partial') {
    return 'bg-info/15 text-info'
  }
  return 'bg-warning/15 text-warning'
}

const loadActiveTabData = async (page = 1) => {
  if (activeTab.value === 'weekly_report') {
    await installmentStore.fetchWeeklyDebtReport({
      search: filters.value.search || undefined,
    })
    return
  }

  await installmentStore.fetchInstallments(page, {
    tab: activeTab.value,
    search: filters.value.search || undefined,
    from_date:
      showDateFilters.value && filters.value.from_date ? filters.value.from_date : undefined,
    to_date: showDateFilters.value && filters.value.to_date ? filters.value.to_date : undefined,
  })
}

const refreshAll = async () => {
  await Promise.all([installmentStore.fetchSummary(), loadActiveTabData(1)])
}

const selectTab = async (tabKey) => {
  activeTab.value = tabKey
  await loadActiveTabData(1)
}

const onSearchInput = () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    loadActiveTabData(1)
  }, 350)
}

const applyFilters = () => {
  loadActiveTabData(1)
}

const resetFilters = () => {
  filters.value = {
    search: '',
    from_date: '',
    to_date: '',
  }
  loadActiveTabData(1)
}

const changePage = (page) => {
  loadActiveTabData(page)
}

const toggleCustomerExpand = (customerId) => {
  if (expandedCustomers.value.includes(customerId)) {
    expandedCustomers.value = expandedCustomers.value.filter((id) => id !== customerId)
  } else {
    expandedCustomers.value.push(customerId)
  }
}

const openCollectModal = (inst) => {
  selectedInstallment.value = inst
  isCollectModalOpen.value = true
}

const handleInstallmentCollected = async (collectedResult) => {
  if (collectedResult?.voucher) {
    lastCollectedAction.value = {
      installment: collectedResult.installment || selectedInstallment.value,
      voucher: collectedResult.voucher,
      settledCount: collectedResult.settled_installments_count || 1,
    }
  }

  await Promise.all([
    installmentStore.fetchSummary(),
    loadActiveTabData(pagination.value.current_page || 1),
  ])
}

const openPaymentActionModal = (voucherId, inst = null, actionMode = 'edit') => {
  if (!voucherId) return
  selectedVoucherId.value = voucherId
  selectedPaymentInstallment.value = inst
  paymentActionMode.value = actionMode
  isPaymentActionModalOpen.value = true
}

const handlePaymentUpdated = async (updatedVoucher) => {
  if (
    lastCollectedAction.value &&
    updatedVoucher &&
    Number(lastCollectedAction.value.voucher?.id) === Number(updatedVoucher.id)
  ) {
    lastCollectedAction.value = {
      ...lastCollectedAction.value,
      voucher: updatedVoucher,
    }
  }

  await Promise.all([
    installmentStore.fetchSummary(),
    loadActiveTabData(pagination.value.current_page || 1),
  ])
}

const handlePaymentReversed = async ({ voucherId }) => {
  if (
    lastCollectedAction.value &&
    Number(lastCollectedAction.value.voucher?.id) === Number(voucherId)
  ) {
    lastCollectedAction.value = null
  }

  await Promise.all([
    installmentStore.fetchSummary(),
    loadActiveTabData(pagination.value.current_page || 1),
  ])
}

const openVoucherPrint = (voucherId) => {
  if (!voucherId) return
  window.open(`/print/vouchers/${voucherId}`, '_blank')
}

const parseSudanPhoneForWhatsApp = (rawPhone) => {
  if (!rawPhone) return { valid: false }
  let clean = rawPhone.toString().replace(/[^0-9]/g, '')
  if (!clean) return { valid: false }

  if (clean.startsWith('00249')) clean = clean.substring(2)
  if ((clean.startsWith('09') || clean.startsWith('01')) && clean.length === 10) {
    return { valid: true, phone: '249' + clean.substring(1) }
  }
  if ((clean.startsWith('9') || clean.startsWith('1')) && clean.length === 9) {
    return { valid: true, phone: '249' + clean }
  }
  if (clean.startsWith('249') && clean.length === 12) {
    return { valid: true, phone: clean }
  }
  if (clean.length >= 10 && clean.length <= 15 && !clean.startsWith('0')) {
    return { valid: true, phone: clean }
  }
  return { valid: false }
}

const openWhatsAppChat = (rawPhone, message) => {
  const res = parseSudanPhoneForWhatsApp(rawPhone)
  if (!res.valid) {
    toast.error('رقم هاتف العميل غير متطابق مع صيغ الواتساب المعتمدة.')
    return
  }

  const encoded = encodeURIComponent(message)
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
  const url = isMobile
    ? `whatsapp://send?phone=${res.phone}&text=${encoded}`
    : `https://web.whatsapp.com/send?phone=${res.phone}&text=${encoded}`

  window.open(url, '_blank')
}

const sendInstallmentWhatsAppReminder = (inst) => {
  const msg = `مرحباً ${inst.customer_name || 'عميلنا العزيز'}،\nنود تذكيركم باستحقاق الدفعة (${inst.label}) الخاصة بالفاتورة (${inst.invoice_number}):\nتاريخ الاستحقاق: ${inst.due_date}\nالمبلغ المتبقي للسداد: ${formatCurrency(inst.remaining_amount)}.\nشاكرين لكم حسن تعاونكم.`
  openWhatsAppChat(inst.customer_phone, msg)
}

const sendCustomerWeeklyWhatsApp = (cust) => {
  const lines = [
    `مرحباً ${cust.customer_name}،`,
    `ملخص المديونية المجدولة حتى تاريخ (${weeklyReport.value.report_date || ''}):`,
  ]
  if (cust.overdue_amount > 0) {
    lines.push(`- متأخرات سابقة: ${formatCurrency(cust.overdue_amount)}`)
  }
  if (cust.due_today_amount > 0) {
    lines.push(`- مستحق اليوم: ${formatCurrency(cust.due_today_amount)}`)
  }
  if (cust.due_this_week_amount > 0) {
    lines.push(`- مستحق خلال هذا الأسبوع: ${formatCurrency(cust.due_this_week_amount)}`)
  }
  lines.push(`إجمالي المديونية المجدولة: ${formatCurrency(cust.total_scheduled_debt)}.`)
  lines.push(`شاكرين لكم حسن تعاونكم.`)

  openWhatsAppChat(cust.customer_phone, lines.join('\n'))
}

onMounted(async () => {
  await refreshAll()
})
</script>

<style scoped>
@media print {
  .no-print {
    display: none !important;
  }
}
</style>
