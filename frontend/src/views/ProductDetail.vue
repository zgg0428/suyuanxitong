<template>
  <div v-loading="loading" class="detail">
    <template v-if="data">
      <div class="page-card head">
        <div class="head-left">
          <div class="title-row">
            <h2>{{ data.product.name }}</h2>
            <el-tag effect="plain">{{ data.product.category || '未分类' }}</el-tag>
            <el-tag v-if="data.product.batch" type="info" effect="plain">批次 {{ data.product.batch }}</el-tag>
            <span :class="data.chainCheck.valid ? 'badge-valid' : 'badge-invalid'">
              <el-icon><component :is="data.chainCheck.valid ? 'CircleCheckFilled' : 'WarningFilled'" /></el-icon>
              {{ data.chainCheck.valid ? '链上存证校验通过' : '存证校验异常' }}
            </span>
          </div>
          <div class="kv info">
            <span class="k">溯源码</span><span class="v mono">{{ data.product.code }}</span>
            <span class="k">生产企业</span><span class="v">{{ data.product.enterprise || '—' }}</span>
            <span class="k">产地</span><span class="v">{{ data.product.origin || '—' }}</span>
            <span class="k">规格</span><span class="v">{{ data.product.spec || '—' }}</span>
            <span class="k">登记时间</span><span class="v">{{ fmtTime(data.product.createdAt) }}</span>
            <span class="k">登记交易</span>
            <span class="v">
              <router-link v-if="data.product.registerTxId" :to="`/explorer/tx/${data.product.registerTxId}`" class="mono link">
                {{ shortHash(data.product.registerTxId, 24) }}
              </router-link>
              <span v-else class="muted">—</span>
              <el-tag v-if="data.product.registerBlockHeight != null" size="small" effect="plain" type="info" class="ml">
                区块 #{{ data.product.registerBlockHeight }}
              </el-tag>
            </span>
          </div>
          <p v-if="data.product.description" class="desc">{{ data.product.description }}</p>
        </div>
        <div class="head-actions">
          <el-button v-if="auth.canManageProduct" type="primary" @click="openEvent">
            <el-icon><Plus /></el-icon>上报溯源事件
          </el-button>
          <el-button v-if="auth.canManageProduct" plain type="primary" @click="applyVisible = true">申请认证</el-button>
          <el-button plain @click="openPublic">公众查询页</el-button>
        </div>
      </div>

      <div class="grid">
        <div class="page-card">
          <div class="card-head">
            <h3 class="sec-title">认证证书（{{ data.certificates.length }}）</h3>
            <el-button link type="primary" @click="$router.push('/certificates')">认证管理</el-button>
          </div>
          <el-empty v-if="!data.certificates.length" description="暂无认证记录" :image-size="70" />
          <div v-for="c in data.certificates" :key="c.id" class="cert-row" @click="$router.push(`/certificates/${c.id}`)">
            <div class="cert-info">
              <div class="cert-top">
                <b>{{ c.certTypeLabel }}</b>
                <el-tag size="small" :type="certStatusMeta(c.status).type">{{ certStatusMeta(c.status).label }}</el-tag>
                <el-tag
                  v-if="certAttest(c.id) && ['active', 'revoked'].includes(c.status)"
                  size="small"
                  effect="plain"
                  :type="certAttest(c.id).valid ? 'success' : 'danger'"
                >
                  {{ certAttest(c.id).valid ? '验真通过' : '验真异常' }}
                </el-tag>
              </div>
              <div class="cert-sub mono">{{ c.certNo }}</div>
              <div class="cert-sub">{{ c.standard }} · {{ fmtDate(c.validFrom) }} ~ {{ fmtDate(c.validTo) }}</div>
            </div>
            <el-icon class="arrow"><ArrowRight /></el-icon>
          </div>
        </div>

        <div class="page-card">
          <h3 class="sec-title">链上存证</h3>
          <div class="chain-stats">
            <div class="cs"><span>{{ data.chainCheck.product.txCount }}</span><em>产品交易</em></div>
            <div class="cs"><span>{{ data.chainCheck.certificates.length }}</span><em>证书记录</em></div>
            <div class="cs"><span>{{ data.events.length }}</span><em>溯源环节</em></div>
          </div>
          <div class="chain-list">
            <div v-for="item in data.chainCheck.product.items" :key="item.txId" class="chain-item">
              <el-tag size="small" :type="item.ok ? 'success' : 'danger'" effect="dark">
                {{ item.ok ? '有效' : '异常' }}
              </el-tag>
              <router-link :to="`/explorer/tx/${item.txId}`" class="mono link">{{ shortHash(item.txId, 18) }}</router-link>
              <span class="muted">#{{ item.blockHeight }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="page-card">
        <div class="card-head">
          <h3 class="sec-title">全链路溯源记录</h3>
          <el-button link type="primary" @click="windowOpenPublic">复制给消费者</el-button>
        </div>
        <TraceTimeline :events="data.events" />
      </div>
    </template>

    <CertApplyDialog
      v-model="applyVisible"
      :products="data ? [data.product] : []"
      :preset-product-id="data?.product.id"
      @success="load"
    />

    <el-dialog v-model="eventVisible" title="上报溯源事件" width="560px">
      <el-form :model="eventForm" label-width="90px">
        <el-form-item label="溯源环节" required>
          <el-select v-model="eventForm.eventType" style="width: 100%">
            <el-option v-for="(m, key) in EVENT_TYPES" :key="key" :label="`${m.icon} ${m.label}`" :value="key" />
          </el-select>
        </el-form-item>
        <el-form-item label="事件标题" required>
          <el-input v-model="eventForm.title" placeholder="如 冷链发运（海口 → 广州）" />
        </el-form-item>
        <el-form-item label="执行单位">
          <el-input v-model="eventForm.org" />
        </el-form-item>
        <el-form-item label="地点">
          <el-input v-model="eventForm.location" />
        </el-form-item>
        <el-form-item label="操作人">
          <el-input v-model="eventForm.operator" />
        </el-form-item>
        <el-form-item label="发生时间">
          <el-date-picker
            v-model="eventForm.occurredAt"
            type="datetime"
            value-format="x"
            style="width: 100%"
            placeholder="默认当前时间"
          />
        </el-form-item>
        <el-form-item label="详细说明">
          <el-input v-model="eventForm.detail" type="textarea" :rows="3" placeholder="记录检测结果、温控数据等关键信息" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="eventVisible = false">取消</el-button>
        <el-button type="primary" :loading="eventSubmitting" @click="submitEvent">提交并上链</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import { EVENT_TYPES, certStatusMeta, fmtDate, fmtTime, shortHash } from '../constants'
import TraceTimeline from '../components/TraceTimeline.vue'
import CertApplyDialog from '../components/CertApplyDialog.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const loading = ref(true)
const data = ref(null)
const applyVisible = ref(false)
const eventVisible = ref(false)
const eventSubmitting = ref(false)
const eventForm = reactive({
  eventType: 'produce',
  title: '',
  org: '',
  location: '',
  operator: '',
  occurredAt: '',
  detail: '',
})

function certAttest(certId) {
  return data.value?.chainCheck.certificates.find((c) => c.certId === certId)?.attestation
}

async function load() {
  loading.value = true
  try {
    data.value = await api.product(route.params.id)
    if (!eventForm.org) eventForm.org = data.value.product.enterprise
    if (!eventForm.location) eventForm.location = data.value.product.origin
    if (!eventForm.operator) eventForm.operator = auth.user?.name || auth.user?.username
  } catch (err) {
    ElMessage.error(err.message)
    router.replace('/products')
  } finally {
    loading.value = false
  }
}

function openEvent() {
  eventForm.eventType = 'produce'
  eventForm.title = ''
  eventForm.detail = ''
  eventForm.occurredAt = ''
  eventForm.org = data.value.product.enterprise
  eventForm.location = data.value.product.origin
  eventForm.operator = auth.user?.name || auth.user?.username
  eventVisible.value = true
}

async function submitEvent() {
  if (!eventForm.title.trim()) {
    ElMessage.warning('请填写事件标题')
    return
  }
  eventSubmitting.value = true
  try {
    const payload = { ...eventForm }
    if (payload.occurredAt) payload.occurredAt = Number(payload.occurredAt)
    else delete payload.occurredAt
    await api.addEvent(data.value.product.id, payload)
    ElMessage.success('溯源事件已上链')
    eventVisible.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    eventSubmitting.value = false
  }
}

function openPublic() {
  window.open(`/query/${data.value.product.code}`, '_blank')
}

async function windowOpenPublic() {
  const url = `${window.location.origin}/query/${data.value.product.code}`
  try {
    await navigator.clipboard.writeText(url)
    ElMessage.success('公众查询链接已复制')
  } catch {
    ElMessage.info(url)
  }
}

onMounted(load)
</script>

<style scoped>
.detail { display: grid; gap: 16px; }
.head { display: flex; justify-content: space-between; gap: 24px; }
.title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.title-row h2 { margin: 0; color: var(--brand-dark); }
.info { margin-top: 16px; }
.desc { margin: 14px 0 0; color: #5b7186; font-size: 14px; line-height: 1.7; }
.head-actions { display: flex; flex-direction: column; gap: 10px; align-items: flex-end; }
.ml { margin-left: 8px; }
.link { color: var(--brand); }
.link:hover { text-decoration: underline; }

.grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; }
.card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.sec-title { margin: 0; font-size: 16px; color: var(--brand-dark); }

.cert-row { display: flex; align-items: center; justify-content: space-between; padding: 12px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 10px; cursor: pointer; }
.cert-row:hover { border-color: var(--brand-light); background: #f8fbfe; }
.cert-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cert-sub { font-size: 12px; color: #7b8ea1; margin-top: 4px; }
.arrow { color: #b9c9d8; }

.chain-stats { display: flex; gap: 10px; margin-bottom: 14px; }
.cs { flex: 1; background: #f4f8fc; border-radius: 10px; padding: 10px; text-align: center; }
.cs span { display: block; font-size: 20px; font-weight: 700; color: var(--brand); }
.cs em { font-style: normal; font-size: 12px; color: #7b8ea1; }
.chain-list { display: grid; gap: 8px; max-height: 190px; overflow: auto; }
.chain-item { display: flex; align-items: center; gap: 8px; font-size: 12px; }
</style>
