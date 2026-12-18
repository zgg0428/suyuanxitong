<template>
  <div class="timeline">
    <el-empty v-if="!events || !events.length" description="暂无溯源记录" :image-size="80" />
    <div v-for="(e, i) in events" :key="e.id || i" class="item">
      <div class="rail">
        <span class="dot" :style="{ background: meta(e.eventType).color }">{{ meta(e.eventType).icon }}</span>
        <span v-if="i < events.length - 1" class="line" />
      </div>
      <div class="body">
        <div class="row">
          <span class="title">{{ e.title }}</span>
          <span class="type" :style="{ color: meta(e.eventType).color, borderColor: meta(e.eventType).color + '55' }">
            {{ meta(e.eventType).label }}
          </span>
          <span class="time">{{ fmtTime(e.occurredAt) }}</span>
        </div>
        <div class="meta">
          <span v-if="e.org">{{ e.org }}</span>
          <span v-if="e.location">· {{ e.location }}</span>
          <span v-if="e.operator">· 操作人 {{ e.operator }}</span>
        </div>
        <p v-if="e.detail" class="detail">{{ e.detail }}</p>
        <div v-if="e.txId" class="tx">
          <span class="tx-label">链上存证</span>
          <router-link v-if="auth.isLoggedIn" :to="`/explorer/tx/${e.txId}`" class="mono tx-link">
            {{ shortHash(e.txId, 20) }}
          </router-link>
          <span v-else class="mono">{{ shortHash(e.txId, 20) }}</span>
          <el-tag v-if="e.blockHeight != null" size="small" effect="plain" type="info">区块 #{{ e.blockHeight }}</el-tag>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useAuthStore } from '../stores/auth'
import { eventMeta, fmtTime, shortHash } from '../constants'

defineProps({
  events: { type: Array, default: () => [] },
})

const auth = useAuthStore()
const meta = eventMeta
</script>

<style scoped>
.item { display: flex; gap: 14px; }
.rail { display: flex; flex-direction: column; align-items: center; width: 30px; }
.dot {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #fff;
  flex-shrink: 0;
  box-shadow: 0 0 0 4px rgba(20, 83, 140, 0.06);
}
.line { flex: 1; width: 2px; background: #e4ecf5; margin: 4px 0; }
.body { padding-bottom: 22px; flex: 1; min-width: 0; }
.row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.title { font-weight: 600; font-size: 15px; color: var(--ink); }
.type { font-size: 12px; border: 1px solid; border-radius: 4px; padding: 1px 6px; }
.time { margin-left: auto; font-size: 12px; color: #8fa3b8; }
.meta { font-size: 13px; color: #6b8095; margin-top: 4px; }
.detail { font-size: 13px; color: #40566b; line-height: 1.7; margin: 8px 0 0; background: #f7fafd; padding: 8px 12px; border-radius: 6px; }
.tx { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 12px; flex-wrap: wrap; }
.tx-label { color: #8fa3b8; }
.tx-link { color: var(--brand); }
.tx-link:hover { text-decoration: underline; }
</style>
