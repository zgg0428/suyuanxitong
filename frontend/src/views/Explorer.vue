<template>
  <div class="explorer">
    <div class="cards">
      <div class="stat-card">
        <span class="label">最新区块高度</span>
        <span class="value">#{{ summary?.latest?.height ?? '—' }}</span>
        <span class="muted mono">{{ shortHash(summary?.latest?.hash, 18) }}</span>
      </div>
      <div class="stat-card">
        <span class="label">区块总数</span>
        <span class="value">{{ summary?.blockCount ?? 0 }}</span>
        <span class="muted">含创世区块</span>
      </div>
      <div class="stat-card">
        <span class="label">交易总数</span>
        <span class="value">{{ summary?.txCount ?? 0 }}</span>
        <span class="muted">产品登记 / 溯源事件 / 证书</span>
      </div>
      <div class="stat-card">
        <span class="label">当前链状态</span>
        <span class="value" :class="verify?.valid ? 'ok' : 'bad'">
          {{ verify ? (verify.valid ? '完整' : '异常') : '—' }}
        </span>
        <span class="muted">{{ verify ? `校验于 ${fmtTime(verify.checkedAt)}` : '尚未校验' }}</span>
      </div>
    </div>

    <div class="page-card verify-card">
      <div class="v-head">
        <div>
          <h3 class="sec-title">哈希链完整性校验</h3>
          <p class="muted">
            逐块重算 SHA-256 区块哈希与 Merkle 根，并检查 prevHash 链接；任一区块被改动都会在校验结果中暴露。
          </p>
        </div>
        <el-button type="primary" :loading="verifying" @click="runVerify()">
          <el-icon><Refresh /></el-icon>重新校验
        </el-button>
      </div>

      <el-alert
        v-if="verify"
        :type="verify.valid ? 'success' : 'error'"
        :closable="false"
        show-icon
        :title="
          verify.valid
            ? `校验完成：${verify.blockCount} 个区块、${verify.txCount} 笔交易全部通过`
            : `校验失败：区块 #${verify.brokenAt} 处的哈希或链接不匹配`
        "
      />

      <el-table v-if="verify" :data="verify.details" size="small" height="220" class="v-table">
        <el-table-column prop="height" label="高度" width="80">
          <template #default="{ row }">#{{ row.height }}</template>
        </el-table-column>
        <el-table-column label="结果" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.ok ? 'success' : 'danger'" effect="dark">
              {{ row.ok ? '通过' : '异常' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="区块哈希" min-width="220">
          <template #default="{ row }"><span class="mono">{{ shortHash(row.hash, 30) }}</span></template>
        </el-table-column>
        <el-table-column label="Merkle 根" min-width="220">
          <template #default="{ row }"><span class="mono">{{ shortHash(row.merkleRoot, 30) }}</span></template>
        </el-table-column>
        <el-table-column prop="txCount" label="交易数" width="80" />
        <el-table-column label="前序链接" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="row.prevOk ? 'success' : 'danger'" effect="plain">
              {{ row.prevOk ? '正常' : '断裂' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="page-card">
      <div class="page-head">
        <h3 class="sec-title">区块列表</h3>
        <span class="muted">共 {{ total }} 个区块</span>
      </div>
      <el-table v-loading="loading" :data="blocks" stripe @row-click="(row) => $router.push(`/explorer/block/${row.height}`)">
        <el-table-column prop="height" label="高度" width="90">
          <template #default="{ row }"><b class="height">#{{ row.height }}</b></template>
        </el-table-column>
        <el-table-column label="区块哈希" min-width="240">
          <template #default="{ row }"><span class="mono hash">{{ shortHash(row.hash, 34) }}</span></template>
        </el-table-column>
        <el-table-column label="前序哈希" min-width="240">
          <template #default="{ row }"><span class="mono muted">{{ shortHash(row.prevHash, 34) }}</span></template>
        </el-table-column>
        <el-table-column prop="txCount" label="交易" width="80" />
        <el-table-column prop="validator" label="校验方" width="180" show-overflow-tooltip />
        <el-table-column label="出块时间" width="160">
          <template #default="{ row }">{{ fmtTime(row.createdAt) }}</template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          :page-size="size"
          :total="total"
          layout="prev, pager, next, total"
          @current-change="loadBlocks"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { fmtTime, shortHash } from '../constants'

const summary = ref(null)
const verify = ref(null)
const blocks = ref([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const loading = ref(false)
const verifying = ref(false)

async function loadSummary() {
  summary.value = await api.explorerSummary()
}

async function loadBlocks() {
  loading.value = true
  try {
    const res = await api.blocks({ page: page.value, size: size.value })
    blocks.value = res.items
    total.value = res.total
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

async function runVerify(silent = false) {
  verifying.value = true
  try {
    verify.value = await api.verifyChain()
    if (!silent) {
      if (verify.value.valid) ElMessage.success('校验通过，链上数据完整')
      else ElMessage.error(`区块 #${verify.value.brokenAt} 校验异常`)
    }
    await loadSummary()
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    verifying.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadSummary(), loadBlocks()])
  await runVerify(true)
})
</script>

<style scoped>
.explorer { display: grid; gap: 16px; }
.cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat-card { background: #fff; border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 4px 20px rgba(20, 83, 140, 0.07); }
.label { font-size: 13px; color: #7b8ea1; }
.value { font-size: 24px; font-weight: 700; color: var(--brand-dark); }
.value.ok { color: #137a3b; }
.value.bad { color: #b42318; }

.verify-card { display: grid; gap: 14px; }
.v-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; }
.sec-title { margin: 0 0 6px; font-size: 16px; color: var(--brand-dark); }
.v-head .muted { margin: 0; line-height: 1.6; }
.v-table { border: 1px solid var(--line); border-radius: 8px; }

.page-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.height { color: var(--brand); }
.hash { color: #3d5568; }
.pager { display: flex; justify-content: flex-end; margin-top: 14px; }
:deep(.el-table__row) { cursor: pointer; }

@media (max-width: 1100px) {
  .cards { grid-template-columns: repeat(2, 1fr); }
}
</style>
