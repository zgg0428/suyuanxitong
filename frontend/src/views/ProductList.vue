<template>
  <div class="page-card">
    <div class="page-head">
      <div>
        <h2 class="page-title">产品溯源</h2>
        <span class="muted">共 {{ items.length }} 个已登记产品，点击可查看全链路记录</span>
      </div>
      <div class="actions">
        <el-input
          v-model="keyword"
          placeholder="搜索产品名称 / 溯源码 / 产地"
          clearable
          style="width: 260px"
          @keyup.enter="load"
          @clear="load"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" @click="load">搜索</el-button>
        <el-button v-if="auth.canManageProduct" type="primary" plain @click="$router.push('/products/new')">
          <el-icon><Plus /></el-icon>产品登记
        </el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="items" stripe @row-click="(row) => $router.push(`/products/${row.id}`)">
      <el-table-column prop="code" label="溯源码" width="170">
        <template #default="{ row }"><span class="mono code">{{ row.code }}</span></template>
      </el-table-column>
      <el-table-column prop="name" label="产品名称" min-width="180" />
      <el-table-column prop="category" label="分类" width="110" />
      <el-table-column prop="origin" label="产地" min-width="180" show-overflow-tooltip />
      <el-table-column prop="enterprise" label="生产企业" min-width="200" show-overflow-tooltip />
      <el-table-column prop="batch" label="批次" width="140" />
      <el-table-column label="登记时间" width="160">
        <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click.stop="$router.push(`/products/${row.id}`)">溯源详情</el-button>
          <el-button link type="primary" @click.stop="copyLink(row)">复制查询链接</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import { fmtTime } from '../constants'

const auth = useAuthStore()
const items = ref([])
const keyword = ref('')
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await api.products({ keyword: keyword.value || undefined })
    items.value = res.items
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

async function copyLink(row) {
  const url = `${window.location.origin}/query/${row.code}`
  try {
    await navigator.clipboard.writeText(url)
    ElMessage.success('公众查询链接已复制')
  } catch {
    ElMessage.warning(url)
  }
}

onMounted(load)
</script>

<style scoped>
.actions { display: flex; gap: 10px; }
.code { color: var(--brand); }
:deep(.el-table__row) { cursor: pointer; }
</style>
