// src/stores/authStore.js
import { defineStore } from 'pinia'
import authService from '@/services/authService'
import apiClient from '@/services/apiClient'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: JSON.parse(localStorage.getItem('user')) || null,
    token: localStorage.getItem('token') || null,
    license: JSON.parse(localStorage.getItem('license')) || null,
    returnUrl: null,
    sessionExpired: false, // رفض الخادم التوكن الحالي
    sessionExpiredNotice: false, // ظهور نافذة التنبيه
  }),

  getters: {
    isAuthenticated: (state) => !!state.token,
    isReadOnly: (state) => Boolean(state.license?.is_read_only),
    licenseStatus: (state) => state.license?.status || 'active',
    daysRemaining: (state) => state.license?.days_remaining ?? 0,
    licenseMessage: (state) => state.license?.message || '',
    // قراءة بصمة العتاد مباشرة من حمولة الترخيص الحالية
    hardwareId: (state) => state.license?.hardware_id || null,
    // بيانات مركز التكلفة المرتبط بالمستخدم (null للمدير / المحاسب العام)
    userCostCenterId: (state) =>
      state.user?.cost_center_id ? Number(state.user.cost_center_id) : null,
    userCostCenter: (state) => state.user?.cost_center || null,
    isBranchLocked: (state) => Boolean(state.user?.cost_center_id),
    // المخزن والخزينة والبنك المثبتة للمستخدم (تُقفل في شاشة المبيعات عند تعيينها)
    userStoreId: (state) => (state.user?.store_id ? Number(state.user.store_id) : null),
    userTreasuryId: (state) => (state.user?.treasury_id ? Number(state.user.treasury_id) : null),
    userBankId: (state) => (state.user?.bank_id ? Number(state.user.bank_id) : null),
    userStore: (state) => state.user?.store || null,
    userTreasury: (state) => state.user?.treasury || null,
    userBank: (state) => state.user?.bank || null,
    isStoreLocked: (state) => Boolean(state.user?.store_id),
    isTreasuryLocked: (state) => Boolean(state.user?.treasury_id),
    isBankLocked: (state) => Boolean(state.user?.bank_id),
    // هل المستخدم مرتبط بملف موظف؟ (يُظهر شاشة «حسابي»)
    isLinkedToEmployee: (state) => Boolean(state.user?.employee_id),
    permissions: (state) => {
      if (state.user && state.user.roles) {
        const allPermissions = state.user.roles.flatMap((role) =>
          role.permissions.map((p) => p.name),
        )
        return [...new Set(allPermissions)]
      }
      return []
    },
  },

  actions: {
    async login(credentials) {
      const response = await authService.login(credentials)
      const { access_token, user, license } = response.data

      this.token = access_token
      this.user = user
      this.license = license || null

      localStorage.setItem('token', access_token)
      localStorage.setItem('user', JSON.stringify(user))

      if (license) {
        localStorage.setItem('license', JSON.stringify(license))
      }
    },

    setLicense(licenseData) {
      this.license = licenseData
      localStorage.setItem('license', JSON.stringify(licenseData))
    },

    /**
     * جلب وتحديث حالة الترخيص وبصمة العتاد الحالية من الـ API مباشرة
     */
    async fetchLicenseStatus() {
      try {
        const response = await apiClient.get('/license/status')
        this.setLicense(response.data)
        return response.data
      } catch (error) {
        console.error('فشل جلب حالة الترخيص:', error)
        return null
      }
    },

    /**
     * تحديث بيانات المستخدم الحالي من السيرفر (لإزالة أي روابط أو أرصدة قديمة بعد تصفير النظام)
     */
    async refreshCurrentUser() {
      if (!this.token) return null
      try {
        const response = await apiClient.get('/user')
        if (response.data) {
          this.user = response.data
          localStorage.setItem('user', JSON.stringify(response.data))
        }
        return this.user
      } catch (error) {
        console.error('فشل تحديث بيانات المستخدم الحالي:', error)
        return null
      }
    },

    async logout() {
      try {
        // محاولة استدعاء الـ API لتسجيل الخروج من السيرفر
        await authService.logout()
      } catch (error) {
        console.error('Logout API call failed, but clearing local state anyway:', error)
      } finally {
        this.endLocalSession()
      }
    },

    /**
     * إنهاء الجلسة في المتصفح فقط (بعد الخروج، أو عندما ينهيها الخادم)
     */
    endLocalSession() {
      // --- تنظيف الحالة المحلية ---
      this.user = null
      this.token = null
      this.license = null
      this.returnUrl = null

      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('license')

      // --- التوجيه الإجباري لصفحة الدخول ---
      window.location.href = '/login'
    },

    /**
     * التنبيه لانتهاء الجلسة مرة واحدة، ثم عند كل محاولة حفظ فقط حتى لا تزعج طلبات الخلفية المستخدم
     */
    markSessionExpired(isWriteRequest) {
      if (!this.sessionExpired || isWriteRequest) {
        this.sessionExpiredNotice = true
      }
      this.sessionExpired = true
    },

    /**
     * تغيير المستخدم الحالي لكلمة مروره
     */
    async changePassword(payload) {
      await authService.changePassword(payload)
      if (this.user) {
        this.user = { ...this.user, must_change_password: false }
        localStorage.setItem('user', JSON.stringify(this.user))
      }
    },

    can(permissionName) {
      if (this.user && this.user.roles.some((role) => role.name === 'Super Admin')) {
        return true
      }
      return this.permissions.includes(permissionName)
    },
  },
})
