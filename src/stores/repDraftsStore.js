// src/stores/repDraftsStore.js
// عدّادات مسودات تطبيق المندوب بانتظار المكتب (تُعرض كشارات في القائمة الجانبية):
// طلبات الفواتير لمسؤول المبيعات، والتحصيلات للمحاسب
import { defineStore } from 'pinia'
import { ref } from 'vue'
import saleService from '@/services/saleService'
import voucherService from '@/services/voucherService'
import { useAuthStore } from '@/stores/authStore'
import { useSettingStore } from '@/stores/settingStore'

const POLL_INTERVAL_MS = 60000
const REP_SOURCE = 'rep_app'

export const useRepDraftsStore = defineStore('repDrafts', () => {
  const pendingSalesCount = ref(0)
  const pendingCollectionsCount = ref(0)
  let timer = null

  const featureEnabled = () => {
    const authStore = useAuthStore()
    const settingStore = useSettingStore()
    return (
      Boolean(authStore.token) && Boolean(settingStore.get('sales_enable_representatives', false))
    )
  }

  const branchFilter = () => {
    const authStore = useAuthStore()
    return authStore.isBranchLocked && authStore.userCostCenterId
      ? { cost_center_id: authStore.userCostCenterId }
      : {}
  }

  // فشل العدّاد لا يجب أن يزعج المستخدم؛ تبقى القيمة السابقة
  const countFrom = async (request, target) => {
    try {
      const response = await request()
      target.value = Number(response.data?.meta?.total ?? 0)
    } catch {
      /* تجاهل */
    }
  }

  async function refreshPendingCounts() {
    const authStore = useAuthStore()
    const enabled = featureEnabled()
    const tasks = []

    if (enabled && authStore.can('sale.confirm')) {
      tasks.push(
        countFrom(
          () =>
            saleService.get(1, {
              status: 'draft',
              source: REP_SOURCE,
              ...branchFilter(),
            }),
          pendingSalesCount,
        ),
      )
    } else {
      pendingSalesCount.value = 0
    }

    if (enabled && authStore.can('receipt_voucher.confirm')) {
      tasks.push(
        countFrom(
          () =>
            voucherService.get(1, {
              voucher_type: 'receipt',
              status: 'draft',
              source: REP_SOURCE,
              ...branchFilter(),
            }),
          pendingCollectionsCount,
        ),
      )
    } else {
      pendingCollectionsCount.value = 0
    }

    await Promise.all(tasks)
  }

  function startPolling() {
    stopPolling()
    refreshPendingCounts()
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshPendingCounts()
    }, POLL_INTERVAL_MS)
  }

  function stopPolling() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  return {
    pendingSalesCount,
    pendingCollectionsCount,
    refreshPendingCounts,
    startPolling,
    stopPolling,
  }
})
