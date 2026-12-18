<template>
  <div v-loading="loading" class="tx-detail">
    <template v-if="data">
      <div class="page-head">
        <div>
          <h2 class="page-title">交易详情</h2>
          <span class="muted">交易载荷一经上链不可修改，任何字段变化都会导致哈希不匹配</span>
        </div>
        <div class="actions">
          <el-button @click="$router.push(`/explorer/block/${data.tx.blockHeight}`)">所属区块 #{{ data.tx.blockHeight }}</el-button>
          <el-button @click="$router.push('/explorer')">返回浏览器</el-button>
        </div>
      </div>

      <div class="page-card">
        <div class="tx-head">
          <el-tag :type="txTypeColor(data.tx.type)" effect="dark" size="large">{{ txTypeLabel(data.tx.type) }}</el-tag>
          <span :class="data.payloadIntact ? 'badge-valid' : 'badge-invalid'">
            <el-icon><component :is="data.payloadIntact ? 'CircleCheckFilled' : 'WarningFilled'" /></el-icon>
            {{ data.payloadIntact ? '载荷哈希校验通过' : '载荷哈希不匹配' }}
          </span>
        </div>

        <div class="kv tx-kv">
          <span class="k">交易哈希</span><span class="v mono">{{ data.tx.txId }}</span>
          <span class="k">所在区块</span>
          <span class="v">
            <router-link :to="`/explorer/block/${data.tx.blockHeight}`" class="link">#{{ data.tx.blockHeight }}</router-link>
            <span class="mono muted ml">{{ shortHash(data.block?.hash, 24) }}</span>
          </span>
          <span class="k">载荷哈希</span><span class="v mono">{{ data.tx.payloadHash }}</span>
          <span class="k">签名方</span><span class="v">{{ data.tx.signer }}</span>
          <span class="k">业务引用</span><span class="v mono">{{ data.tx.ref || '—' }}</span>
          <span class="k">上链时间</span><span class="v">{{ fmtTime(data.tx.createdAt) }}</span>
        </div>
      </div>

      <div class="page-card">
        <h3 class="sec-title">交易载荷</h3>
        <pre class="payload">{{ prettyPayload }}</pre>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { fmtTime, shortHash, txTypeColor, txTypeLabel } from '../constants'

const route = useRoute()
const router = useRouter()
const loading = ref(true)
const data = ref(null)

const prettyPayload = computed(() =>
  data.value ? JSON.stringify(data.value.tx.payload, null, 2) : ''
)

onMounted(async () => {
  try {
    data.value = await api.tx(route.params.txId)
  } catch (err) {
    ElMessage.error(err.message)
    router.replace('/explorer')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.tx-detail { display: grid; gap: 16px; }
.actions { display: flex; gap: 10px; }
.tx-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
.sec-title { margin: 0 0 14px; font-size: 16px; color: var(--brand-dark); }
.ml { margin-left: 10px; }
.bad-text { color: #b42318; }
.link { color: var(--brand); }
.payload {
  background: #0f2233;
  color: #cfe6f5;
  padding: 18px;
  border-radius: 10px;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.7;
  overflow: auto;
  max-height: 460px;
  margin: 0;
}
</style>
