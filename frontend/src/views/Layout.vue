<template>
  <el-container class="layout">
    <el-aside width="224px" class="aside">
      <div class="logo">
        <el-icon :size="22"><Stamp /></el-icon>
        <div>
          <div class="logo-title">溯源认证系统</div>
          <div class="logo-sub">Traceability & Certification</div>
        </div>
      </div>

      <el-menu :default-active="activeMenu" router class="menu" background-color="#0d3b66" text-color="#c3d6e8" active-text-color="#ffd76e">
        <el-menu-item index="/dashboard"><el-icon><Odometer /></el-icon><span>总览大屏</span></el-menu-item>
        <el-menu-item index="/products"><el-icon><Goods /></el-icon><span>产品溯源</span></el-menu-item>
        <el-menu-item v-if="auth.canManageProduct" index="/products/new">
          <el-icon><Plus /></el-icon><span>产品登记</span>
        </el-menu-item>
        <el-menu-item index="/certificates"><el-icon><Medal /></el-icon><span>认证管理</span></el-menu-item>
        <el-menu-item index="/explorer"><el-icon><Coin /></el-icon><span>区块浏览器</span></el-menu-item>
        <el-menu-item v-if="auth.canReview" index="/audit"><el-icon><Tickets /></el-icon><span>操作审计</span></el-menu-item>
      </el-menu>

      <div class="aside-foot" @click="openPublic">
        <el-icon><Link /></el-icon>
        <span>打开公众查询页</span>
      </div>
    </el-aside>

    <el-container>
      <el-header class="header gradient-header">
        <div class="title">{{ route.meta.title || '溯源认证系统' }}</div>
        <div class="user-area">
          <el-tag effect="dark" round type="warning">{{ auth.roleLabel }}</el-tag>
          <span class="uname">{{ auth.user?.name || auth.user?.username }}</span>
          <span class="org">{{ auth.user?.org || '' }}</span>
          <el-button text class="logout" @click="logout">退出</el-button>
        </div>
      </el-header>
      <el-main class="main">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const activeMenu = computed(() => '/' + route.path.split('/').slice(1, 3).join('/'))

function openPublic() {
  window.open('/query', '_blank')
}

async function logout() {
  try {
    await ElMessageBox.confirm('确定退出登录？', '提示', { type: 'warning' })
  } catch {
    return
  }
  auth.logout()
  ElMessage.success('已退出登录')
  router.push('/login')
}
</script>

<style scoped>
.layout { height: 100vh; }
.aside { background: #0d3b66; display: flex; flex-direction: column; }
.logo { display: flex; align-items: center; gap: 10px; color: #ffd76e; height: 64px; padding: 0 18px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
.logo-title { font-size: 16px; font-weight: 700; letter-spacing: 1px; }
.logo-sub { font-size: 10px; color: #7fa3c4; letter-spacing: 0.5px; }
.menu { border-right: none; flex: 1; }
.aside-foot { display: flex; align-items: center; gap: 8px; padding: 14px 20px; color: #8fb3d1; font-size: 13px; cursor: pointer; border-top: 1px solid rgba(255, 255, 255, 0.08); }
.aside-foot:hover { color: #ffd76e; }
.header { display: flex; align-items: center; justify-content: space-between; height: 64px; }
.title { font-size: 17px; font-weight: 600; letter-spacing: 1px; }
.user-area { display: flex; align-items: center; gap: 10px; }
.uname { font-size: 14px; }
.org { font-size: 12px; color: rgba(255, 255, 255, 0.7); max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.logout { color: #e8f0f8; }
.main { background: var(--bg); padding: 18px; overflow-y: auto; }
:deep(.el-menu-item.is-active) { background: rgba(255, 215, 110, 0.1) !important; border-right: 3px solid #ffd76e; }
</style>
