<template>
  <div class="page-card">
    <div class="page-head">
      <div>
        <h2 class="page-title">认证管理</h2>
        <span class="muted">
          企业提交申请 → 认证机构审核签发（证书指纹上链）→ 公众可验真
        </span>
      </div>
      <div class="actions">
        <el-select v-model="statusFilter" placeholder="全部状态" clearable style="width: 140px" @change="load">
          <el-option label="待审核" value="pending" />
          <el-option label="已生效" value="active" />
          <el-option label="已驳回" value="rejected" />
          <el-option label="已撤销" value="revoked" />
        </el-select>
        <el-button @click="load">刷新</el-button>
        <el-button v-if="auth.canManageProduct" type="primary" @click="applyVisible = true">
          <el-icon><Plus /></el-icon>申请认证
        </el-button>
      </div>
    </div>

    <el-table v-loading="loading" :data="items" stripe>
      <el-table-column prop="certNo" label="证书编号" width="170">
        <template #default="{ row }"><span class="mono">{{ row.certNo }}</span></template>
      </el-table-column>
      <el-table-column label="产品" min-width="200">
        <template #default="{ row }">
          <div>{{ productName(row.productCode) }}</div>
          <div class="mono sub">{{ row.productCode }}</div>
        </template>
      </el-table-column>
      <el-table-column prop="certTypeLabel" label="认证类型" width="150" />
      <el-table-column prop="standard" label="认证标准" min-width="200" show-overflow-tooltip />
      <el-table-column prop="applicant" label="申请企业" min-width="190" show-overflow-tooltip />
      <el-table-column label="有效期" width="210">
        <template #default="{ row }">{{ fmtDate(row.validFrom) }} ~ {{ fmtDate(row.validTo) }}</template>
      </el-table-column>
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag size="small" :type="certStatusMeta(row.status).type">{{ certStatusMeta(row.status).label }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="$router.push(`/certificates/${row.id}`)">详情</el-button>
          <el-button
            v-if="auth.canReview && row.status === 'pending'"
            link
            type="success"
            @click="openReview(row)"
          >
            审核
          </el-button>
          <el-button
            v-if="auth.canReview && row.status === 'active'"
            link
            type="danger"
            @click="revoke(row)"
          >
            撤销
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <CertApplyDialog v-model="applyVisible" :products="products" @success="load" />

    <el-dialog v-model="reviewVisible" title="证书审核" width="560px">
      <div v-if="current" class="review-info">
        <div class="ri-row"><span class="ri-k">证书编号</span><span class="mono">{{ current.certNo }}</span></div>
        <div class="ri-row"><span class="ri-k">产品</span><span>{{ productName(current.productCode) }}</span></div>
        <div class="ri-row"><span class="ri-k">认证类型</span><span>{{ current.certTypeLabel }}</span></div>
        <div class="ri-row"><span class="ri-k">认证标准</span><span>{{ current.standard || '—' }}</span></div>
        <div class="ri-row"><span class="ri-k">申请企业</span><span>{{ current.applicant }}</span></div>
        <div class="ri-row"><span class="ri-k">备注</span><span>{{ current.remark || '—' }}</span></div>
      </div>
      <el-form label-width="90px" class="review-form">
        <el-form-item label="审核结论">
          <el-radio-group v-model="reviewForm.approve">
            <el-radio :value="true">通过并签发</el-radio>
            <el-radio :value="false">驳回</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="reviewForm.approve" label="证书有效期">
          <el-date-picker
            v-model="reviewForm.range"
            type="daterange"
            value-format="x"
            start-placeholder="生效日期"
            end-placeholder="到期日期"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="审核意见">
          <el-input v-model="reviewForm.reviewRemark" type="textarea" :rows="2" placeholder="填写审核意见" />
        </el-form-item>
      </el-form>
      <el-alert
        v-if="reviewForm.approve"
        type="info"
        :closable="false"
        show-icon
        title="通过后系统会计算证书指纹，并把指纹写入新区块完成链上存证"
      />
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewing" @click="submitReview">提交审核</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import { certStatusMeta, fmtDate } from '../constants'
import CertApplyDialog from '../components/CertApplyDialog.vue'

const auth = useAuthStore()
const items = ref([])
const products = ref([])
const loading = ref(false)
const statusFilter = ref('')
const applyVisible = ref(false)
const reviewVisible = ref(false)
const reviewing = ref(false)
const current = ref(null)

const reviewForm = reactive({ approve: true, reviewRemark: '', range: [] })

function productName(code) {
  return products.value.find((p) => p.code === code)?.name || code || '—'
}

async function load() {
  loading.value = true
  try {
    const [certRes, prodRes] = await Promise.all([
      api.certs({ status: statusFilter.value || undefined }),
      api.products(),
    ])
    items.value = certRes.items
    products.value = prodRes.items
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    loading.value = false
  }
}

function openReview(row) {
  current.value = row
  reviewForm.approve = true
  reviewForm.reviewRemark = ''
  const start = row.validFrom || Date.now()
  const end = row.validTo || start + 365 * 86400000
  reviewForm.range = [String(start), String(end)]
  reviewVisible.value = true
}

async function submitReview() {
  reviewing.value = true
  try {
    const payload = { approve: reviewForm.approve, reviewRemark: reviewForm.reviewRemark }
    if (reviewForm.approve && reviewForm.range?.length === 2) {
      payload.validFrom = Number(reviewForm.range[0])
      payload.validTo = Number(reviewForm.range[1])
    }
    await api.reviewCert(current.value.id, payload)
    ElMessage.success(reviewForm.approve ? '已签发，证书指纹已上链' : '已驳回该申请')
    reviewVisible.value = false
    await load()
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    reviewing.value = false
  }
}

async function revoke(row) {
  try {
    const { value } = await ElMessageBox.prompt(
      `请输入撤销「${row.certNo}」的原因，撤销记录同样会写入区块链`,
      '撤销证书',
      { inputPlaceholder: '如 企业未通过年度复审', inputValidator: (v) => (v && v.trim() ? true : '请填写撤销原因') }
    )
    await api.revokeCert(row.id, { reason: value.trim() })
    ElMessage.success('证书已撤销并上链留痕')
    await load()
  } catch (err) {
    if (err !== 'cancel' && err?.message) ElMessage.error(err.message)
  }
}

onMounted(load)
</script>

<style scoped>
.actions { display: flex; gap: 10px; }
.sub { color: #93a6b8; font-size: 11px; }
.review-info { background: #f7fafd; border-radius: 8px; padding: 14px; margin-bottom: 16px; display: grid; gap: 8px; }
.ri-row { display: flex; font-size: 13px; gap: 12px; }
.ri-k { width: 76px; color: #7b8ea1; flex-shrink: 0; }
.review-form { margin-bottom: 4px; }
</style>
