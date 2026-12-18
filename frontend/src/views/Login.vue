<template>
  <div class="login-page">
    <div class="hero">
      <div class="hero-inner">
        <div class="brand">
          <el-icon :size="26"><Stamp /></el-icon>
          <span>溯源认证系统</span>
        </div>
        <h1>一物一码溯源<br />认证证书链上存证</h1>
        <p class="desc">
          产品从生产、检测、物流到上架的每个环节实时上链，认证机构签发的证书以哈希指纹存证，
          消费者扫码即可核验真伪，篡改无处遁形。
        </p>
        <div class="features">
          <div class="feature"><span class="dot" />全链路溯源事件存证</div>
          <div class="feature"><span class="dot" />认证证书指纹防伪</div>
          <div class="feature"><span class="dot" />哈希链逐块完整性校验</div>
          <div class="feature"><span class="dot" />公众扫码即时验真</div>
        </div>
        <div class="hero-foot">
          <router-link to="/query" class="public-link">
            无需登录，直接去公众查询
            <el-icon><Right /></el-icon>
          </router-link>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="form-card">
        <h2>账号登录</h2>
        <p class="muted">请使用系统分配的账号进入管理端</p>
        <el-form :model="form" label-position="top" @submit.prevent="submit">
          <el-form-item label="用户名">
            <el-input v-model="form.username" size="large" placeholder="请输入用户名" :prefix-icon="User" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input
              v-model="form.password"
              type="password"
              size="large"
              show-password
              placeholder="请输入密码"
              :prefix-icon="Lock"
              @keyup.enter="submit"
            />
          </el-form-item>
          <el-button type="primary" size="large" class="submit" :loading="loading" @click="submit">
            登录系统
          </el-button>
        </el-form>

        <el-divider>演示账号（点击填入）</el-divider>
        <div class="accounts">
          <div v-for="acc in accounts" :key="acc.username" class="account" @click="fill(acc)">
            <span class="role">{{ acc.roleLabel }}</span>
            <span class="acc">{{ acc.username }} / {{ acc.password }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const form = reactive({ username: '', password: '' })
const loading = ref(false)

const accounts = [
  { username: 'enterprise', password: 'enterprise123', roleLabel: '企业' },
  { username: 'issuer', password: 'issuer123', roleLabel: '认证机构' },
  { username: 'admin', password: 'admin123', roleLabel: '平台管理员' },
  { username: 'consumer', password: 'consumer123', roleLabel: '消费者' },
]

function fill(acc) {
  form.username = acc.username
  form.password = acc.password
}

async function submit() {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  loading.value = true
  try {
    await auth.login(form.username, form.password)
    ElMessage.success('登录成功')
    router.push(route.query.redirect || '/dashboard')
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page { display: flex; min-height: 100vh; }

.hero {
  flex: 1.15;
  background: linear-gradient(150deg, #0d3b66 0%, #14538c 55%, #1e6a9e 100%);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px;
  position: relative;
  overflow: hidden;
}
.hero::after {
  content: '';
  position: absolute;
  width: 480px;
  height: 480px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(201, 162, 39, 0.35) 0%, transparent 65%);
  right: -140px;
  bottom: -160px;
}
.hero-inner { max-width: 480px; position: relative; z-index: 1; }
.brand { display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; letter-spacing: 2px; }
.hero h1 { font-size: 38px; line-height: 1.32; margin: 34px 0 18px; font-weight: 700; }
.desc { color: rgba(255, 255, 255, 0.78); line-height: 1.85; font-size: 15px; }
.features { margin-top: 30px; display: grid; gap: 12px; }
.feature { display: flex; align-items: center; gap: 10px; color: rgba(255, 255, 255, 0.92); font-size: 14px; }
.dot { width: 7px; height: 7px; border-radius: 50%; background: #e3c258; box-shadow: 0 0 10px rgba(227, 194, 88, 0.9); }
.hero-foot { margin-top: 38px; }
.public-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #ffe9a8;
  border-bottom: 1px dashed rgba(255, 233, 168, 0.6);
  padding-bottom: 2px;
  font-size: 14px;
}

.panel { flex: 1; display: flex; align-items: center; justify-content: center; background: var(--bg); padding: 32px; }
.form-card { width: 380px; background: #fff; padding: 34px; border-radius: 16px; box-shadow: 0 18px 50px rgba(13, 59, 102, 0.12); }
.form-card h2 { margin: 0 0 6px; color: var(--brand-dark); }
.form-card .muted { margin: 0 0 22px; }
.submit { width: 100%; margin-top: 6px; letter-spacing: 4px; }
.accounts { display: grid; gap: 8px; }
.account {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.15s;
}
.account:hover { border-color: var(--brand); background: #f4f9ff; }
.role { color: var(--brand); font-weight: 600; }
.acc { color: #7b8ea1; font-family: Consolas, monospace; }

@media (max-width: 960px) {
  .hero { display: none; }
}
</style>
