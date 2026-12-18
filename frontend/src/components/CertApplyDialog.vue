<template>
  <el-dialog
    :model-value="modelValue"
    title="申请认证"
    width="540px"
    @update:model-value="(v) => emit('update:modelValue', v)"
    @open="onOpen"
  >
    <el-form :model="form" label-width="90px">
      <el-form-item label="选择产品" required>
        <el-select v-model="form.productId" filterable placeholder="请选择要申请认证的产品" style="width: 100%">
          <el-option v-for="p in products" :key="p.id" :label="`${p.name}（${p.code}）`" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="认证类型" required>
        <el-select v-model="form.certType" placeholder="请选择认证类型" style="width: 100%">
          <el-option v-for="(label, key) in CERT_TYPES" :key="key" :label="label" :value="key" />
        </el-select>
      </el-form-item>
      <el-form-item label="认证标准">
        <el-input v-model="form.standard" placeholder="如 GB/T 19630-2019 有机产品" />
      </el-form-item>
      <el-form-item label="申请有效期">
        <el-date-picker
          v-model="range"
          type="daterange"
          value-format="x"
          start-placeholder="生效日期"
          end-placeholder="到期日期"
          style="width: 100%"
        />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="补充说明材料提交情况" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submit">提交申请</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { api } from '../api'
import { CERT_TYPES } from '../constants'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  products: { type: Array, default: () => [] },
  presetProductId: { type: [Number, String], default: null },
})
const emit = defineEmits(['update:modelValue', 'success'])

const form = reactive({ productId: null, certType: '', standard: '', remark: '' })
const range = ref([])
const submitting = ref(false)

const yearStart = computed(() => {
  const d = new Date()
  return d.getTime()
})

function onOpen() {
  form.productId = props.presetProductId ? Number(props.presetProductId) : null
  form.certType = ''
  form.standard = ''
  form.remark = ''
  const start = yearStart.value
  range.value = [String(start), String(start + 365 * 86400000)]
}

async function submit() {
  if (!form.productId) {
    ElMessage.warning('请选择产品')
    return
  }
  if (!form.certType) {
    ElMessage.warning('请选择认证类型')
    return
  }
  submitting.value = true
  try {
    const payload = {
      productId: form.productId,
      certType: form.certType,
      standard: form.standard,
      remark: form.remark,
    }
    if (range.value?.length === 2) {
      payload.validFrom = Number(range.value[0])
      payload.validTo = Number(range.value[1])
    }
    await api.applyCert(payload)
    ElMessage.success('申请已提交，等待认证机构审核')
    emit('update:modelValue', false)
    emit('success')
  } catch (err) {
    ElMessage.error(err.message)
  } finally {
    submitting.value = false
  }
}
</script>
