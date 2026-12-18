import { defineStore } from 'pinia'
import { api } from '../api'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('token') || '',
    user: JSON.parse(localStorage.getItem('user') || 'null'),
  }),
  getters: {
    isLoggedIn: (s) => !!s.token,
    role: (s) => s.user?.role || '',
    roleLabel() {
      return (
        { admin: '平台管理员', issuer: '认证机构', enterprise: '企业', consumer: '消费者' }[this.role] || this.role
      )
    },
    canManageProduct() {
      return ['enterprise', 'admin'].includes(this.role)
    },
    canReview() {
      return ['issuer', 'admin'].includes(this.role)
    },
  },
  actions: {
    async login(username, password) {
      const res = await api.login(username, password)
      this.token = res.token
      this.user = res.user
      localStorage.setItem('token', res.token)
      localStorage.setItem('user', JSON.stringify(res.user))
      return res
    },
    async fetchMe() {
      if (!this.token) return
      try {
        this.user = await api.me()
        localStorage.setItem('user', JSON.stringify(this.user))
      } catch {
        this.logout()
      }
    },
    logout() {
      this.token = ''
      this.user = null
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },
  },
})
