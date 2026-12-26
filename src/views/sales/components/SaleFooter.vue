<!--src/views/sales/components/SaleFooter.vue-->
<template>
  <div class="space-y-3 text-right font-sans transition-colors duration-200" dir="rtl">
    <!-- 0. وضع الطي المدمج للفوتر: يبرز السعر النهائي وطريقة الدفع فقط لتبسيط الشاشة -->
    <div
      v-if="isFooterCollapsed"
      @click="toggleFooterCollapse"
      class="bg-surface-section rounded-xl border border-surface-border border-t-4 border-t-primary px-3 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2.5 cursor-pointer select-none group transition-all duration-200"
      title="انقر لتوسيع وعرض تفاصيل الدفع والتسويات ومبيعات اليوم"
    >
      <div class="flex flex-wrap items-center gap-2.5">
        <!-- صندوق الصافي الفعلي البارز -->
        <div
          class="inline-flex items-center gap-2.5 bg-primary/10 border border-primary/35 px-3 py-1.5 rounded-xl text-primary shadow-2xs"
        >
          <span class="font-black text-xs whitespace-nowrap">الصافي الفعلي:</span>
          <span class="text-lg sm:text-xl font-mono font-black tracking-tight whitespace-nowrap">
            {{ formatCurrency(grandTotal) }}
          </span>
        </div>

        <!-- شارة طريقة الدفع الحالية -->
        <span
          v-if="invoiceType !== 'return'"
          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-ground border border-surface-border text-text-primary text-[11px] font-bold"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
          <span>{{ collapsedPaymentLabel }}</span>
        </span>

        <!-- شارة الخصم إن وجد -->
        <span
          v-if="Number(discountModel) > 0"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-danger/10 border border-danger/25 text-danger text-[11px] font-mono font-bold"
        >
          <span>خصم:</span>
          <span>{{ formatCurrency(discountModel) }}</span>
        </span>

        <!-- شارة الضريبة إن وجدت -->
        <span
          v-if="Number(taxModel) > 0"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-info/10 border border-info/25 text-info text-[11px] font-mono font-bold"
        >
          <span>ضريبة:</span>
          <span>{{ formatCurrency(taxModel) }}</span>
        </span>

        <!-- شارة المتبقي الآجل إن وجد -->
        <span
          v-if="invoiceType !== 'return' && remainingAmount > 0"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-warning/15 border border-warning/35 text-warning text-[11px] font-mono font-bold"
        >
          <span>متبقي:</span>
          <span>{{ formatCurrency(remainingAmount) }}</span>
        </span>

        <!-- توضيح ما سيُخصم من راتب الموظف إذا كان العميل موظفاً -->
        <span
          v-if="employeeNotice"
          class="inline-flex items-center px-2 py-1 rounded-lg border text-[11px] font-bold"
          :class="employeeNotice.classes"
        >
          {{ employeeNotice.text }}
        </span>
      </div>

      <!-- زر توسيع الفوتر -->
      <button
        type="button"
        @click.stop="toggleFooterCollapse"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-card group-hover:bg-primary group-hover:text-white border border-surface-border group-hover:border-primary text-text-secondary text-[11px] font-bold transition-colors shadow-2xs cursor-pointer shrink-0"
      >
        <span>عرض التفاصيل</span>
        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2.2"
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>
    </div>

    <!-- 0ب. وضع التوسيع الكامل: يعرض كل تفاصيل الفوتر مع شريط علوي لطيّه -->
    <template v-else>
      <div
        class="flex items-center justify-between px-3 py-1.5 bg-surface-section/80 rounded-xl border border-surface-border"
      >
        <span class="text-[11px] font-black text-text-secondary flex items-center gap-1.5">
          <span class="w-1.5 h-1.5 rounded-full bg-primary"></span>
          <span>تفاصيل السداد والتسويات وملخص اليوم</span>
        </span>

        <button
          type="button"
          @click="toggleFooterCollapse"
          class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-card/80 hover:bg-primary hover:text-white border border-surface-border hover:border-primary text-text-secondary text-[10px] font-bold transition-colors cursor-pointer"
          title="طي الفوتر وإظهار السعر النهائي فقط لتبسيط الشاشة (يُحفظ في المتصفح)"
        >
          <span>طي الفوتر</span>
          <svg class="w-3.5 h-3.5 rotate-180" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2.2"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <!-- 1. العمود الأيمن: بطاقة واحدة مدمجة للتسويات والملاحظات (بدون فراغات أو طيّ وهمي) -->
        <div
          :class="adjustmentsColClass"
          class="p-3 bg-surface-section rounded-xl border border-surface-border shadow-xs flex flex-col justify-between space-y-2.5 transition-all duration-200"
        >
          <div class="space-y-2">
            <div class="flex items-center justify-between border-b border-surface-border/80 pb-1.5">
              <h3 class="text-xs font-black text-text-primary flex items-center gap-1.5">
                <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
                <span>التسويات والملاحظات</span>
              </h3>
            </div>

            <!-- حقلا الخصم والضريبة -->
            <div class="grid gap-2" :class="canApplyDiscount ? 'grid-cols-2' : 'grid-cols-1'">
              <div v-if="canApplyDiscount" class="flex flex-col space-y-0.5">
                <label class="text-[10px] font-bold text-text-secondary truncate">الخصم</label>
                <div
                  class="relative w-full h-8 bg-surface-ground border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/50 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                >
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="discountModel"
                    class="block w-full h-full px-2 bg-transparent text-danger font-mono text-left font-bold text-xs focus:outline-none"
                  />
                </div>
                <p
                  v-if="getFieldError('discount_amount')"
                  class="text-danger text-[10px] font-bold mt-0.5"
                >
                  {{ getFieldError('discount_amount') }}
                </p>
              </div>

              <div class="flex flex-col space-y-0.5">
                <label class="text-[10px] font-bold text-text-secondary truncate">الضريبة</label>
                <div
                  class="relative w-full h-8 bg-surface-ground border border-surface-border rounded-lg flex items-center transition-all hover:border-primary/50 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                >
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="taxModel"
                    class="block w-full h-full px-2 bg-transparent text-info font-mono text-left font-bold text-xs focus:outline-none"
                  />
                </div>
                <p
                  v-if="getFieldError('tax_amount')"
                  class="text-danger text-[10px] font-bold mt-0.5"
                >
                  {{ getFieldError('tax_amount') }}
                </p>
              </div>
            </div>

            <p
              v-if="!canApplyDiscount && getFieldError('discount_amount')"
              class="text-danger text-[10px] font-bold"
            >
              {{ getFieldError('discount_amount') }}
            </p>
          </div>

          <!-- حقل الملاحظات المدمج -->
          <div class="flex flex-col space-y-1 flex-1">
            <label class="text-[10px] font-bold text-text-secondary">ملاحظات الفاتورة</label>
            <textarea
              v-model="notesModel"
              rows="2"
              placeholder="أضف ملاحظة أو شرطاً للفاتورة..."
              class="block w-full flex-1 min-h-[54px] p-2 border border-surface-border rounded-lg bg-surface-ground text-text-primary placeholder:text-text-muted text-xs font-semibold focus:border-primary focus:bg-surface-section focus:ring-2 focus:ring-primary/20 outline-none transition-all resize-none"
            ></textarea>
            <p v-if="getFieldError('notes')" class="text-danger text-[10px] font-bold">
              {{ getFieldError('notes') }}
            </p>
          </div>
        </div>

        <!-- 2. العمود الأوسط: توزيع السداد -->
        <div
          v-if="invoiceType !== 'return'"
          :class="paymentColClass"
          class="p-3 bg-surface-section rounded-xl border border-surface-border shadow-xs flex flex-col justify-between space-y-2.5"
        >
          <div class="space-y-2.5">
            <div class="flex items-center justify-between border-b border-surface-border/80 pb-1.5">
              <h3 class="text-xs font-black text-text-primary flex items-center gap-1.5">
                <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
                <span>توزيع السداد</span>
              </h3>
              <span class="text-[10px] font-bold text-text-muted">طريقة التحصيل</span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <!-- كامل بنك -->
              <button
                type="button"
                :aria-pressed="paymentModeModel === 'bank'"
                :class="modeButtonClass('bank')"
                @click="selectPaymentMode('bank')"
              >
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                  />
                </svg>
                <span>كامل بنك</span>
              </button>

              <!-- كامل نقداً -->
              <button
                type="button"
                :aria-pressed="paymentModeModel === 'cash'"
                :class="modeButtonClass('cash')"
                @click="selectPaymentMode('cash')"
              >
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <span>كامل نقداً</span>
              </button>

              <!-- كامل آجل -->
              <button
                type="button"
                :aria-pressed="paymentModeModel === 'credit'"
                :class="modeButtonClass('credit')"
                @click="selectPaymentMode('credit')"
              >
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>كامل آجل</span>
              </button>

              <!-- تقسيم -->
              <button
                type="button"
                :aria-pressed="paymentModeModel === 'split'"
                :class="modeButtonClass('split')"
                @click="selectPaymentMode('split')"
              >
                <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"
                  />
                </svg>
                <span>تقسيم</span>
              </button>
            </div>

            <!-- حقول التقسيم عند الاختيار -->
            <div v-if="paymentModeModel === 'split'" class="grid grid-cols-2 gap-2 pt-0.5">
              <div class="flex flex-col space-y-0.5">
                <label for="sale-cash-amount" class="text-[10px] font-bold text-text-secondary">
                  النقدي
                </label>
                <div
                  class="relative w-full h-8 bg-surface-ground border border-surface-border rounded-lg flex items-center transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                >
                  <AppCurrencyInput
                    id="sale-cash-amount"
                    v-model="cashAmountModel"
                    :precision="2"
                    variant="sales"
                    input-class="h-8 !px-2 !text-left !font-mono !font-bold !text-xs"
                    @focus="selectPaymentAmount"
                    @click="selectPaymentAmount"
                  />
                </div>
                <p v-if="getFieldError('cash_amount')" class="text-danger text-[10px] font-bold">
                  {{ getFieldError('cash_amount') }}
                </p>
              </div>

              <div class="flex flex-col space-y-0.5">
                <label for="sale-bank-amount" class="text-[10px] font-bold text-text-secondary">
                  البنكي
                </label>
                <div
                  class="relative w-full h-8 bg-surface-ground border border-surface-border rounded-lg flex items-center transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20"
                >
                  <AppCurrencyInput
                    id="sale-bank-amount"
                    v-model="bankAmountModel"
                    :precision="2"
                    variant="sales"
                    input-class="h-8 !px-2 !text-left !font-mono !font-bold !text-xs"
                    @focus="selectPaymentAmount"
                    @click="selectPaymentAmount"
                  />
                </div>
                <p v-if="getFieldError('bank_amount')" class="text-danger text-[10px] font-bold">
                  {{ getFieldError('bank_amount') }}
                </p>
              </div>
            </div>
          </div>

          <p v-if="amountsExceedTotal" class="text-danger text-[10px] font-bold leading-relaxed">
            مجموع النقد والبنك أكبر من إجمالي الفاتورة.
          </p>
          <!-- العميل موظف: ما سيُخصم من راتبه حسب طريقة الدفع المختارة (للعرض فقط) -->
          <p
            v-else-if="employeeNotice"
            class="px-2.5 py-2 rounded-lg border text-xs font-bold leading-relaxed"
            :class="employeeNotice.classes"
          >
            {{ employeeNotice.text }}
          </p>
          <p v-else class="text-[10px] text-text-muted leading-relaxed">
            المتبقي يُسجَّل تلقائياً على حساب العميل.
          </p>
        </div>

        <!-- 3. بطاقة جدولة الأقساط (مدمجة في الصف العلوي بجوار الإجماليات مباشرة) -->
        <SaleInstallmentsPanel
          v-if="showInstallmentsCard"
          v-model="installmentsModel"
          class="lg:col-span-4"
          :remaining-amount="remainingAmount"
          :invoice-date="invoiceDate"
          :default-interval-days="installmentDefaultIntervalDays"
          :validation-errors="validationErrors"
        />

        <!-- 4. العمود الأيسر: الإجماليات النهائية -->
        <div
          :class="totalsColClass"
          class="p-3 bg-surface-section rounded-xl border border-surface-border border-t-4 border-t-primary shadow-xs flex flex-col justify-between space-y-2.5 transition-colors duration-200 min-w-0"
        >
          <div class="space-y-1.5 text-xs font-semibold text-text-secondary">
            <div class="flex items-center justify-between border-b border-surface-border/80 pb-1.5">
              <h3 class="text-xs font-black text-text-primary flex items-center gap-1.5">
                <span class="w-1.5 h-3.5 rounded-full bg-primary inline-block"></span>
                <span>الإجماليات النهائية</span>
              </h3>
            </div>

            <div class="flex justify-between items-center gap-2 border-b border-surface-border/50 pb-1">
              <span class="text-[11px] shrink-0">المجموع الفرعي:</span>
              <span class="font-mono font-bold text-text-primary truncate">{{
                formatCurrency(subtotal)
              }}</span>
            </div>

            <div
              v-if="canApplyDiscount || Number(discountModel) > 0"
              class="flex justify-between items-center gap-2 border-b border-surface-border/50 pb-1"
              :class="Number(discountModel) > 0 ? 'text-danger' : 'text-text-muted'"
            >
              <span class="text-[11px] shrink-0">الخصم (-):</span>
              <span class="font-mono font-bold truncate">{{ formatCurrency(discountModel || 0) }}</span>
            </div>

            <div
              v-if="Number(taxModel) > 0"
              class="flex justify-between items-center gap-2 border-b border-surface-border/50 pb-1 text-info"
            >
              <span class="text-[11px] shrink-0">الضريبة (+):</span>
              <span class="font-mono font-bold truncate">{{ formatCurrency(taxModel || 0) }}</span>
            </div>
          </div>

          <div class="space-y-2">
            <!-- صندوق الإجمالي النهائي الفعلي -->
            <div
              class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 bg-primary/10 border border-primary/35 px-2.5 py-2 rounded-xl text-primary shadow-2xs overflow-hidden"
            >
              <span class="font-black text-[11px] shrink-0">الصافي الفعلي:</span>
              <span
                class="text-base xl:text-lg font-mono font-black tracking-tight tabular-nums break-words text-left"
              >
                {{ formatCurrency(grandTotal) }}
              </span>
            </div>

            <!-- شريط المدفوع والمتبقي -->
            <div v-if="invoiceType !== 'return'" class="grid grid-cols-2 gap-1.5">
              <div
                class="flex flex-col justify-between gap-0.5 px-2.5 py-1.5 rounded-lg bg-surface-ground/70 border border-surface-border/70 min-w-0"
              >
                <span class="text-[10px] text-text-secondary font-bold">المدفوع</span>
                <span
                  class="text-xs font-mono font-black truncate"
                  :class="paidAmount > 0 ? 'text-success' : 'text-text-primary'"
                  :title="formatCurrency(paidAmount)"
                >
                  {{ formatCurrency(paidAmount) }}
                </span>
              </div>

              <div
                class="flex flex-col justify-between gap-0.5 px-2.5 py-1.5 rounded-lg border min-w-0 transition-colors"
                :class="
                  remainingAmount > 0
                    ? 'bg-warning/10 border-warning/35 text-warning'
                    : 'bg-surface-ground/70 border-surface-border/70 text-text-muted'
                "
              >
                <span class="text-[10px] font-bold">المتبقي</span>
                <span
                  class="text-xs font-mono font-black truncate"
                  :title="formatCurrency(remainingAmount)"
                >
                  {{ formatCurrency(remainingAmount) }}
                </span>
              </div>
            </div>

            <p
              v-if="getFieldError('grand_total')"
              class="text-danger text-[10px] text-center font-bold"
            >
              {{ getFieldError('grand_total') }}
            </p>
          </div>
        </div>
      </div>

      <!-- 5. شريط ملخص مبيعات المستخدم الحالي لهذا اليوم -->
      <div
        class="p-3 bg-surface-section rounded-xl border border-surface-border shadow-xs transition-colors duration-200"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-surface-border/70"
        >
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 text-xs font-black text-text-primary">
              <span class="w-2 h-2 rounded-full bg-success ring-4 ring-success/20"></span>
              <span>مبيعاتي اليوم</span>
            </span>

            <span
              v-if="currentUserName"
              class="px-2 py-0.5 rounded-md bg-surface-ground border border-surface-border text-[10px] font-bold text-text-secondary"
            >
              {{ currentUserName }}
            </span>

            <span
              class="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 text-[10px] font-mono font-bold text-primary"
            >
              {{ summaryData.sales_count }} فاتورة
            </span>

            <span
              v-if="summaryData.date"
              class="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-surface-ground/70 border border-surface-border/70 text-[10px] font-mono text-text-muted"
            >
              {{ summaryData.date }}
            </span>
          </div>

          <button
            type="button"
            @click="emit('refresh-daily-summary')"
            :disabled="dailySummaryLoading"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-ground hover:bg-primary hover:text-white border border-surface-border hover:border-primary text-text-secondary text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
            title="تحديث ملخص مبيعات اليوم"
          >
            <svg
              class="w-3.5 h-3.5"
              :class="{ 'animate-spin': dailySummaryLoading }"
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
            <span>تحديث</span>
          </button>
        </div>

        <div
          class="grid gap-2.5"
          :class="
            hasDailyReturns
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
              : 'grid-cols-2 sm:grid-cols-4'
          "
        >
          <!-- بنكك / الدفع البنكي -->
          <div
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-info/8 border border-info/25"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="w-7 h-7 rounded-lg bg-info/15 text-info flex items-center justify-center shrink-0"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[10px] font-bold text-text-secondary truncate">بنكك (بنكي)</div>
                <div class="text-sm font-mono font-black text-info truncate">
                  {{ formatCurrency(summaryData.bank_total) }}
                </div>
              </div>
            </div>
          </div>

          <!-- كاش / النقدي -->
          <div
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-success/8 border border-success/25"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="w-7 h-7 rounded-lg bg-success/15 text-success flex items-center justify-center shrink-0"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[10px] font-bold text-text-secondary truncate">كاش (نقدي)</div>
                <div class="text-sm font-mono font-black text-success truncate">
                  {{ formatCurrency(summaryData.cash_total) }}
                </div>
              </div>
            </div>
          </div>

          <!-- آجل / على العملاء -->
          <div
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-warning/10 border border-warning/30"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="w-7 h-7 rounded-lg bg-warning/15 text-warning flex items-center justify-center shrink-0"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[10px] font-bold text-text-secondary truncate">آجل (عملاء)</div>
                <div class="text-sm font-mono font-black text-warning truncate">
                  {{ formatCurrency(summaryData.credit_total) }}
                </div>
              </div>
            </div>
          </div>

          <!-- المرتجعات -->
          <div
            v-if="hasDailyReturns"
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-danger/8 border border-danger/25"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="w-7 h-7 rounded-lg bg-danger/15 text-danger flex items-center justify-center shrink-0"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[10px] font-bold text-text-secondary truncate">
                  مرتجعات ({{ summaryData.returns_count }})
                </div>
                <div class="text-sm font-mono font-black text-danger truncate">
                  {{ formatCurrency(summaryData.returns_total) }}
                </div>
              </div>
            </div>
          </div>

          <!-- صافي مبيعات اليوم الإجمالي -->
          <div
            class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/35"
            :class="hasDailyReturns ? 'col-span-2 sm:col-span-1' : ''"
          >
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center shrink-0 shadow-2xs"
              >
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              </span>
              <div class="min-w-0">
                <div class="text-[10px] font-black text-primary truncate">صافي اليوم</div>
                <div class="text-sm font-mono font-black text-primary truncate">
                  {{ formatCurrency(summaryData.net_total) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { formatCurrency } from '@/utils/formatters'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import SaleInstallmentsPanel from './SaleInstallmentsPanel.vue'

const notesModel = defineModel('notes', { type: String, default: '' })
const discountModel = defineModel('discountAmount', { type: Number, default: 0 })
const taxModel = defineModel('taxAmount', { type: Number, default: 0 })
const cashAmountModel = defineModel('cashAmount', { type: Number, default: 0 })
const bankAmountModel = defineModel('bankAmount', { type: Number, default: 0 })
const paymentTypeModel = defineModel('paymentType', { type: String, default: 'card' })
const paymentModeModel = defineModel('paymentMode', { type: String, default: 'bank' })
const installmentsModel = defineModel('installments', { type: Array, default: () => [] })

const props = defineProps({
  subtotal: { type: Number, required: true },
  grandTotal: { type: Number, required: true },
  isPos: { type: Boolean, default: false },
  invoiceType: { type: String, default: 'sale' },
  invoiceDate: { type: String, default: '' },
  isInstallmentsEnabled: { type: Boolean, default: false },
  installmentDefaultIntervalDays: { type: Number, default: 7 },
  validationErrors: { type: Object, default: () => null },
  canApplyDiscount: { type: Boolean, default: false },
  employeeName: { type: String, default: '' },
  dailySummary: { type: Object, default: () => ({}) },
  dailySummaryLoading: { type: Boolean, default: false },
})

const emit = defineEmits(['refresh-daily-summary'])

const authStore = useAuthStore()

// إدارة طي الفوتر وحفظ الحالة في المتصفح حسب الوضع (POS / قياسية) دون المساس بالافتراضي للعملاء الحاليين
const footerStorageKey = computed(() =>
  props.isPos ? 'panda_pos_footer_collapsed' : 'panda_standard_footer_collapsed',
)

const isFooterCollapsed = ref(false)

const loadFooterCollapsedPreference = () => {
  try {
    const saved = localStorage.getItem(footerStorageKey.value)
    if (saved !== null) {
      isFooterCollapsed.value = saved === 'true'
    }
  } catch (error) {
    console.warn('تعذر قراءة حالة طي الفوتر من المتصفح:', error)
  }
}

const toggleFooterCollapse = () => {
  isFooterCollapsed.value = !isFooterCollapsed.value
  try {
    localStorage.setItem(footerStorageKey.value, String(isFooterCollapsed.value))
  } catch (error) {
    console.warn('تعذر حفظ حالة طي الفوتر في المتصفح:', error)
  }
}

watch(footerStorageKey, () => {
  loadFooterCollapsedPreference()
})

// الفتح التلقائي للفوتر إذا ظهرت أخطاء تحقق في أي حقل من حقوله
watch(
  () => props.validationErrors,
  (errors) => {
    if (!errors) return
    const footerErrorKeys = [
      'discount_amount',
      'tax_amount',
      'notes',
      'cash_amount',
      'bank_amount',
      'grand_total',
    ]
    const hasFooterError = Object.keys(errors).some(
      (key) =>
        (footerErrorKeys.includes(key) || key.startsWith('installments')) &&
        Array.isArray(errors[key]) &&
        errors[key].length > 0,
    )
    if (hasFooterError) {
      isFooterCollapsed.value = false
    }
  },
  { deep: true },
)

onMounted(() => {
  loadFooterCollapsedPreference()
})

const collapsedPaymentLabel = computed(() => {
  switch (paymentModeModel.value) {
    case 'bank':
      return 'دفع بنكي'
    case 'cash':
      return 'دفع نقدي'
    case 'credit':
      return 'دفع آجل'
    case 'split':
      return 'دفع مقسّم'
    default:
      return 'بنكي'
  }
})

const currentUserName = computed(() => {
  return authStore.user?.full_name || authStore.user?.username || ''
})

const summaryData = computed(() => ({
  date: props.dailySummary?.date || null,
  sales_count: Number(props.dailySummary?.sales_count || 0),
  returns_count: Number(props.dailySummary?.returns_count || 0),
  cash_total: Number(props.dailySummary?.cash_total || 0),
  bank_total: Number(props.dailySummary?.bank_total || 0),
  credit_total: Number(props.dailySummary?.credit_total || 0),
  sales_total: Number(props.dailySummary?.sales_total || 0),
  returns_total: Number(props.dailySummary?.returns_total || 0),
  net_total: Number(props.dailySummary?.net_total || 0),
}))

const hasDailyReturns = computed(() => {
  return summaryData.value.returns_count > 0 || summaryData.value.returns_total > 0
})

const toAmount = (value) => {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

const selectPaymentAmount = (event) => {
  const input = event?.target
  if (input && typeof input.select === 'function') {
    input.select()
  }
}

const paidAmount = computed(() => {
  return Math.round((toAmount(cashAmountModel.value) + toAmount(bankAmountModel.value)) * 100) / 100
})

const remainingAmount = computed(() => {
  return Math.round(Math.max(0, toAmount(props.grandTotal) - paidAmount.value) * 100) / 100
})

const amountsExceedTotal = computed(() => {
  return Math.round((paidAmount.value - toAmount(props.grandTotal)) * 100) > 0
})

// سطر توضيحي عند البيع لموظف: لا يغيّر طريقة الدفع، بل يبيّن أثرها على راتبه قبل الحفظ
const employeeNotice = computed(() => {
  if (!props.employeeName || props.invoiceType !== 'sale' || amountsExceedTotal.value) return null
  if (toAmount(props.grandTotal) <= 0) return null

  if (remainingAmount.value > 0) {
    return {
      text: `${formatCurrency(remainingAmount.value)} ستُخصم من راتب ${props.employeeName}`,
      classes: 'bg-warning/10 border-warning/35 text-warning',
    }
  }
  return {
    text: `مدفوعة بالكامل، لن يُخصم شيء من راتب ${props.employeeName}`,
    classes: 'bg-info/10 border-info/30 text-info',
  }
})

const showInstallmentsCard = computed(() => {
  return props.isInstallmentsEnabled && props.invoiceType === 'sale' && remainingAmount.value > 0
})

const adjustmentsColClass = computed(() => {
  if (props.invoiceType === 'return') return 'lg:col-span-8'
  return showInstallmentsCard.value ? 'lg:col-span-2' : 'lg:col-span-4'
})

const paymentColClass = computed(() => {
  return showInstallmentsCard.value ? 'lg:col-span-3' : 'lg:col-span-4'
})

const totalsColClass = computed(() => {
  if (props.invoiceType === 'return') return 'lg:col-span-4'
  return showInstallmentsCard.value ? 'lg:col-span-3' : 'lg:col-span-4'
})

const modeButtonClass = (mode) => [
  'min-h-9 px-2 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center justify-center gap-1.5 transition-all focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer',
  paymentModeModel.value === mode
    ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 shadow-2xs'
    : 'border-surface-border bg-surface-ground/70 text-text-secondary hover:bg-surface-card hover:border-primary/50 hover:text-primary',
]

const selectPaymentMode = (mode) => {
  const previousMode = paymentModeModel.value
  const total = Math.round(toAmount(props.grandTotal) * 100) / 100
  paymentModeModel.value = mode

  if (mode === 'bank') {
    cashAmountModel.value = 0
    bankAmountModel.value = total
    paymentTypeModel.value = 'card'
    return
  }

  if (mode === 'cash') {
    cashAmountModel.value = total
    bankAmountModel.value = 0
    paymentTypeModel.value = 'cash'
    return
  }

  if (mode === 'credit') {
    cashAmountModel.value = 0
    bankAmountModel.value = 0
    paymentTypeModel.value = 'credit'
    return
  }

  if (mode === 'split' && previousMode !== 'split') {
    cashAmountModel.value = 0
    bankAmountModel.value = 0
    paymentTypeModel.value = 'credit'
  }
}

watch(
  () => props.grandTotal,
  (newTotal) => {
    const total = Math.round(toAmount(newTotal) * 100) / 100

    if (paymentModeModel.value === 'bank') {
      cashAmountModel.value = 0
      bankAmountModel.value = total
    } else if (paymentModeModel.value === 'cash') {
      cashAmountModel.value = total
      bankAmountModel.value = 0
    } else if (paymentModeModel.value === 'credit') {
      cashAmountModel.value = 0
      bankAmountModel.value = 0
    }
  },
)

const getFieldError = (path) => {
  if (!props.validationErrors) return null
  return props.validationErrors[path]?.[0] || null
}
</script>
