import { defineStore } from 'pinia'
import { ref } from 'vue'
import employeeService from '@/services/employeeService'

export const useEmployeeStore = defineStore('employee', () => {
  const employees = ref([])
  const pagination = ref({})
  const statementData = ref(null)
  const statementLoading = ref(false)
  const loading = ref(false)
  const error = ref(null)
  const validationErrors = ref(null)

  function cleanFilters(filters) {
    return Object.keys(filters).reduce((acc, key) => {
      if (filters[key] !== null && filters[key] !== '' && filters[key] !== undefined) {
        acc[key] = filters[key]
      }
      return acc
    }, {})
  }

  async function fetchEmployees(page = 1, filters = {}) {
    loading.value = true
    error.value = null
    try {
      const response = await employeeService.get(page, cleanFilters(filters))
      employees.value = response.data?.data || []
      pagination.value = response.data?.meta || {}
      return employees.value
    } catch (err) {
      error.value = 'فشل في جلب بيانات الموظفين.'
      console.error(err)
      employees.value = []
      return []
    } finally {
      loading.value = false
    }
  }

  // قائمة مستقلة للموظفين النشطين (للقوائم المنسدلة في السندات) حتى لا تتأثر شاشة الموظفين المرقّمة
  const activeEmployees = ref([])
  const activeLoading = ref(false)

  async function fetchActiveEmployees() {
    activeLoading.value = true
    try {
      const response = await employeeService.get(1, { active_only: 1, per_page: 1000 })
      activeEmployees.value = response.data?.data || []
      return activeEmployees.value
    } catch (err) {
      console.error(err)
      activeEmployees.value = []
      return []
    } finally {
      activeLoading.value = false
    }
  }

  async function fetchStatement(id, params = {}) {
    if (Number(statementData.value?.employee?.id) !== Number(id)) {
      statementData.value = null
    }
    statementLoading.value = true
    error.value = null
    try {
      const response = await employeeService.getStatement(id, cleanFilters(params))
      statementData.value = response.data?.data || null
      return statementData.value
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في جلب كشف حساب الموظف.'
      console.error(err)
      statementData.value = null
      throw err
    } finally {
      statementLoading.value = false
    }
  }

  async function saveEmployee(payload) {
    loading.value = true
    error.value = null
    validationErrors.value = null
    try {
      const response = payload.id
        ? await employeeService.update(payload.id, payload)
        : await employeeService.create(payload)
      return response.data?.data || response.data
    } catch (err) {
      if (err.response?.status === 422) {
        validationErrors.value = err.response.data.errors || null
      }
      error.value = err.response?.data?.message || 'فشل في حفظ بيانات الموظف.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  async function deleteEmployee(id) {
    loading.value = true
    error.value = null
    try {
      const response = await employeeService.delete(id)
      employees.value = employees.value.filter((e) => e.id !== id)
      return response.data
    } catch (err) {
      error.value = err.response?.data?.message || 'فشل في حذف الموظف.'
      console.error(err)
      throw err
    } finally {
      loading.value = false
    }
  }

  return {
    employees,
    pagination,
    statementData,
    statementLoading,
    loading,
    error,
    validationErrors,
    activeEmployees,
    activeLoading,
    fetchActiveEmployees,
    fetchEmployees,
    fetchStatement,
    saveEmployee,
    deleteEmployee,
  }
})
