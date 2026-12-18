import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  { path: '/login', component: () => import('../views/Login.vue'), meta: { public: true } },
  { path: '/query', component: () => import('../views/PublicQuery.vue'), meta: { public: true } },
  { path: '/query/:code', component: () => import('../views/PublicQuery.vue'), meta: { public: true } },
  {
    path: '/',
    component: () => import('../views/Layout.vue'),
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', component: () => import('../views/Dashboard.vue'), meta: { title: '总览大屏' } },
      { path: 'products', component: () => import('../views/ProductList.vue'), meta: { title: '产品溯源' } },
      {
        path: 'products/new',
        component: () => import('../views/ProductRegister.vue'),
        meta: { title: '产品登记', roles: ['enterprise', 'admin'] },
      },
      { path: 'products/:id', component: () => import('../views/ProductDetail.vue'), meta: { title: '产品详情' } },
      { path: 'certificates', component: () => import('../views/CertificateList.vue'), meta: { title: '认证管理' } },
      {
        path: 'certificates/:id',
        component: () => import('../views/CertificateDetail.vue'),
        meta: { title: '证书详情' },
      },
      { path: 'explorer', component: () => import('../views/Explorer.vue'), meta: { title: '区块浏览器' } },
      {
        path: 'explorer/block/:height',
        component: () => import('../views/BlockDetail.vue'),
        meta: { title: '区块详情' },
      },
      { path: 'explorer/tx/:txId', component: () => import('../views/TxDetail.vue'), meta: { title: '交易详情' } },
      {
        path: 'audit',
        component: () => import('../views/AuditLog.vue'),
        meta: { title: '操作审计', roles: ['admin', 'issuer'] },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
]

const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (to.meta.public) return true
  if (!auth.isLoggedIn) return { path: '/login', query: { redirect: to.fullPath } }
  if (!auth.user) await auth.fetchMe()
  if (to.meta.roles && !to.meta.roles.includes(auth.role)) return '/dashboard'
  return true
})

export default router
