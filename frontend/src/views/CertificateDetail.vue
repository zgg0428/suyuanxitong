<template>
  <div v-loading="loading" class="cert-detail">
    <template v-if="data">
      <div class="page-head">
        <div>
          <h2 class="page-title">证书详情</h2>
          <span class="muted">证书指纹由关键字段计算，任何字段被改动都会导致验真失败</span>
        </div>
        <div class="actions">
          <el-button @click="$router.push('/certificates')">返回列表</el-button>
          <el-button
            v-if="auth.canReview && data.certificate.status === 'active'"
            type="danger"
            plain
            @click="revoke"
          >
            撤销证书
          </el-button>
        </div>
      </div>

      <div class="cert-paper">
        <div class="paper-head">
          <div class="paper-brand">
            <el-icon :size="26"><Medal /></el-icon>
            <div>
              <div class="paper-title">产品认证证书</div>
              <div class="paper-sub">PRODUCT CERTIFICATION</div>
            </div>
          </div>
          <div class="paper-seal" :class="data.certificate.status">
            {{ certStatusMeta(data.certificate.status).label }}
          </div>
        </div>

        <div class="paper-body">
          <div class="paper-type">{{ data.certificate.certTypeLabel }}</div>
          <div class="paper-certno mono">证书编号：{{ data.certificate.certNo }}</div>

          <div class="paper-fields">
            <div class="pf"><span class="pf-k">申请企业</span><span class="pf-v">{{ data.certificate.applicant }}</span></div>
            <div class="pf"><span class="pf-k">发证机构</span><span class="pf-v">{{ data.certificate.issuer }}</span></div>
            <div class="pf"><span class="pf-k">认证标准</span><span class="pf-v">{{ data.certificate.standard || '—' }}</span></div>
            <div class="pf">
              <span class="pf-k">有效期</span>
              <span class="pf-v">{{ fmtDate(data.certificate.validFrom) }} 至 {{ fmtDate(data.certificate.validTo) }}</span>
            </div>
            <div class="pf">
              <span class="pf-k">认证产品</span>
              <span class="pf-v">
                <router-link v-if="data.product" :to="`/products/${data.product.id}`" class="link">
                  {{ data.product.name }}
                </router-link>
                <span class="mono">（{{ data.certificate.productCode }}）</span>
              </span>
            </div>
            <div class="pf"><span class="pf-k">审核人</span><span class="pf-v">{{ data.certificate.reviewer || '—' }}</span></div>
          </div>

          <div class="paper-hash">
            <span class="muted">存证指纹（SHA-256）</span>
            <div class="mono">{{ data.certificate.certHash || '尚未签发' }}</div>
          </div>
        </div>

        <div class="paper-foot">
          <span>发证时间：{{ fmtTime(data.certificate.reviewedAt) }}</span>
          <span>审核意见：{{ data.certificate.reviewRemark || '—' }}</span>
        </div>
      </div>

      <div class="grid">
        <div class="page-card">
          <h3 class="sec-title">验真结果</h3>
          <div :class="data.attestation.valid ? 'badge-valid' : 'badge-invalid'">
            <el-icon><component :is="data.attestation.valid ? 'CircleCheckFilled' : 'WarningFilled'" /></el-icon>
            {{ data.attestation.valid ? '证书真实有效，存证校验通过' : '证书验真未通过' }}
          </div>
          <div class="checks">
            <div v-for="ck in checks" :key="ck.label" class="check-row">
              <el-icon :size="17" :color="ck.ok ? '#1a7f45' : '#c0392b'">
                <component :is="ck.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" />
              </el-icon>
              <span>{{ ck.label }}</span>
              <span class="mono check-value">{{ ck.value }}</span>
            </div>
          </div>
          <div v-if="data.attestation.reasons.length" class="reasons">
            <el-alert type="warning" :closable="false" show-icon>
              <template #title>
                <span v-for="(r, i) in data.attestation.reasons" :key="i">{{ r }}<br /></span>
              </template>
            </el-alert>
          </div>
        </div>

        <div class="page-card">
          <h3 class="sec-title">链上存证记录</h3>
          <el-empty v-if="!data.txs.length" description="尚未上链" :image-size="70" />
          <div v-for="tx in data.txs" :key="tx.txId" class="tx-row">
            <el-tag size="small" :type="txTypeColor(tx.type)" effect="dark">{{ txTypeLabel(tx.type) }}</el-tag>
            <div class="tx-main">
              <router-link :to="`/explorer/tx/${tx.txId}`" class="mono link">{{ shortHash(tx.txId, 26) }}</router-link>
              <div class="muted">区块 #{{ tx.blockHeight }} · {{ fmtTime(tx.createdAt) }} · 签名方 {{ tx.signer }}</div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import {
  certStatusMeta,
  fmtDate,
  fmtTime,
  shortHash,
  txTypeColor,
  txTypeLabel,
} from '../constants'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const loading = ref(true)
const data = ref(null)

const checks = computed(() => {
  if (!data.value) return []
  const a = data.value.attestation
  return [
    { label: '证书内容指纹一致', ok: a.hashMatch, value: shortHash(a.expectedHash, 16) },
    { label: '链上存证记录存在', ok: a.chainFound, value: a.issueTxId ? shortHash(a.issueTxId, 16) : '未找到' },
    { label: '链上指纹与发证一致', ok: a.chainHashMatch, value: shortHash(a.chainHash, 16) },
    { label: '存证交易载荷未被篡改', ok: a.payloadIntact, value: a.payloadIntact ? '哈希一致' : '哈希不一致' },
    { label: '证书在有效期内', ok: !a.expired && !a.notStarted, value: a.expired ? '已过期' : '有效期内' },
  ]
})

async function load() {
  loading.value = true
  try {
    data.value = await api.cert(route.params.id)
  } catch (err) {
    ElMessage.error(err.message)
    router.replace('/certificates')
  } finally {
    loading.value = false
  }
}

async function revoke() {
  try {
    const { value } = await ElMessageBox.prompt('请输入撤销原因，撤销记录会写入区块链', '撤销证书', {
      inputPlaceholder: '如 企业未通过年度复审',
      inputValidator: (v) => (v && v.trim() ? true : '请填写撤销原因'),
    })
    await api.revokeCert(data.value.certificate.id, { reason: value.trim() })
    ElMessage.success('证书已撤销并上链')
    await load()
  } catch (err) {
    if (err !== 'cancel' && err?.message) ElMessage.error(err.message)
  }
}

onMounted(load)
</script>

<style scoped>
.cert-detail { display: grid; gap: 16px; }
.actions { display: flex; gap: 10px; }

.cert-paper {
  background: #fff;
  border-radius: 14px;
  border: 1px solid #ecd9a4;
  box-shadow: 0 12px 34px rgba(201, 162, 39, 0.12);
  overflow: hidden;
}
.paper-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 22px 28px;
  background: linear-gradient(120deg, #fdf8ea 0%, #fffdf7 100%);
  border-bottom: 1px solid #f2e6c6;
}
.paper-brand { display: flex; align-items: center; gap: 12px; color: #a9821c; }
.paper-title { font-size: 20px; font-weight: 700; letter-spacing: 3px; color: #8a6a12; }
.paper-sub { font-size: 10px; letter-spacing: 2px; color: #bfa25a; }
.paper-seal {
  border: 2px solid #c0392b;
  color: #c0392b;
  border-radius: 10px;
  padding: 6px 14px;
  font-weight: 700;
  transform: rotate(-8deg);
  letter-spacing: 2px;
  font-size: 14px;
}
.paper-seal.active { border-color: #1a7f45; color: #1a7f45; }
.paper-seal.pending { border-color: #b8860b; color: #b8860b; }
.paper-seal.rejected, .paper-seal.revoked { border-color: #c0392b; color: #c0392b; }

.paper-body { padding: 24px 28px; }
.paper-type { font-size: 26px; font-weight: 700; color: var(--brand-dark); letter-spacing: 2px; }
.paper-certno { color: #8a6a12; margin-top: 8px; }
.paper-fields { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px 30px; margin-top: 22px; }
.pf { display: flex; gap: 10px; font-size: 14px; padding-bottom: 8px; border-bottom: 1px dashed #eee3c8; }
.pf-k { color: #9aa9b8; width: 76px; flex-shrink: 0; }
.pf-v { color: var(--ink); }
.paper-hash { margin-top: 20px; background: #faf7ee; border-radius: 8px; padding: 12px; }
.paper-hash .mono { margin-top: 4px; color: #6b5c33; }
.paper-foot {
  display: flex;
  gap: 28px;
  padding: 14px 28px;
  background: #fcfaf4;
  border-top: 1px solid #f2e6c6;
  font-size: 12px;
  color: #98895f;
  flex-wrap: wrap;
}

.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.sec-title { margin: 0 0 14px; font-size: 16px; color: var(--brand-dark); }
.checks { display: grid; gap: 10px; margin-top: 16px; }
.check-row { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.check-value { margin-left: auto; color: #5b7186; }
.reasons { margin-top: 14px; }

.tx-row { display: flex; gap: 10px; align-items: flex-start; padding: 10px 0; border-bottom: 1px dashed var(--line); }
.tx-row:last-child { border-bottom: none; }
.tx-main { min-width: 0; }
.link { color: var(--brand); }
.link:hover { text-decoration: underline; }
</style>
