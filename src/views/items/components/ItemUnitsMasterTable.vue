<!--src/views/items/components/ItemUnitsMasterTable.vue-->
<template>
  <AppCard>
    <div class="space-y-4">
      <!-- 1. ترويسة الكرت مع زر إضافة وحدة قياس إضافية -->
      <div
        class="flex flex-wrap justify-between items-center gap-3 border-b border-surface-border pb-3"
      >
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-primary"></span>
          <div>
            <h3 class="text-sm font-black text-text-primary">
              وحدات القياس الإضافية ومعاملات التحويل
            </h3>
            <p class="text-xs text-text-muted mt-0.5">
              تعريف وحدات التعبئة الأكبر (كرتونة، باكت...)، وتكلفتها وسعرها من جدول التسعير
            </p>
          </div>
        </div>

        <AppButton
          type="button"
          variant="secondary"
          size="sm"
          :disabled="!props.formState.base_unit_id"
          @click="addUnitRow"
          class="shrink-0"
        >
          + إضافة وحدة قياس إضافية
        </AppButton>
      </div>

      <!-- تنبيه في حال عدم اختيار الوحدة الأساسية بعد -->
      <div
        v-if="!props.formState.units || props.formState.units.length === 0"
        class="text-center py-8 bg-surface-ground/40 rounded-xl border border-dashed border-surface-border text-text-muted text-xs italic space-y-1"
      >
        <p class="font-bold text-text-secondary">لم يتم تأسيس جدول الوحدات بعد.</p>
        <p>يرجى اختيار الوحدة الأساسية الصغرى في تبويب "البيانات والتسعير السريع" أولاً.</p>
      </div>

      <!-- جدول بيانات الوحدات -->
      <div v-else class="overflow-x-auto custom-scrollbar -mx-1 p-1">
        <table class="w-full text-right border-collapse min-w-[640px]">
          <thead>
            <tr
              class="border-b border-surface-border text-[11px] font-black text-text-muted bg-surface-ground/70 rounded-lg"
            >
              <th class="py-2.5 px-3 rounded-r-lg">النوع</th>
              <th class="py-2.5 px-3 min-w-[150px]">اسم الوحدة</th>
              <th class="py-2.5 px-3 text-center min-w-[110px]">معامل التحويل</th>
              <th class="py-2.5 px-3 text-right min-w-[130px]">سعر الجمهور</th>
              <th class="py-2.5 px-3 text-center min-w-[130px]">الباركودات</th>
              <th class="py-2.5 px-3 text-center rounded-l-lg w-16">إجراء</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-surface-border/50 text-xs">
            <tr
              v-for="(row, index) in props.formState.units"
              :key="index"
              @click="handleRowClick(index)"
              :class="[
                'transition-colors cursor-pointer group',
                props.isDetailsOpen && props.activeIndex === index
                  ? 'bg-primary/[0.04] font-bold border-r-4 border-r-primary'
                  : 'hover:bg-surface-ground/60',
              ]"
            >
              <!-- 1. نوع الوحدة -->
              <td class="py-3 px-3 whitespace-nowrap">
                <span
                  :class="[
                    'text-[10px] font-black px-2 py-0.5 rounded-md border inline-block',
                    index === 0
                      ? 'bg-primary/10 text-primary border-primary/25'
                      : 'bg-surface-section text-text-secondary border-surface-border',
                  ]"
                >
                  {{ index === 0 ? 'قاعدة الجرد' : `إضافية #${index}` }}
                </span>
              </td>

              <!-- 2. اسم الوحدة -->
              <td class="py-3 px-3" @click.stop>
                <AppDropdown
                  :id="'unit-dropdown-' + index"
                  :model-value="row.unit_id"
                  :options="unitStore.units"
                  option-label="name"
                  option-value="id"
                  :disabled="index === 0"
                  placeholder="اختر الوحدة..."
                  :show-clear="false"
                  @update:model-value="
                    (val) => updateUnitId(index, val !== null ? Number(val) : null)
                  "
                />
              </td>

              <!-- 3. معامل التحويل (كم وحدة صغرى تحتوي هذه الوحدة) -->
              <td class="py-3 px-3" @click.stop>
                <AppInput
                  :id="'unit-factor-' + index"
                  type="number"
                  step="0.0001"
                  :model-value="row.conversion_factor"
                  :disabled="index === 0"
                  input-class="!h-9 text-center font-bold font-mono [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  @update:model-value="(val) => updateFactor(index, Number(val))"
                />
              </td>

              <!-- 4. سعر بيع الجمهور (يُعدَّل من جدول التسعير الموحد) -->
              <td class="py-3 px-3 whitespace-nowrap" @click.stop>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 font-mono font-bold text-text-primary hover:text-primary cursor-pointer"
                  title="تعديل التكلفة ونسبة الربح والسعر"
                  @click="emit('open-pricing')"
                >
                  {{ formatPrice(row.price) }}
                  <PencilSquareIcon class="w-4 h-4 text-primary" aria-hidden="true" />
                </button>
              </td>

              <!-- 5. زر فتح وإدارة باركودات هذه الوحدة -->
              <td class="py-3 px-3 text-center whitespace-nowrap" @click.stop>
                <button
                  type="button"
                  @click="emit('toggle-details', index)"
                  :class="[
                    'text-[11px] font-bold px-2.5 py-1 rounded-md transition-all cursor-pointer inline-flex items-center gap-1.5 select-none border',
                    props.isDetailsOpen && props.activeIndex === index
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-surface-section text-text-secondary hover:text-primary hover:border-primary/40 border-surface-border',
                  ]"
                >
                  <span>🏷️</span>
                  <span>{{ (row.barcodes && row.barcodes.length) || 0 }} باركود</span>
                  <span>{{ props.isDetailsOpen && props.activeIndex === index ? '▲' : '▾' }}</span>
                </button>
              </td>

              <!-- 6. إجراءات: حذف الوحدة الإضافية -->
              <td class="py-3 px-3 text-center whitespace-nowrap" @click.stop>
                <button
                  v-if="index > 0"
                  type="button"
                  @click="removeUnitRow(index)"
                  class="text-text-muted hover:text-danger hover:bg-danger/10 w-8 h-8 rounded-lg flex items-center justify-center transition-colors mx-auto cursor-pointer"
                  title="حذف هذه الوحدة الإضافية"
                >
                  ✕
                </button>
                <span v-else class="text-text-muted text-[10px] select-none">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- عرض أخطاء التحقق الخاصة بالوحدات -->
      <div
        v-if="itemStore.validationErrors && itemStore.validationErrors.units"
        class="mt-2 p-3 bg-danger/10 border border-danger/20 rounded-xl space-y-1"
      >
        <p
          v-for="(err, i) in itemStore.validationErrors.units"
          :key="i"
          class="text-danger text-xs font-bold"
        >
          {{ err }}
        </p>
      </div>
    </div>
  </AppCard>
</template>

<script setup>
import { PencilSquareIcon } from '@heroicons/vue/24/outline'
import { useItemStore } from '@/stores/itemStore'
import { useUnitStore } from '@/stores/unitStore'
import AppCard from '@/components/ui/AppCard.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'

const props = defineProps({
  formState: { type: Object, required: true },
  pricing: { type: Object, required: true },
  activeIndex: { type: Number, required: true },
  isDetailsOpen: { type: Boolean, default: false },
})

const emit = defineEmits([
  'update:formState',
  'update:activeIndex',
  'toggle-details',
  'clear-error',
  'open-pricing',
])

const itemStore = useItemStore()
const unitStore = useUnitStore()

const handleRowClick = (index) => {
  emit('update:activeIndex', index)
}

const formatPrice = (value) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(value) || 0)

const updateUnitId = (index, unitId) => {
  emit('clear-error', 'units')
  const units = props.formState.units.map((unit, i) =>
    i === index ? { ...unit, unit_id: unitId } : unit,
  )
  emit('update:formState', { ...props.formState, units })
}

const updateFactor = (index, value) => {
  emit('clear-error', 'units')
  props.pricing.setFactor(index, value)
}

const addUnitRow = () => {
  props.pricing.addUnit()
  const lastIndex = props.formState.units.length - 1
  emit('update:activeIndex', lastIndex)
  emit('toggle-details', lastIndex)
}

const removeUnitRow = (index) => {
  props.pricing.removeUnit(index)
  const lastIndex = Math.max(0, props.formState.units.length - 1)
  if (props.activeIndex > lastIndex) emit('update:activeIndex', lastIndex)
}
</script>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  height: 6px;
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: rgb(var(--color-surface-border));
  border-radius: 10px;
}
</style>
