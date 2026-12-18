<template>
  <div class="page-card">
    <div class="page-head">
      <div>
        <h2 class="page-title">操作审计</h2>
        <span class="muted">记录产品登记、证书签发、撤销等关键操作，便于追溯责任</span>
      </div>
      <div class="actions">
        <el-select v-model="limit" style="width: 120px" @change="load">
          <el-option :value="50" label="最近 50 条" />
          <el-option :value="100" label="最近 100 条" />
          <el-option :value="300" label="最近 300 条" />
        </el-select>
        <el-button @click="load">刷新</el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="items" stripe>
      <el-table-column label="时间" width="160">
        <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作人" width="130">
        <template #default="{ row }">
          <div>{{ row.name || row.username }}</div>
          <div class="muted">{{ row.username }}</div>
        </template>
      </el-table-column>
      <el-table-column label="角色" width="110">
        <template #default="{ row }">{{ roleLabel(row.role) }}</template>
      </el-table-column>
      <el-table-column prop="action" label="操作" width="140" />
      <el-table-column prop="target" label="对象" width="170">
        <template #default="{ row }"><span class="mono">{{ row.target || '—' }}</span></template>
      </el-table-column>
      <el-table-column prop="detail" label="详情" min-width="280" show-overflow-tooltip />
    </el-table>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { fmtTime } from '../constants'

const items = ref([])
const loading = ref(false)
const limit = ref(100)

const roleMap = { admin: '平台管理员', issuer: '认证机构', enterprise: '企业', consumer: '消费者' }
function roleLabel(role) {
  return roleMap[role] || role || '—'
}

async function load() {
  loading.value = true
  try {
    const res = await api.logs(limit.value)
    items.value = res.items
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.actions { display: flex; gap: 10px; }
</style>
