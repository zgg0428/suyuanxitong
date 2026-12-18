<template>
  <div v-loading="loading" class="block-detail">
    <template v-if="data">
      <div class="page-head">
        <div>
          <h2 class="page-title">区块 #{{ data.block.height }}</h2>
          <span class="muted">出块时间 {{ fmtTime(data.block.createdAt) }} · 校验方 {{ data.block.validator }}</span>
        </div>
        <div class="actions">
          <el-button @click="$router.push('/explorer')">返回浏览器</el-button>
          <el-button v-if="data.block.height > 0" @click="$router.push(`/explorer/block/${data.block.height - 1}`)">
            上一区块
          </el-button>
          <el-button @click="loadNext">下一区块</el-button>
        </div>
      </div>

      <div class="page-card">
        <h3 class="sec-title">区块头</h3>
        <div class="kv block-kv">
          <span class="k">区块高度</span><span class="v">#{{ data.block.height }}</span>
          <span class="k">区块哈希</span><span class="v mono">{{ data.block.hash }}</span>
          <span class="k">前序哈希</span><span class="v mono">{{ data.block.prevHash }}</span>
          <span class="k">Merkle 根</span><span class="v mono">{{ data.block.merkleRoot }}</span>
          <span class="k">交易数量</span><span class="v">{{ data.block.txCount }}</span>
          <span class="k">校验方</span><span class="v">{{ data.block.validator }}</span>
          <span class="k">时间戳</span><span class="v">{{ data.block.createdAt }}（{{ fmtTime(data.block.createdAt) }}）</span>
        </div>
      </div>

      <div class="page-card">
        <h3 class="sec-title">区块内交易（{{ data.transactions.length }}）</h3>
        <el-table :data="data.transactions" stripe>
          <el-table-column label="类型" width="120">
            <template #default="{ row }">
              <el-tag size="small" :type="txTypeColor(row.type)" effect="dark">{{ txTypeLabel(row.type) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="交易哈希" min-width="260">
            <template #default="{ row }">
              <router-link :to="`/explorer/tx/${row.txId}`" class="mono link">{{ row.txId }}</router-link>
            </template>
          </el-table-column>
          <el-table-column label="载荷哈希" min-width="240">
            <template #default="{ row }"><span class="mono muted">{{ shortHash(row.payloadHash, 30) }}</span></template>
          </el-table-column>
          <el-table-column prop="signer" label="签名方" width="140" />
          <el-table-column label="业务引用" width="140">
            <template #default="{ row }"><span class="mono">{{ row.ref || '—' }}</span></template>
          </el-table-column>
          <el-table-column label="操作" width="90">
            <template #default="{ row }">
              <el-button link type="primary" @click="$router.push(`/explorer/tx/${row.txId}`)">查看</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { fmtTime, shortHash, txTypeColor, txTypeLabel } from '../constants'

const route = useRoute()
const router = useRouter()
const loading = ref(true)
const data = ref(null)

async function loadNext() {
  const next = data.value.block.height + 1
  try {
    await api.block(next)
    router.push(`/explorer/block/${next}`)
  } catch {
    ElMessage.warning('已经是最新区块')
  }
}

onMounted(async () => {
  try {
    data.value = await api.block(route.params.height)
  } catch (err) {
    ElMessage.error(err.message)
    router.replace('/explorer')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.block-detail { display: grid; gap: 16px; }
.actions { display: flex; gap: 10px; }
.block-kv { margin-top: 8px; }
.sec-title { margin: 0 0 14px; font-size: 16px; color: var(--brand-dark); }
.link { color: var(--brand); }
.link:hover { text-decoration: underline; }
</style>
