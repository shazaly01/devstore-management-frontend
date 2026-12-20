<!--src/views/items/components/QuickCountReviewModal.vue-->
<template>
  <div
    v-if="modelValue"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    dir="rtl"
    @click.self="$emit('update:modelValue', false)"
  >
    <div
      class="w-full max-w-4xl max-h-[90vh] flex flex-col bg-surface-section border border-surface-border rounded-2xl shadow-2xl overflow-hidden"
    >
      <!-- الترويسة -->
      <div
        class="px-5 py-4 border-b border-surface-border flex items-center justify-between gap-3"
        :class="mode === 'opening_stock' ? 'bg-success/10' : 'bg-warning/10'"
      >
        <div>
          <h3 class="text-base font-black text-text-primary">
            {{
              mode === 'opening_stock'
                ? 'مراجعة واعتماد بضاعة أول المدة'
                : 'مراجعة واعتماد التسوية الجردية'
            }}
          </h3>
          <p class="text-[11px] text-text-secondary mt-0.5">
            رقم المسودة: <span class="font-mono font-bold">{{ draft?.opening_number || draft?.adjustment_number || '-' }}</span>
            <span class="mx-2">•</span>
            سيتم توليد مستند واحد وقيد محاسبي واحد متوازن عند الاعتماد.
          </p>
        </div>
        <button
          type="button"
          @click="$emit('update:modelValue', false)"
          class="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-ground cursor-pointer"
        >
          ×
        </button>
      </div>

      <!-- مؤشرات سريعة -->
      <div class="px-5 py-3 bg-surface-ground border-b border-surface-border grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
          <div class="text-[10px] text-text-muted font-bold">عدد السطور المجرودة</div>
          <div class="text-base font-mono font-black text-text-primary">{{ lines.length }}</div>
        </div>

        <template v-if="mode === 'opening_stock'">
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">إجمالي القيمة التأسيسية</div>
            <div class="text-base font-mono font-black text-success">
              {{ formatCurrency(openingTotalValue) }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">سطور بتكلفة صفر</div>
            <div
              class="text-base font-mono font-black"
              :class="zeroCostCount > 0 ? 'text-warning' : 'text-text-primary'"
            >
              {{ zeroCostCount }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">المخزن</div>
            <div class="text-xs font-bold text-text-primary truncate">{{ draft?.store_name || '-' }}</div>
          </div>
        </template>

        <template v-else>
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">إجمالي العجز</div>
            <div class="text-base font-mono font-black text-danger">
              {{ formatCurrency(reviewSummary?.total_shortage_value ?? 0) }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">إجمالي الفائض</div>
            <div class="text-base font-mono font-black text-success">
              {{ formatCurrency(reviewSummary?.total_surplus_value ?? 0) }}
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-surface-section border border-surface-border">
            <div class="text-[10px] text-text-muted font-bold">تحركت أثناء الجرد / لم تُجرد</div>
            <div class="text-sm font-mono font-black">
              <span :class="movedItems.length > 0 ? 'text-warning' : 'text-text-muted'">
                {{ movedItems.length }}
              </span>
              <span class="text-text-muted mx-1">/</span>
              <span :class="uncountedItems.length > 0 ? 'text-info' : 'text-text-muted'">
                {{ uncountedItems.length }}
              </span>
            </div>
          </div>
        </template>
      </div>

      <!-- تبويبات المراجعة (للتسوية الجردية) -->
      <div
        v-if="mode === 'stock_adjustment'"
        class="px-5 pt-3 flex items-center gap-2 border-b border-surface-border bg-surface-section"
      >
        <button
          type="button"
          @click="activeTab = 'counted'"
          :class="[
            'px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'counted'
              ? 'border-primary text-primary'
              : 'border-transparent text-text-muted hover:text-text-primary',
          ]"
        >
          الأصناف المجرودة ({{ lines.length }})
        </button>
        <button
          type="button"
          @click="activeTab = 'moved'"
          :class="[
            'px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'moved'
              ? 'border-warning text-warning'
              : 'border-transparent text-text-muted hover:text-text-primary',
          ]"
        >
          تحركت أثناء الجرد ({{ movedItems.length }})
        </button>
        <button
          type="button"
          @click="activeTab = 'uncounted'"
          :class="[
            'px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer',
            activeTab === 'uncounted'
              ? 'border-info text-info'
              : 'border-transparent text-text-muted hover:text-text-primary',
          ]"
        >
          لها رصيد ولم تُجرد ({{ uncountedItems.length }})
        </button>
      </div>

      <!-- جسم النافذة -->
      <div class="p-5 overflow-y-auto flex-1 space-y-4">
        <div v-if="loadingReview" class="py-12 text-center text-sm text-text-muted font-bold">
          جاري تحليل الفروقات وحركات المخزون...
        </div>

        <!-- تبويب 1: الأصناف المجرودة -->
        <template v-else-if="mode === 'opening_stock' || activeTab === 'counted'">
          <div v-if="lines.length === 0" class="py-12 text-center text-sm text-text-muted">
            لم يتم إدخال أي أصناف في هذه المسودة بعد.
          </div>
          <div v-else class="overflow-x-auto rounded-xl border border-surface-border">
            <table class="w-full text-xs text-right">
              <thead class="bg-surface-ground text-text-secondary border-b border-surface-border">
                <tr>
                  <th class="p-2.5 font-bold">الصنف</th>
                  <th class="p-2.5 font-bold">الوحدة</th>
                  <th v-if="hasAnyBatch" class="p-2.5 font-bold">التشغيلة / الصلاحية</th>
                  <template v-if="mode === 'opening_stock'">
                    <th class="p-2.5 font-bold">الكمية</th>
                    <th class="p-2.5 font-bold">التكلفة</th>
                    <th class="p-2.5 font-bold">الإجمالي</th>
                  </template>
                  <template v-else>
                    <th class="p-2.5 font-bold">الدفتري الآن</th>
                    <th class="p-2.5 font-bold">الفعلي</th>
                    <th class="p-2.5 font-bold">الفرق</th>
                  </template>
                  <th class="p-2.5 font-bold text-left">حذف</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-surface-border">
                <tr v-for="line in lines" :key="line.id" class="hover:bg-surface-ground/50">
                  <td class="p-2.5 font-bold text-text-primary">{{ line.item_name }}</td>
                  <td class="p-2.5 text-text-secondary">{{ line.unit_name }}</td>
                  <td v-if="hasAnyBatch" class="p-2.5 font-mono text-[11px] text-text-muted">
                    {{ line.batch_number ? `${line.batch_number} (${line.expiry_date || '-'})` : '—' }}
                  </td>
                  <template v-if="mode === 'opening_stock'">
                    <td class="p-2.5 font-mono font-bold">{{ line.quantity }}</td>
                    <td
                      class="p-2.5 font-mono"
                      :class="Number(line.unit_cost) <= 0 ? 'text-warning font-bold' : ''"
                    >
                      {{ formatCurrency(line.unit_cost) }}
                    </td>
                    <td class="p-2.5 font-mono font-bold text-success">
                      {{ formatCurrency(line.subtotal) }}
                    </td>
                  </template>
                  <template v-else>
                    <td class="p-2.5 font-mono">{{ line.live_book_quantity ?? line.book_quantity }}</td>
                    <td class="p-2.5 font-mono font-bold">{{ line.physical_quantity }}</td>
                    <td class="p-2.5 font-mono font-bold">
                      <span
                        :class="
                          lineDiff(line) > 0
                            ? 'text-info'
                            : lineDiff(line) < 0
                              ? 'text-danger'
                              : 'text-success'
                        "
                      >
                        {{ lineDiff(line) > 0 ? `+${lineDiff(line)}` : lineDiff(line) }}
                      </span>
                    </td>
                  </template>
                  <td class="p-2.5 text-left">
                    <button
                      type="button"
                      @click="$emit('remove-line', line.id)"
                      class="px-2 py-1 text-[11px] font-bold text-danger hover:bg-danger/10 rounded cursor-pointer"
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>

        <!-- تبويب 2: الأصناف التي تحركت أثناء الجرد -->
        <template v-else-if="activeTab === 'moved'">
          <div v-if="movedItems.length === 0" class="py-10 text-center text-sm text-success font-bold">
            لا توجد أصناف حدثت عليها حركات بيع أو شراء بعد لحظة عدّها.
          </div>
          <div v-else class="space-y-3">
            <div class="p-3 rounded-xl bg-warning/10 border border-warning/40 space-y-2 text-xs">
              <div class="font-bold text-warning">
                حدثت حركات بيع/شراء على هذه الأصناف بعد لحظة عدّها. اختر طريقة المعالجة عند الاعتماد:
              </div>
              <label class="flex items-center gap-2 cursor-pointer font-bold text-text-primary">
                <input type="radio" value="adjust_by_delta" v-model="movementResolution" />
                تعديل الكمية الفعلية تلقائياً بمقدار الحركة (موصى به أثناء فتح المحل)
              </label>
              <label class="flex items-center gap-2 cursor-pointer font-bold text-text-primary">
                <input type="radio" value="keep_physical" v-model="movementResolution" />
                اعتماد الكمية الفعلية المدخلة كما هي
              </label>
            </div>

            <div class="overflow-x-auto rounded-xl border border-surface-border">
              <table class="w-full text-xs text-right">
                <thead class="bg-surface-ground text-text-secondary border-b border-surface-border">
                  <tr>
                    <th class="p-2.5 font-bold">الصنف</th>
                    <th class="p-2.5 font-bold">دفتري وقت العدّ</th>
                    <th class="p-2.5 font-bold">دفتري الآن</th>
                    <th class="p-2.5 font-bold">الحركة أثناء الجرد</th>
                    <th class="p-2.5 font-bold">الفعلي المدخل</th>
                    <th class="p-2.5 font-bold">الفعلي المعدّل</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-surface-border">
                  <tr v-for="m in movedItems" :key="m.line_id">
                    <td class="p-2.5 font-bold">{{ m.item_name }}</td>
                    <td class="p-2.5 font-mono">{{ m.snapshot_book_quantity }}</td>
                    <td class="p-2.5 font-mono">{{ m.live_book_quantity }}</td>
                    <td
                      class="p-2.5 font-mono font-bold"
                      :class="m.delta_since_count < 0 ? 'text-danger' : 'text-info'"
                    >
                      {{ m.delta_since_count > 0 ? `+${m.delta_since_count}` : m.delta_since_count }}
                    </td>
                    <td class="p-2.5 font-mono">{{ m.physical_quantity }}</td>
                    <td class="p-2.5 font-mono font-bold text-primary">
                      {{ m.adjusted_physical_quantity }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- تبويب 3: الأصناف ذات الرصيد التي لم تُجرد -->
        <template v-else-if="activeTab === 'uncounted'">
          <div
            v-if="uncountedItems.length === 0"
            class="py-10 text-center text-sm text-success font-bold"
          >
            ممتاز! جميع الأصناف ذات الرصيد الموجب في هذا المخزن تم جردها.
          </div>
          <div v-else class="space-y-3">
            <label
              class="flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs"
              :class="
                zeroUncounted
                  ? 'bg-danger/10 border-danger/40 text-danger'
                  : 'bg-surface-ground border-surface-border text-text-primary'
              "
            >
              <input type="checkbox" v-model="zeroUncounted" class="mt-0.5" />
              <div>
                <div class="font-black">جرد شامل: تصفير الأصناف غير المجرودة عند الاعتماد</div>
                <div class="text-[11px] opacity-90 mt-0.5">
                  عند التفعيل سيُعتبر رصيد هذه الأصناف ({{ uncountedItems.length }}) صفراً ويُسجّل عجزاً جردياً.
                  اتركه غير مفعّل إذا كان الجرد جزئياً أو دورياً.
                </div>
              </div>
            </label>

            <div class="overflow-x-auto rounded-xl border border-surface-border">
              <table class="w-full text-xs text-right">
                <thead class="bg-surface-ground text-text-secondary border-b border-surface-border">
                  <tr>
                    <th class="p-2.5 font-bold">الصنف</th>
                    <th class="p-2.5 font-bold">الوحدة</th>
                    <th class="p-2.5 font-bold">التشغيلة</th>
                    <th class="p-2.5 font-bold">الرصيد الدفتري</th>
                    <th class="p-2.5 font-bold">القيمة التقديرية</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-surface-border">
                  <tr v-for="(u, i) in uncountedItems" :key="`${u.item_id}-${u.item_batch_id || i}`">
                    <td class="p-2.5 font-bold">{{ u.item_name }}</td>
                    <td class="p-2.5 text-text-secondary">{{ u.unit_name }}</td>
                    <td class="p-2.5 font-mono text-[11px] text-text-muted">
                      {{ u.batch_number || '—' }}
                    </td>
                    <td class="p-2.5 font-mono font-bold">{{ u.book_quantity }}</td>
                    <td class="p-2.5 font-mono">{{ formatCurrency(u.estimated_value) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

        <!-- ملاحظات الاعتماد -->
        <div>
          <label class="block text-xs font-bold text-text-secondary mb-1">ملاحظات المستند</label>
          <input
            v-model="notes"
            type="text"
            placeholder="مثال: جرد نهاية السنة / تأسيس رصيد المخزن الرئيسي"
            class="w-full h-10 px-3 rounded-lg bg-surface-ground border border-surface-border text-text-primary text-xs focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <!-- التذييل -->
      <div class="px-5 py-3.5 border-t border-surface-border bg-surface-ground/60 flex items-center justify-between gap-2">
        <AppButton type="button" variant="secondary" size="sm" @click="$emit('update:modelValue', false)">
          متابعة الجرد
        </AppButton>

        <div class="flex items-center gap-2">
          <span
            v-if="!canConfirm"
            class="px-3 py-1.5 rounded-lg bg-info/10 text-info border border-info/30 text-xs font-bold"
          >
            المسودة محفوظة بانتظار اعتماد المشرف
          </span>
          <AppButton
            v-else
            type="button"
            variant="primary"
            size="sm"
            :disabled="lines.length === 0 && !zeroUncounted"
            :loading="confirming"
            @click="handleConfirm"
          >
            اعتماد وترحيل المستند
          </AppButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import { formatCurrency } from '@/utils/formatters'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  mode: { type: String, required: true },
  draft: { type: Object, default: null },
  reviewData: { type: Object, default: null },
  loadingReview: { type: Boolean, default: false },
  confirming: { type: Boolean, default: false },
  canConfirm: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'remove-line', 'confirm'])

const activeTab = ref('counted')
const movementResolution = ref('adjust_by_delta')
const zeroUncounted = ref(false)
const notes = ref('')

const lines = computed(() => props.draft?.items || [])
const reviewSummary = computed(() => props.reviewData?.summary || null)
const movedItems = computed(() => props.reviewData?.moved_items || [])
const uncountedItems = computed(() => props.reviewData?.uncounted_with_stock || [])
const hasAnyBatch = computed(() => lines.value.some((l) => Boolean(l.batch_number)))

const openingTotalValue = computed(() =>
  lines.value.reduce((sum, l) => sum + Number(l.subtotal ?? Number(l.quantity || 0) * Number(l.unit_cost || 0)), 0),
)

const zeroCostCount = computed(
  () => lines.value.filter((l) => Number(l.unit_cost || 0) <= 0).length,
)

const lineDiff = (line) => {
  const live = Number(line.live_book_quantity ?? line.book_quantity ?? 0)
  const phys = Number(line.physical_quantity ?? 0)
  return Number((phys - live).toFixed(4))
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      activeTab.value = 'counted'
      movementResolution.value = 'adjust_by_delta'
      zeroUncounted.value = false
      notes.value = props.draft?.notes || ''
    }
  },
)

const handleConfirm = () => {
  emit('confirm', {
    notes: notes.value || null,
    movement_resolution: movementResolution.value,
    zero_uncounted: zeroUncounted.value,
  })
}
</script>
