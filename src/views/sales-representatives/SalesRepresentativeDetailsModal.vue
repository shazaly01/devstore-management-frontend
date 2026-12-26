<!--src/views/sales-representatives/SalesRepresentativeDetailsModal.vue-->
<template>
  <Transition
    enter-active-class="transition ease-out duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition ease-in duration-150"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div
      v-if="modelValue"
      class="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-40 p-3 sm:p-4"
      @click.self="close"
    >
      <div
        class="bg-surface-section border border-surface-border border-t-4 border-t-primary rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-right font-sans"
        role="dialog"
        aria-modal="true"
        dir="rtl"
      >
        <!-- الترويسة -->
        <div
          class="px-5 py-4 bg-surface-header border-b border-surface-border flex flex-wrap justify-between items-center gap-3 shrink-0"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              v-if="repInfo?.code"
              class="px-2.5 py-0.5 rounded-md bg-primary/15 text-primary font-mono font-black text-xs border border-primary/30"
            >
              {{ repInfo.code }}
            </span>
            <h3 class="text-lg font-black text-text-primary">
              {{ repInfo?.name || 'ملف وحساب المندوب' }}
            </h3>
            <AppBadge
              v-if="repInfo?.territory"
              variant="info"
              size="xs"
              pill
            >
              {{ repInfo.territory }}
            </AppBadge>
            <AppBadge
              v-if="repInfo"
              :variant="repInfo.is_active ? 'success' : 'neutral'"
              size="xs"
              pill
              dot
            >
              {{ repInfo.is_active ? 'نشط' : 'غير نشط' }}
            </AppBadge>
          </div>

          <div class="flex items-center gap-2">
            <AppButton
              v-if="
                authStore.can(
                  currentBalance < 0 ? 'receipt_voucher.create' : 'payment_voucher.create',
                ) && repInfo
              "
              size="sm"
              @click="handleOpenSettlement"
              class="flex items-center gap-1.5"
            >
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              <span>{{ settlementButtonLabel }}</span>
            </AppButton>

            <AppButton
              v-if="authStore.can('report.sub_ledger') && repInfo"
              size="sm"
              variant="secondary"
              @click="openSubLedgerReport"
            >
              كشف الحساب المحاسبي
            </AppButton>

            <button
              type="button"
              @click="close"
              class="text-text-muted hover:text-text-primary p-1.5 rounded-lg hover:bg-surface-card transition-colors cursor-pointer"
              aria-label="إغلاق"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2.2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        <!-- المحتوى القابل للتمرير -->
        <div class="p-5 overflow-y-auto flex-1 space-y-5 custom-scrollbar">
          <!-- فلتر الفترة الزمنية -->
          <div
            class="flex flex-wrap items-end justify-between gap-3 p-3 rounded-xl bg-surface-ground border border-surface-border"
          >
            <div class="flex flex-wrap items-end gap-3">
              <div>
                <label class="block text-[11px] font-bold text-text-secondary mb-1">من تاريخ</label>
                <input
                  type="date"
                  v-model="dateFilters.from_date"
                  class="h-9 px-2.5 bg-surface-section border border-surface-border rounded-lg text-text-primary font-mono text-xs font-bold focus:border-primary outline-none"
                />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-text-secondary mb-1">إلى تاريخ</label>
                <input
                  type="date"
                  v-model="dateFilters.to_date"
                  class="h-9 px-2.5 bg-surface-section border border-surface-border rounded-lg text-text-primary font-mono text-xs font-bold focus:border-primary outline-none"
                />
              </div>
              <AppButton size="sm" :disabled="statementLoading" @click="loadStatement">
                تحديث الفترة
              </AppButton>
              <AppButton
                v-if="dateFilters.from_date || dateFilters.to_date"
                size="sm"
                variant="secondary"
                @click="resetDateFilters"
              >
                عرض الكل
              </AppButton>
            </div>

            <div class="flex flex-wrap items-center gap-3 text-xs text-text-muted font-bold">
              <span>
                عمولة البيع:
                <span class="font-mono font-black text-info mr-1">
                  {{ Number(repInfo?.sales_commission_rate || 0).toFixed(2) }}%
                </span>
              </span>
              <span class="text-surface-border">|</span>
              <span>
                عمولة التحصيل:
                <span class="font-mono font-black text-primary mr-1">
                  {{ Number(repInfo?.commission_rate || 0).toFixed(2) }}%
                </span>
              </span>
            </div>
          </div>

          <!-- حالة التحميل -->
          <div v-if="statementLoading && !statementData" class="py-16 text-center text-text-muted text-sm">
            جاري تحميل ملف وحساب المندوب...
          </div>

          <template v-else-if="statementData">
            <!-- بطاقات الملخص المالي -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div
                class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4"
                :class="
                  currentBalance > 0
                    ? 'border-r-success'
                    : currentBalance < 0
                      ? 'border-r-danger'
                      : 'border-r-surface-border'
                "
              >
                <div class="text-[11px] font-bold text-text-muted">الرصيد الحالي للمندوب</div>
                <div
                  class="text-lg font-black font-mono mt-1"
                  :class="
                    currentBalance > 0
                      ? 'text-success'
                      : currentBalance < 0
                        ? 'text-danger'
                        : 'text-text-primary'
                  "
                >
                  {{ formatCurrency(currentBalance) }}
                </div>
                <div class="text-[10px] font-bold text-text-muted mt-0.5">
                  {{
                    currentBalance > 0
                      ? 'مستحق للمندوب (دائن)'
                      : currentBalance < 0
                        ? 'سلفة / مديونية على المندوب'
                        : 'الحساب متزن'
                  }}
                </div>
              </div>

              <div class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-primary">
                <div class="text-[11px] font-bold text-text-muted">العمولات المكتسبة (للفترة)</div>
                <div class="text-lg font-black font-mono text-primary mt-1">
                  {{ formatCurrency(summary.earned_commission || 0) }}
                </div>
                <div class="text-[10px] text-text-muted mt-0.5 font-mono">
                  بيع: {{ formatCurrency(summary.earned_sales_commission || 0) }} • تحصيل:
                  {{ formatCurrency(summary.earned_collection_commission || 0) }}
                </div>
              </div>

              <div class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-warning">
                <div class="text-[11px] font-bold text-text-muted">إجمالي السدادات والمصروف</div>
                <div class="text-lg font-black font-mono text-warning mt-1">
                  {{ formatCurrency(summary.total_paid_out || 0) }}
                </div>
                <div class="text-[10px] text-text-muted mt-0.5">
                  <template v-if="Number(summary.total_recovered || 0) > 0">
                    مسترد من سلف: {{ formatCurrency(summary.total_recovered) }}
                  </template>
                  <template v-else>
                    عدد السندات: {{ summary.settlements_count || 0 }} سند
                  </template>
                </div>
              </div>

              <div class="p-3.5 rounded-xl bg-surface-card border border-surface-border border-r-4 border-r-info">
                <div class="text-[11px] font-bold text-text-muted">صافي التحصيل الفعلي</div>
                <div class="text-lg font-black font-mono text-info mt-1">
                  {{ formatCurrency(summary.total_collected_amount || 0) }}
                </div>
                <div class="text-[10px] text-text-muted mt-0.5">
                  صافي المبيعات: {{ formatCurrency(summary.net_sales || 0) }}
                </div>
              </div>
            </div>

            <!-- شريط التبويبات -->
            <div class="flex flex-wrap gap-1.5 p-1 bg-surface-ground rounded-xl border border-surface-border">
              <button
                v-for="tab in tabs"
                :key="tab.key"
                type="button"
                @click="activeTab = tab.key"
                :class="[
                  'flex-1 min-w-[130px] py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5',
                  activeTab === tab.key
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-section',
                ]"
              >
                <span>{{ tab.label }}</span>
                <span
                  v-if="tab.count !== null"
                  :class="[
                    'px-1.5 py-0.5 rounded-full text-[10px] font-mono font-black',
                    activeTab === tab.key
                      ? 'bg-white/20 text-white'
                      : 'bg-surface-border/60 text-text-secondary',
                  ]"
                >
                  {{ tab.count }}
                </span>
              </button>
            </div>

            <!-- تبويب 1: سجل السدادات والسلف -->
            <div v-if="activeTab === 'settlements'" class="space-y-2">
              <div
                v-if="settlements.length === 0"
                class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border space-y-3"
              >
                <p>
                  لا توجد سندات صرف مستحقات أو استرداد سلف مسجلة لهذا المندوب خلال الفترة المحددة.
                </p>
                <AppButton
                  v-if="dateFilters.from_date || dateFilters.to_date"
                  size="sm"
                  variant="secondary"
                  @click="resetDateFilters"
                >
                  عرض كافة الحركات بدون فلتر تاريخ
                </AppButton>
              </div>
              <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
                <table class="min-w-full text-xs text-right">
                  <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
                    <tr>
                      <th class="px-3 py-2.5">رقم السند</th>
                      <th class="px-3 py-2.5">التاريخ</th>
                      <th class="px-3 py-2.5">النوع</th>
                      <th class="px-3 py-2.5">طريقة الصرف / الخزينة</th>
                      <th class="px-3 py-2.5">المبلغ</th>
                      <th class="px-3 py-2.5">البيان</th>
                      <th class="px-3 py-2.5">طباعة</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-border bg-surface-card">
                    <tr v-for="v in settlements" :key="v.id" class="hover:bg-surface-ground/60">
                      <td class="px-3 py-2.5 font-mono font-bold text-primary">{{ v.voucher_number }}</td>
                      <td class="px-3 py-2.5 font-mono text-text-muted">{{ v.voucher_date || '-' }}</td>
                      <td class="px-3 py-2.5">
                        <AppBadge
                          :variant="v.voucher_type === 'payment' ? 'warning' : 'success'"
                          size="xs"
                          pill
                        >
                          {{ v.voucher_type_lbl }}
                        </AppBadge>
                      </td>
                      <td class="px-3 py-2.5">
                        <div class="font-bold text-text-primary">{{ v.fund_name }}</div>
                        <div class="text-[10px] text-text-muted">{{ v.payment_method_lbl }}</div>
                      </td>
                      <td
                        class="px-3 py-2.5 font-mono font-black"
                        :class="v.voucher_type === 'payment' ? 'text-warning' : 'text-success'"
                      >
                        {{ formatCurrency(v.amount) }}
                      </td>
                      <td class="px-3 py-2.5 text-text-secondary max-w-[220px] truncate" :title="v.notes || ''">
                        {{ v.notes || '-' }}
                      </td>
                      <td class="px-3 py-2.5">
                        <button
                          type="button"
                          @click="printVoucher(v.id)"
                          class="p-1.5 text-text-secondary hover:text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                          title="طباعة السند"
                        >
                          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              stroke-width="2"
                              d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- تبويب 2: تفاصيل استحقاق العمولات -->
            <div v-else-if="activeTab === 'commissions'" class="space-y-2">
              <div
                v-if="commissionItems.length === 0"
                class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border space-y-3"
              >
                <p>
                  لا توجد فواتير مبيعات أو سندات تحصيل مسجلة لهذا المندوب خلال الفترة المحددة.
                </p>
                <AppButton
                  v-if="dateFilters.from_date || dateFilters.to_date"
                  size="sm"
                  variant="secondary"
                  @click="resetDateFilters"
                >
                  عرض كافة الحركات بدون فلتر تاريخ
                </AppButton>
              </div>
              <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
                <table class="min-w-full text-xs text-right">
                  <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
                    <tr>
                      <th class="px-3 py-2.5">رقم المستند</th>
                      <th class="px-3 py-2.5">النوع</th>
                      <th class="px-3 py-2.5">التاريخ</th>
                      <th class="px-3 py-2.5">العميل</th>
                      <th class="px-3 py-2.5">قيمة المستند</th>
                      <th class="px-3 py-2.5">المحصّل الفعلي</th>
                      <th class="px-3 py-2.5">تفصيل العمولة</th>
                      <th class="px-3 py-2.5">إجمالي العمولة</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-border bg-surface-card">
                    <tr
                      v-for="row in commissionItems"
                      :key="`${row.source_type}-${row.source_id}`"
                      class="hover:bg-surface-ground/60"
                    >
                      <td class="px-3 py-2.5 font-mono font-bold text-primary">{{ row.document_number }}</td>
                      <td class="px-3 py-2.5">
                        <div class="flex flex-col gap-1 items-start">
                          <AppBadge
                            :variant="
                              row.source_type === 'return'
                                ? 'danger'
                                : row.source_type === 'receipt_voucher'
                                  ? 'info'
                                  : 'success'
                            "
                            size="xs"
                            pill
                          >
                            {{ row.source_type_lbl }}
                          </AppBadge>
                          <span
                            v-if="row.commission_type_lbl"
                            class="text-[10px] font-bold text-text-muted"
                          >
                            {{ row.commission_type_lbl }}
                          </span>
                        </div>
                      </td>
                      <td class="px-3 py-2.5 font-mono text-text-muted">{{ row.date || '-' }}</td>
                      <td class="px-3 py-2.5 font-bold text-text-primary">{{ row.customer_name }}</td>
                      <td class="px-3 py-2.5 font-mono text-text-secondary">
                        {{ formatCurrency(row.invoice_total) }}
                      </td>
                      <td class="px-3 py-2.5 font-mono font-bold text-info">
                        {{ formatCurrency(row.collected_amount) }}
                      </td>
                      <td class="px-3 py-2.5 font-mono text-[11px] text-text-secondary">
                        <div class="flex flex-col gap-0.5">
                          <span v-if="Number(row.sales_commission_amount || 0) !== 0">
                            بيع ({{ Number(row.sales_commission_rate || 0).toFixed(2) }}%):
                            <strong class="text-info">{{
                              formatCurrency(row.sales_commission_amount)
                            }}</strong>
                          </span>
                          <span v-if="Number(row.collection_commission_amount || 0) !== 0">
                            تحصيل ({{ Number(row.collection_commission_rate || 0).toFixed(2) }}%):
                            <strong class="text-primary">{{
                              formatCurrency(row.collection_commission_amount)
                            }}</strong>
                          </span>
                          <span
                            v-if="
                              Number(row.sales_commission_amount || 0) === 0 &&
                              Number(row.collection_commission_amount || 0) === 0
                            "
                            class="text-text-muted"
                          >
                            {{ Number(row.commission_rate || 0).toFixed(2) }}%
                          </span>
                        </div>
                      </td>
                      <td
                        class="px-3 py-2.5 font-mono font-black"
                        :class="
                          row.commission_amount > 0
                            ? 'text-success'
                            : row.commission_amount < 0
                              ? 'text-danger'
                              : 'text-text-muted'
                        "
                      >
                        {{ formatCurrency(row.commission_amount) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- تبويب 3: العملاء المسندون -->
            <div v-else-if="activeTab === 'customers'" class="space-y-2">
              <div
                v-if="customers.length === 0"
                class="py-10 text-center text-xs text-text-muted bg-surface-ground rounded-xl border border-surface-border"
              >
                لا يوجد عملاء مسندون لهذا المندوب حالياً.
              </div>
              <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
                <table class="min-w-full text-xs text-right">
                  <thead class="bg-surface-ground text-text-secondary font-bold border-b border-surface-border">
                    <tr>
                      <th class="px-3 py-2.5">اسم العميل</th>
                      <th class="px-3 py-2.5">الهاتف</th>
                      <th class="px-3 py-2.5">الحد الائتماني</th>
                      <th class="px-3 py-2.5">الرصيد الحالي (المديونية)</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-surface-border bg-surface-card">
                    <tr v-for="cust in customers" :key="cust.id" class="hover:bg-surface-ground/60">
                      <td class="px-3 py-2.5 font-bold text-text-primary">{{ cust.name }}</td>
                      <td class="px-3 py-2.5 font-mono text-text-muted">{{ cust.phone || '-' }}</td>
                      <td class="px-3 py-2.5 font-mono text-text-secondary">
                        {{ formatCurrency(cust.credit_limit) }}
                      </td>
                      <td
                        class="px-3 py-2.5 font-mono font-bold"
                        :class="cust.current_balance > 0 ? 'text-warning' : 'text-success'"
                      >
                        {{ formatCurrency(cust.current_balance) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- تبويب 4: ملخص البيانات -->
            <div v-else-if="activeTab === 'overview'" class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div class="p-4 rounded-xl bg-surface-card border border-surface-border space-y-2.5">
                <div class="font-black text-text-primary border-b border-surface-border pb-2">
                  البيانات التعريفية للمندوب
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">الهاتف:</span>
                  <span class="font-mono font-bold text-text-primary">{{ repInfo?.phone || '-' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">البريد الإلكتروني:</span>
                  <span class="font-mono text-text-primary">{{ repInfo?.email || '-' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">المنطقة / خط السير:</span>
                  <span class="font-bold text-text-primary">{{ repInfo?.territory || 'غير محدد' }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">نسبة عمولة عمل الفاتورة (البيع):</span>
                  <span class="font-mono font-bold text-info">
                    {{ Number(repInfo?.sales_commission_rate || 0).toFixed(2) }}%
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">نسبة عمولة التحصيل:</span>
                  <span class="font-mono font-bold text-primary">
                    {{ Number(repInfo?.commission_rate || 0).toFixed(2) }}%
                  </span>
                </div>
                <div v-if="repInfo?.notes" class="pt-2 border-t border-surface-border">
                  <span class="text-text-muted block mb-1">ملاحظات:</span>
                  <p class="text-text-secondary leading-relaxed">{{ repInfo.notes }}</p>
                </div>
              </div>

              <div class="p-4 rounded-xl bg-surface-card border border-surface-border space-y-2.5">
                <div class="font-black text-text-primary border-b border-surface-border pb-2">
                  الميزان المالي للمندوب
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">الرصيد الافتتاحي:</span>
                  <span class="font-mono font-bold text-text-primary">
                    {{ formatCurrency(summary.opening_balance || 0) }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">إجمالي المبيعات (للفترة):</span>
                  <span class="font-mono font-bold text-text-primary">
                    {{ formatCurrency(summary.total_sales_amount || 0) }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">إجمالي المرتجعات (للفترة):</span>
                  <span class="font-mono font-bold text-danger">
                    {{ formatCurrency(summary.total_returns_amount || 0) }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-text-muted">صافي المصروف للمندوب:</span>
                  <span class="font-mono font-bold text-warning">
                    {{ formatCurrency(summary.net_paid_out || 0) }}
                  </span>
                </div>
                <div class="flex justify-between pt-2 border-t border-surface-border">
                  <span class="font-bold text-text-primary">الرصيد الحالي الفعلي:</span>
                  <span
                    class="font-mono font-black text-sm"
                    :class="currentBalance >= 0 ? 'text-success' : 'text-danger'"
                  >
                    {{ formatCurrency(currentBalance) }}
                  </span>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useSalesRepresentativeStore } from '@/stores/salesRepresentativeStore'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'

import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  representativeId: { type: [Number, String], default: null },
  initialFromDate: { type: String, default: '' },
  initialToDate: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue', 'settle-representative'])

const router = useRouter()
const authStore = useAuthStore()
const repStore = useSalesRepresentativeStore()
const { statementData, statementLoading } = storeToRefs(repStore)

const activeTab = ref('settlements')
const dateFilters = ref({
  from_date: '',
  to_date: '',
})

const repInfo = computed(() => statementData.value?.representative || null)
const summary = computed(() => statementData.value?.summary || {})
const settlements = computed(() => statementData.value?.settlements || [])
const commissionItems = computed(() => statementData.value?.commission_items || [])
const customers = computed(() => statementData.value?.customers || [])
const currentBalance = computed(() => Number(summary.value?.current_balance || 0))

const settlementButtonLabel = computed(() => {
  if (currentBalance.value < 0) return 'استرداد سلفة من المندوب'
  if (currentBalance.value > 0) return 'صرف مستحقات المندوب'
  return 'صرف سلفة / سند للمندوب'
})

const tabs = computed(() => [
  { key: 'settlements', label: 'سجل السدادات والسلف', count: settlements.value.length },
  { key: 'commissions', label: 'تفاصيل العمولات', count: commissionItems.value.length },
  { key: 'customers', label: 'العملاء المسندون', count: customers.value.length },
  { key: 'overview', label: 'ملخص البيانات', count: null },
])

const loadStatement = async () => {
  if (!props.representativeId) return
  try {
    await repStore.fetchSalesRepresentativeStatement(props.representativeId, {
      from_date: dateFilters.value.from_date || undefined,
      to_date: dateFilters.value.to_date || undefined,
    })
  } catch {
    // Error handled in store
  }
}

const resetDateFilters = () => {
  dateFilters.value.from_date = ''
  dateFilters.value.to_date = ''
  loadStatement()
}

const close = () => {
  emit('update:modelValue', false)
}

const handleOpenSettlement = () => {
  if (!repInfo.value) return
  emit('settle-representative', repInfo.value)
}

const openSubLedgerReport = () => {
  if (!repInfo.value) return
  close()
  router.push({
    name: 'SubLedgerReport',
    query: {
      sub_ledger_type: 'App\\Models\\SalesRepresentative',
      sub_ledger_id: String(repInfo.value.id),
    },
  })
}

const printVoucher = (voucherId) => {
  window.open(`/print/vouchers/${voucherId}`, '_blank')
}

watch(
  () => [props.modelValue, props.representativeId],
  ([isOpen, repId]) => {
    if (isOpen && repId) {
      dateFilters.value.from_date = props.initialFromDate || ''
      dateFilters.value.to_date = props.initialToDate || ''
      activeTab.value = 'settlements'
      loadStatement()
    }
  },
  { immediate: true },
)

defineExpose({
  refresh: loadStatement,
})
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgb(var(--color-surface-border));
  border-radius: 10px;
}
</style>
