<template>
  <div class="pq">
    <header class="topbar">
      <div class="brand">
        <el-icon :size="22"><Stamp /></el-icon>
        <span>溯源认证系统</span>
        <em>公众查询</em>
      </div>
      <div class="top-actions">
        <el-button text class="admin-btn" @click="goAdmin">
          {{ auth.isLoggedIn ? '进入管理后台' : '管理端登录' }}
          <el-icon><Right /></el-icon>
        </el-button>
      </div>
    </header>

    <section class="hero">
      <h1>一码溯源 · 认证验真</h1>
      <p class="sub">输入产品溯源码或认证证书编号，核验产品全链路记录与证书链上存证指纹</p>
      <div class="search-box">
        <el-input
          v-model="keyword"
          size="large"
          clearable
          placeholder="溯源码（SR 开头）或 证书编号（SRC- 开头）"
          @keyup.enter="search()"
        >
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <el-button type="primary" size="large" :loading="loading" @click="search()">立即查询</el-button>
      </div>

      <div v-if="samples.length" class="samples">
        <span class="muted">示例溯源码：</span>
        <el-tag
          v-for="s in samples"
          :key="s.code"
          class="sample"
          effect="plain"
          round
          @click="search(s.code)"
        >
          {{ s.code }} · {{ s.name }}
        </el-tag>
      </div>

      <div v-if="stats" class="stats">
        <span>已存证产品 <b>{{ stats.products }}</b> 个</span>
        <span class="sep" />
        <span>有效认证 <b>{{ stats.certificates.active }}</b> 张</span>
        <span class="sep" />
        <span>链上区块 <b>{{ stats.blocks }}</b> 个</span>
      </div>
    </section>

    <main class="content">
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="err" />

      <!-- 产品溯源结果 -->
      <template v-if="result">
        <div class="page-card product-head">
          <div class="ph-left">
            <div class="ph-title">
              <h2>{{ result.product.name }}</h2>
              <el-tag v-if="result.product.category" effect="plain">{{ result.product.category }}</el-tag>
              <el-tag v-if="result.product.batch" type="info" effect="plain">批次 {{ result.product.batch }}</el-tag>
            </div>
            <div class="kv ph-kv">
              <span class="k">溯源码</span><span class="v mono">{{ result.product.code }}</span>
              <span class="k">生产企业</span><span class="v">{{ result.product.enterprise || '—' }}</span>
              <span class="k">产地</span><span class="v">{{ result.product.origin || '—' }}</span>
              <span class="k">规格</span><span class="v">{{ result.product.spec || '—' }}</span>
            </div>
            <p v-if="result.product.description" class="ph-desc">{{ result.product.description }}</p>
          </div>
          <div class="ph-right">
            <div :class="overallOk ? 'badge-valid' : 'badge-invalid'">
              <el-icon><component :is="overallOk ? 'CircleCheckFilled' : 'WarningFilled'" /></el-icon>
              {{ overallOk ? '溯源信息完整 · 存证校验通过' : '存证校验未通过' }}
            </div>
            <div class="ph-sub">
              <span>溯源环节 {{ result.events.length }}</span>
              <span v-if="activeCerts.length">· 有效认证 {{ activeCerts.length }}</span>
              <span v-if="result.chainCheck.product">· 交易 {{ result.chainCheck.product.txCount }} 笔</span>
            </div>
          </div>
        </div>

        <div class="grid">
          <div class="page-card">
            <h3 class="sec-title">认证证书</h3>
            <el-empty v-if="!result.certificates.length" description="暂未申请认证" :image-size="70" />
            <div v-for="c in result.certificates" :key="c.id" class="cert-row">
              <div class="cert-icon" :class="c.status">
                <el-icon :size="20"><Medal /></el-icon>
              </div>
              <div class="cert-main">
                <div class="cert-line">
                  <b>{{ c.certTypeLabel }}</b>
                  <el-tag size="small" :type="certStatusMeta(c.status).type">{{ certStatusMeta(c.status).label }}</el-tag>
                  <el-tag
                    v-if="certAttest(c.id) && ['active', 'revoked'].includes(c.status)"
                    size="small"
                    :type="certAttest(c.id).valid ? 'success' : 'danger'"
                    effect="plain"
                  >
                    {{ certAttest(c.id).valid ? '链上验真通过' : '链上验真异常' }}
                  </el-tag>
                </div>
                <div class="cert-meta">
                  <span class="mono">{{ c.certNo }}</span>
                  <span>{{ c.standard }}</span>
                </div>
                <div class="cert-meta muted">
                  <span>发证机构：{{ c.issuer }}</span>
                  <span>有效期：{{ fmtDate(c.validFrom) }} ~ {{ fmtDate(c.validTo) }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="page-card">
            <h3 class="sec-title">链上存证校验</h3>
            <div class="chain-summary">
              <div class="cs-item">
                <span class="cs-value">{{ result.chainCheck.product?.txCount || 0 }}</span>
                <span class="cs-label">产品存证交易</span>
              </div>
              <div class="cs-item">
                <span class="cs-value">{{ result.chainCheck.certificates.length }}</span>
                <span class="cs-label">证书存证记录</span>
              </div>
              <div class="cs-item">
                <span class="cs-value">{{ result.chainCheck.product?.items.filter((i) => i.blockHeight != null).length || 0 }}</span>
                <span class="cs-label">关联区块</span>
              </div>
            </div>
            <div class="chain-list">
              <div v-for="item in result.chainCheck.product?.items || []" :key="item.txId" class="chain-item">
                <el-tag size="small" :type="item.ok ? 'success' : 'danger'" effect="dark">
                  {{ item.ok ? '有效' : '异常' }}
                </el-tag>
                <span class="mono chain-tx">{{ shortHash(item.txId, 24) }}</span>
                <span class="muted">区块 #{{ item.blockHeight }}</span>
              </div>
            </div>
            <p class="muted tip">
              校验逻辑：对每笔存证交易重新计算 SHA-256 载荷哈希，再与链上记录的区块哈希、Merkle 根逐项比对。
            </p>
          </div>
        </div>

        <div class="page-card timeline-card">
          <h3 class="sec-title">全链路溯源记录</h3>
          <TraceTimeline :events="result.events" />
        </div>
      </template>

      <!-- 证书验真结果 -->
      <template v-if="certResult">
        <div class="page-card cert-hero" :class="certResult.attestation.valid ? 'ok' : 'bad'">
          <div class="ch-left">
            <div class="ch-brand"><el-icon :size="18"><Medal /></el-icon> 认证证书验真</div>
            <h2>{{ certResult.certificate.certTypeLabel }}</h2>
            <div class="ch-no mono">{{ certResult.certificate.certNo }}</div>
            <div class="ch-product">
              产品：{{ certResult.product?.name || '—' }}
              <span v-if="certResult.product?.code" class="mono">（{{ certResult.product.code }}）</span>
            </div>
          </div>
          <div class="ch-right">
            <el-icon :size="42" :color="certResult.attestation.valid ? '#1a7f45' : '#c0392b'">
              <component :is="certResult.attestation.valid ? 'CircleCheckFilled' : 'CircleCloseFilled'" />
            </el-icon>
            <span class="ch-verdict">{{ certResult.attestation.valid ? '证书真实有效' : '证书验真未通过' }}</span>
            <span class="muted">存证指纹 {{ shortHash(certResult.certificate.certHash, 16) }}</span>
          </div>
        </div>

        <div class="grid">
          <div class="page-card">
            <h3 class="sec-title">证书信息</h3>
            <div class="kv">
              <span class="k">证书编号</span><span class="v mono">{{ certResult.certificate.certNo }}</span>
              <span class="k">认证类型</span><span class="v">{{ certResult.certificate.certTypeLabel }}</span>
              <span class="k">认证标准</span><span class="v">{{ certResult.certificate.standard || '—' }}</span>
              <span class="k">申请企业</span><span class="v">{{ certResult.certificate.applicant || '—' }}</span>
              <span class="k">发证机构</span><span class="v">{{ certResult.certificate.issuer || '—' }}</span>
              <span class="k">有效期</span>
              <span class="v">{{ fmtDate(certResult.certificate.validFrom) }} ~ {{ fmtDate(certResult.certificate.validTo) }}</span>
              <span class="k">证书状态</span>
              <span class="v">
                <el-tag size="small" :type="certStatusMeta(certResult.certificate.status).type">
                  {{ certStatusMeta(certResult.certificate.status).label }}
                </el-tag>
              </span>
              <span class="k">备注</span><span class="v">{{ certResult.certificate.reviewRemark || certResult.certificate.remark || '—' }}</span>
            </div>
          </div>

          <div class="page-card">
            <h3 class="sec-title">验真明细</h3>
            <div class="check-list">
              <div v-for="ck in certChecks" :key="ck.label" class="check-row">
                <el-icon :size="18" :color="ck.ok ? '#1a7f45' : '#c0392b'">
                  <component :is="ck.ok ? 'CircleCheckFilled' : 'CircleCloseFilled'" />
                </el-icon>
                <span>{{ ck.label }}</span>
                <span class="mono check-value">{{ ck.value }}</span>
              </div>
            </div>
            <el-alert
              v-if="certResult.attestation.reasons.length"
              type="warning"
              :closable="false"
              show-icon
              class="reasons"
            >
              <template #title>
                <span v-for="(r, i) in certResult.attestation.reasons" :key="i">{{ r }}<br /></span>
              </template>
            </el-alert>
            <p class="muted tip">证书指纹由证书编号、产品码、认证类型、标准、企业、发证机构与有效期共同计算，任一字段被改动都会导致验真失败。</p>
          </div>
        </div>
      </template>

      <div v-if="!result && !certResult && !error" class="page-card guide">
        <h3 class="sec-title">如何验真？</h3>
        <div class="guide-grid">
          <div class="guide-item">
            <span class="gi-no">1</span>
            <b>找到溯源码</b>
            <p>产品包装上的二维码旁通常印有「SR」开头的溯源码，或「SRC-」开头的证书编号。</p>
          </div>
          <div class="guide-item">
            <span class="gi-no">2</span>
            <b>输入并查询</b>
            <p>在上方输入框粘贴编码，系统会汇总该产品的全部溯源环节与认证证书。</p>
          </div>
          <div class="guide-item">
            <span class="gi-no">3</span>
            <b>查看链上校验</b>
            <p>每笔记录均写入哈希链，页面会实时重算载荷哈希与区块哈希，确认数据未被篡改。</p>
          </div>
        </div>
      </div>
    </main>

    <footer class="foot">溯源认证系统 · 存证数据仅供演示 · 哈希算法 SHA-256</footer>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import { certStatusMeta, fmtDate, shortHash } from '../constants'
import TraceTimeline from '../components/TraceTimeline.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const keyword = ref('')
const loading = ref(false)
const error = ref('')
const result = ref(null)
const certResult = ref(null)
const samples = ref([])
const stats = ref(null)

const activeCerts = computed(() =>
  (result.value?.certificates || []).filter((c) => c.status === 'active')
)
const overallOk = computed(() => {
  if (!result.value) return false
  return !!result.value.chainCheck?.valid
})

function certAttest(certId) {
  const list = result.value?.chainCheck?.certificates || []
  return list.find((c) => c.certId === certId)?.attestation
}

const certChecks = computed(() => {
  if (!certResult.value) return []
  const a = certResult.value.attestation
  return [
    { label: '证书内容指纹一致', ok: a.hashMatch, value: shortHash(a.expectedHash, 16) },
    { label: '链上存证记录存在', ok: a.chainFound, value: a.issueTxId ? shortHash(a.issueTxId, 16) : '未找到' },
    { label: '链上指纹与发证一致', ok: a.chainHashMatch, value: shortHash(a.chainHash, 16) },
    { label: '存证交易载荷未被篡改', ok: a.payloadIntact, value: a.payloadIntact ? '哈希一致' : '哈希不一致' },
    { label: '证书在有效期内', ok: !a.expired && !a.notStarted, value: a.expired ? '已过期' : '有效期内' },
  ]
})

async function search(preset) {
  const kw = String(preset || keyword.value || '').trim()
  if (!kw) {
    error.value = '请输入溯源码或证书编号'
    return
  }
  keyword.value = kw
  loading.value = true
  error.value = ''
  result.value = null
  certResult.value = null
  try {
    if (/^SRC-/i.test(kw)) {
      certResult.value = await api.publicCert(kw.toUpperCase())
    } else {
      result.value = await api.publicTrace(kw.toUpperCase())
    }
    router.replace(`/query/${kw}`)
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

function goAdmin() {
  router.push(auth.isLoggedIn ? '/dashboard' : '/login')
}

onMounted(async () => {
  try {
    const [s, st] = await Promise.all([api.publicSamples(), api.publicStats()])
    samples.value = s.items
    stats.value = st
  } catch {
    /* 示例数据加载失败不影响查询 */
  }
  if (route.params.code) search(route.params.code)
})
</script>

<style scoped>
.pq { min-height: 100vh; background: linear-gradient(180deg, #0d3b66 0%, #14538c 320px, #f2f6fa 620px); }

.topbar { display: flex; align-items: center; justify-content: space-between; padding: 20px 6%; color: #fff; }
.brand { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; letter-spacing: 1px; }
.brand em { font-style: normal; font-size: 12px; font-weight: 400; border: 1px solid rgba(255, 255, 255, 0.4); padding: 2px 8px; border-radius: 999px; }
.admin-btn { color: #dbe9f7; }

.hero { text-align: center; color: #fff; padding: 26px 20px 34px; }
.hero h1 { font-size: 34px; margin: 0 0 12px; letter-spacing: 2px; }
.hero .sub { color: rgba(255, 255, 255, 0.75); margin: 0 0 28px; font-size: 15px; }
.search-box { display: flex; gap: 12px; max-width: 680px; margin: 0 auto; }
.search-box :deep(.el-input__wrapper) { border-radius: 10px; }
.samples { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }
.samples .muted { color: rgba(255, 255, 255, 0.6); }
.sample { cursor: pointer; background: rgba(255, 255, 255, 0.1); color: #fff; border-color: rgba(255, 255, 255, 0.35); }
.sample:hover { background: rgba(255, 255, 255, 0.22); }
.stats { margin-top: 22px; color: rgba(255, 255, 255, 0.72); font-size: 13px; display: flex; justify-content: center; gap: 14px; }
.stats b { color: #ffe08a; font-size: 16px; }
.sep { width: 1px; background: rgba(255, 255, 255, 0.3); }

.content { max-width: 1080px; margin: 0 auto; padding: 0 20px 40px; display: grid; gap: 18px; }
.err { margin-top: -4px; }

.product-head { display: flex; justify-content: space-between; gap: 24px; }
.ph-title { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ph-title h2 { margin: 0; color: var(--brand-dark); font-size: 22px; }
.ph-kv { margin-top: 16px; }
.ph-desc { margin: 14px 0 0; color: #5b7186; font-size: 14px; line-height: 1.7; }
.ph-right { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; justify-content: center; }
.ph-sub { color: #7b8ea1; font-size: 13px; }

.grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; }
.sec-title { margin: 0 0 16px; font-size: 16px; color: var(--brand-dark); }

.cert-row { display: flex; gap: 12px; padding: 12px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 10px; }
.cert-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; background: #fdf6e3; color: var(--accent); flex-shrink: 0; }
.cert-icon.revoked, .cert-icon.rejected { background: #fdecec; color: #c0392b; }
.cert-main { flex: 1; min-width: 0; }
.cert-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cert-meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: #5b7186; margin-top: 5px; }

.chain-summary { display: flex; gap: 10px; margin-bottom: 14px; }
.cs-item { flex: 1; background: #f4f8fc; border-radius: 10px; padding: 12px; text-align: center; }
.cs-value { display: block; font-size: 22px; font-weight: 700; color: var(--brand); }
.cs-label { font-size: 12px; color: #7b8ea1; }
.chain-list { display: grid; gap: 8px; max-height: 168px; overflow: auto; }
.chain-item { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.chain-tx { color: #3d5568; }
.tip { margin: 14px 0 0; line-height: 1.7; }

.timeline-card { margin-top: 0; }

.cert-hero { display: flex; justify-content: space-between; align-items: center; border-top: 4px solid var(--accent); }
.cert-hero.bad { border-top-color: #c0392b; }
.ch-brand { display: flex; align-items: center; gap: 6px; color: var(--accent); font-size: 13px; letter-spacing: 1px; }
.cert-hero h2 { margin: 10px 0 6px; color: var(--brand-dark); }
.ch-no { color: #5b7186; }
.ch-product { margin-top: 10px; font-size: 14px; color: #40566b; }
.ch-right { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.ch-verdict { font-size: 18px; font-weight: 700; color: var(--brand-dark); }

.check-list { display: grid; gap: 10px; }
.check-row { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.check-value { margin-left: auto; color: #5b7186; }
.reasons { margin-top: 14px; }

.guide-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.guide-item { background: #f7fafd; padding: 16px; border-radius: 10px; }
.gi-no { display: inline-flex; width: 22px; height: 22px; border-radius: 50%; background: var(--brand); color: #fff; align-items: center; justify-content: center; font-size: 12px; margin-bottom: 8px; }
.guide-item b { display: block; margin-bottom: 6px; color: var(--brand-dark); }
.guide-item p { margin: 0; font-size: 13px; color: #5b7186; line-height: 1.7; }

.foot { text-align: center; color: #93a6b8; font-size: 12px; padding: 0 0 28px; }

@media (max-width: 900px) {
  .grid, .guide-grid { grid-template-columns: 1fr; }
  .product-head { flex-direction: column; }
  .ph-right { align-items: flex-start; }
}
</style>
