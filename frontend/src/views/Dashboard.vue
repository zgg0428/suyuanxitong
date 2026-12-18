<template>
  <div v-loading="loading" class="dash">
    <div class="cards">
      <div class="stat-card">
        <div class="icon blue"><el-icon :size="20"><Goods /></el-icon></div>
        <div>
          <div class="stat-value">{{ data.products || 0 }}</div>
          <div class="stat-label">溯源产品</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="icon cyan"><el-icon :size="20"><Position /></el-icon></div>
        <div>
          <div class="stat-value">{{ data.events || 0 }}</div>
          <div class="stat-label">溯源事件</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="icon gold"><el-icon :size="20"><Medal /></el-icon></div>
        <div>
          <div class="stat-value">{{ data.certificates?.active || 0 }}</div>
          <div class="stat-label">
            有效认证
            <el-tag v-if="data.certificates?.pending" size="small" type="warning" effect="plain" class="mini">
              {{ data.certificates.pending }} 待审
            </el-tag>
          </div>
        </div>
      </div>
      <div class="stat-card">
        <div class="icon green"><el-icon :size="20"><Coin /></el-icon></div>
        <div>
          <div class="stat-value">{{ data.blocks || 0 }}</div>
          <div class="stat-label">链上区块 · {{ data.transactions || 0 }} 笔交易</div>
        </div>
      </div>
    </div>

    <div class="chain-banner" :class="data.chainValid ? 'ok' : 'bad'">
      <div class="cb-left">
        <el-icon :size="22">
          <component :is="data.chainValid ? 'CircleCheckFilled' : 'WarningFilled'" />
        </el-icon>
        <div>
          <div class="cb-title">{{ data.chainValid ? '哈希链完整性校验通过' : `链路异常，首个异常区块 #${data.chainBrokenAt}` }}</div>
          <div class="cb-sub">系统实时重算每个区块的哈希与 Merkle 根，任何数据改动都会导致校验失败</div>
        </div>
      </div>
      <el-button :type="data.chainValid ? 'success' : 'danger'" plain size="small" @click="$router.push('/explorer')">
        前往区块浏览器
      </el-button>
    </div>

    <div class="charts">
      <div class="page-card">
        <h3 class="sec-title">近 7 天溯源事件</h3>
        <div ref="trendEl" class="chart" />
      </div>
      <div class="page-card">
        <h3 class="sec-title">认证类型分布</h3>
        <div ref="typeEl" class="chart" />
      </div>
    </div>

    <div class="bottom">
      <div class="page-card">
        <div class="card-head">
          <h3 class="sec-title">最新溯源动态</h3>
          <el-button text type="primary" @click="$router.push('/products')">全部产品</el-button>
        </div>
        <el-empty v-if="!data.recentEvents?.length" description="暂无溯源记录" :image-size="70" />
        <div v-for="e in data.recentEvents" :key="e.id" class="ev-row" @click="$router.push(`/products/${e.productId}`)">
          <span class="ev-icon" :style="{ background: eventMeta(e.eventType).color }">{{ eventMeta(e.eventType).icon }}</span>
          <div class="ev-main">
            <div class="ev-title">{{ e.title }}</div>
            <div class="ev-meta">{{ e.productName }} · {{ e.org || e.location || '—' }}</div>
          </div>
          <span class="ev-time">{{ fmtTime(e.occurredAt) }}</span>
        </div>
      </div>

      <div class="page-card">
        <div class="card-head">
          <h3 class="sec-title">最新区块</h3>
          <el-button text type="primary" @click="$router.push('/explorer')">查看全部</el-button>
        </div>
        <div v-for="b in data.recentBlocks" :key="b.height" class="block-row" @click="$router.push(`/explorer/block/${b.height}`)">
          <span class="block-no">#{{ b.height }}</span>
          <div class="block-main">
            <div class="mono block-hash">{{ shortHash(b.hash, 22) }}</div>
            <div class="muted">{{ b.txCount }} 笔交易 · {{ b.validator }}</div>
          </div>
          <span class="block-time">{{ fmtTime(b.createdAt) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import * as echarts from 'echarts'
import { api } from '../api'
import { eventMeta, fmtTime, shortHash } from '../constants'

const loading = ref(true)
const data = ref({})
const trendEl = ref(null)
const typeEl = ref(null)
let trendChart = null
let typeChart = null

function renderCharts() {
  if (trendEl.value) {
    trendChart = echarts.init(trendEl.value)
    trendChart.setOption({
      grid: { left: 36, right: 16, top: 20, bottom: 28 },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: (data.value.trend || []).map((t) => t.date.slice(5)),
        axisLine: { lineStyle: { color: '#d7e3ef' } },
        axisLabel: { color: '#7b8ea1' },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#eef3f9' } },
        axisLabel: { color: '#7b8ea1' },
      },
      series: [
        {
          type: 'line',
          smooth: true,
          symbolSize: 7,
          data: (data.value.trend || []).map((t) => t.count),
          itemStyle: { color: '#14538c' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(20,83,140,0.28)' },
              { offset: 1, color: 'rgba(20,83,140,0.02)' },
            ]),
          },
        },
      ],
    })
  }
  if (typeEl.value) {
    typeChart = echarts.init(typeEl.value)
    const items = data.value.certTypes || []
    typeChart.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, textStyle: { color: '#5b7186', fontSize: 12 } },
      color: ['#14538c', '#c9a227', '#2a9d8f', '#7b6bb5', '#d97706'],
      series: [
        {
          type: 'pie',
          radius: ['42%', '66%'],
          center: ['50%', '44%'],
          itemStyle: { borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          data: items.map((i) => ({ name: i.label, value: i.count })),
        },
      ],
    })
  }
}

function resize() {
  trendChart?.resize()
  typeChart?.resize()
}

onMounted(async () => {
  try {
    data.value = await api.dashboard()
    await nextTick()
    renderCharts()
    window.addEventListener('resize', resize)
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', resize)
  trendChart?.dispose()
  typeChart?.dispose()
})
</script>

<style scoped>
.dash { display: grid; gap: 18px; }
.cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.stat-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 4px 20px rgba(20, 83, 140, 0.07);
}
.icon { width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: #fff; }
.icon.blue { background: linear-gradient(135deg, #14538c, #2f7ab8); }
.icon.cyan { background: linear-gradient(135deg, #2a9d8f, #4ecdc4); }
.icon.gold { background: linear-gradient(135deg, #b8860b, #e0b84c); }
.icon.green { background: linear-gradient(135deg, #1a7f45, #4caf7d); }
.stat-value { font-size: 26px; font-weight: 700; color: var(--brand-dark); line-height: 1.1; }
.stat-label { font-size: 13px; color: #7b8ea1; display: flex; align-items: center; gap: 6px; }
.mini { transform: scale(0.85); transform-origin: left center; }

.chain-banner { display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; border-radius: 12px; }
.chain-banner.ok { background: linear-gradient(90deg, #e9f7ef, #f5fbf7); color: #137a3b; border: 1px solid #bfe6cf; }
.chain-banner.bad { background: #fdecec; color: #b42318; border: 1px solid #f5c2c0; }
.cb-left { display: flex; align-items: center; gap: 12px; }
.cb-title { font-weight: 600; }
.cb-sub { font-size: 12px; opacity: 0.75; margin-top: 2px; }

.charts { display: grid; grid-template-columns: 1.4fr 1fr; gap: 18px; }
.chart { height: 240px; }
.sec-title { margin: 0 0 12px; font-size: 16px; color: var(--brand-dark); }

.bottom { display: grid; grid-template-columns: 1.35fr 1fr; gap: 18px; }
.card-head { display: flex; align-items: center; justify-content: space-between; }

.ev-row { display: flex; align-items: center; gap: 12px; padding: 11px 6px; border-bottom: 1px dashed var(--line); cursor: pointer; }
.ev-row:last-child { border-bottom: none; }
.ev-row:hover { background: #f8fbfe; }
.ev-icon { width: 32px; height: 32px; border-radius: 50%; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 14px; flex-shrink: 0; }
.ev-main { flex: 1; min-width: 0; }
.ev-title { font-size: 14px; font-weight: 500; }
.ev-meta { font-size: 12px; color: #7b8ea1; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ev-time { font-size: 12px; color: #93a6b8; white-space: nowrap; }

.block-row { display: flex; align-items: center; gap: 12px; padding: 11px 6px; border-bottom: 1px dashed var(--line); cursor: pointer; }
.block-row:last-child { border-bottom: none; }
.block-row:hover { background: #f8fbfe; }
.block-no { font-weight: 700; color: var(--brand); font-size: 14px; }
.block-main { flex: 1; min-width: 0; }
.block-hash { color: #3d5568; }
.block-time { font-size: 12px; color: #93a6b8; white-space: nowrap; }

@media (max-width: 1100px) {
  .cards { grid-template-columns: repeat(2, 1fr); }
  .charts, .bottom { grid-template-columns: 1fr; }
}
</style>
