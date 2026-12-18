<template>
  <div class="page-card register">
    <div class="page-head">
      <div>
        <h2 class="page-title">产品溯源登记</h2>
        <span class="muted">登记后系统生成唯一溯源码，并把产品信息与首个溯源环节写入哈希链</span>
      </div>
      <el-button @click="$router.back()">返回</el-button>
    </div>

    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px" class="form">
      <el-form-item label="产品名称" prop="name">
        <el-input v-model="form.name" placeholder="如 海南妃子笑荔枝" maxlength="40" show-word-limit />
      </el-form-item>
      <el-form-item label="产品分类" prop="category">
        <el-select v-model="form.category" placeholder="选择分类" style="width: 100%">
          <el-option v-for="c in CATEGORIES" :key="c" :label="c" :value="c" />
        </el-select>
      </el-form-item>
      <el-form-item label="品牌">
        <el-input v-model="form.brand" placeholder="如 优品鲜" />
      </el-form-item>
      <el-form-item label="产地" prop="origin">
        <el-input v-model="form.origin" placeholder="如 海南省海口市琼山区" />
      </el-form-item>
      <el-form-item label="规格">
        <el-input v-model="form.spec" placeholder="如 2.5kg/箱" />
      </el-form-item>
      <el-form-item label="生产批次">
        <el-input v-model="form.batch" placeholder="如 LZ-2026-0612" />
      </el-form-item>
      <el-form-item label="生产企业" prop="enterprise">
        <el-input v-model="form.enterprise" />
      </el-form-item>
      <el-form-item label="首次环节时间">
        <el-date-picker
          v-model="form.occurredAt"
          type="datetime"
          placeholder="默认当前时间"
          value-format="x"
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="产品简介">
        <el-input v-model="form.description" type="textarea" :rows="3" placeholder="简要描述产品特点、生产管理方式等" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="submitting" @click="submit">提交登记并上链</el-button>
        <el-button @click="reset">重置</el-button>
      </el-form-item>
    </el-form>

    <div class="hint">
      <el-icon><InfoFilled /></el-icon>
      <span>登记会在同一区块内写入「产品登记」与「产品入库」两笔交易，形成可校验的 Merkle 根。</span>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { useAuthStore } from '../stores/auth'
import { CATEGORIES } from '../constants'

const router = useRouter()
const auth = useAuthStore()
const formRef = ref(null)
const submitting = ref(false)

const form = reactive({
  name: '',
  category: '生鲜水果',
  brand: '',
  origin: '',
  spec: '',
  batch: '',
  enterprise: auth.user?.org || '',
  occurredAt: '',
  description: '',
})

const rules = {
  name: [{ required: true, message: '请填写产品名称', trigger: 'blur' }],
  category: [{ required: true, message: '请选择产品分类', trigger: 'change' }],
  origin: [{ required: true, message: '请填写产品产地', trigger: 'blur' }],
  enterprise: [{ required: true, message: '请填写生产企业', trigger: 'blur' }],
}

function reset() {
  formRef.value?.resetFields()
  form.occurredAt = ''
}

async function submit() {
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  submitting.value = true
  try {
    const payload = { ...form }
    if (payload.occurredAt) payload.occurredAt = Number(payload.occurredAt)
    else delete payload.occurredAt
    const res = await api.createProduct(payload)
    ElMessage.success(`登记成功，溯源码 ${res.product.code}`)
    router.push(`/products/${res.product.id}`)
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.register { max-width: 860px; }
.form { margin-top: 8px; max-width: 640px; }
.hint { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #7b8ea1; background: #f7fafd; padding: 12px 14px; border-radius: 8px; }
</style>
