<!--src/views/items/components/UnitFactorInput.vue-->
<!-- كم تحتوي الوحدة من الوحدة الأصغر منها مباشرة (كرتونة فيها 12 دستة)، ويُحفظ معاملها بالوحدة الأساسية -->
<template>
  <div class="text-[11px] text-text-muted font-bold">
    <div v-if="!locked" class="flex items-center gap-1.5">
      <label :for="inputId">فيها</label>
      <div class="w-16 shrink-0">
        <AppCurrencyInput
          :id="inputId"
          :model-value="isCleared ? null : row.count"
          :precision="4"
          :disabled="disabled"
          :input-class="inputClass"
          @focus="emit('focus')"
          @blur="finishEditing"
          @update:model-value="updateCount"
        />
      </div>
      <select
        v-if="choices.length > 1"
        :value="row.innerId"
        :disabled="disabled"
        :aria-label="`الوحدة التي بداخل ${row.name}`"
        class="h-8 max-w-[7rem] rounded-lg border border-surface-border bg-surface-card text-text-primary px-1.5 text-xs font-bold focus:outline-none focus:border-primary cursor-pointer"
        @change="changeInner(Number($event.target.value))"
      >
        <option v-for="choice in choices" :key="choice.id" :value="choice.id">
          {{ choice.name }}
        </option>
      </select>
      <span v-else>{{ innerName }}</span>
    </div>
    <span v-else class="inline-flex items-center gap-1" :title="lockReason || undefined">
      {{ formatNumber(row.count) }} {{ innerName }}
      <LockClosedIcon v-if="lockReason" class="w-3 h-3" aria-hidden="true" />
    </span>
    <p v-if="inner && !inner.isBase" class="mt-1 font-normal whitespace-nowrap">
      = {{ formatNumber(row.factor) }} {{ baseName }}
    </p>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { LockClosedIcon } from '@heroicons/vue/24/outline'
import AppCurrencyInput from '@/components/ui/AppCurrencyInput.vue'
import { innerChoices, innerOf, linkUnits, setCount, setInner } from '@/utils/quickPrices'

const props = defineProps({
  // مسودة تفاعلية من quickPrices.js، تُعدَّل بدوال المحرك فقط
  draft: { type: Object, required: true },
  row: { type: Object, required: true },
  inputId: { type: String, required: true },
  disabled: { type: Boolean, default: false },
  locked: { type: Boolean, default: false },
  lockReason: { type: String, default: '' },
})

const emit = defineEmits(['change', 'focus', 'blur'])

const isCleared = ref(false) // الخانة المفرّغة تبقى فارغة حتى يخرج منها المستخدم

const inner = computed(() => innerOf(props.draft, props.row))
const baseName = computed(() => props.draft.rows.find((row) => row.isBase)?.name || 'وحدة أساسية')
const innerName = computed(() => inner.value?.name || baseName.value)
// الوحدة المحفوظة تُعرف وحدتها الأصغر من معاملاتها، والجديدة يختارها المستخدم
const choices = computed(() => (props.row.isNew ? innerChoices(props.draft, props.row) : []))

const inputClass = computed(
  () =>
    `!h-8 !px-2 !rounded-lg !text-xs focus:!border-primary ${
      props.row.factor !== props.row.oldFactor
        ? '!border-primary/40 !bg-primary/10'
        : '!border-surface-border !bg-surface-card'
    }`,
)

const formatNumber = (value) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(Number(value) || 0)

const updateCount = (value) => {
  isCleared.value = value === null
  setCount(props.draft, props.row, value)
  emit('change')
}

const changeInner = (innerId) => {
  setInner(props.draft, props.row, innerId)
  linkUnits(props.draft)
  emit('change')
}

const finishEditing = () => {
  isCleared.value = false
  linkUnits(props.draft)
  emit('blur')
}
</script>
