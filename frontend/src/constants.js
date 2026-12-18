export const EVENT_TYPES = {
  produce: { label: '生产种植', icon: '🌱', color: '#16a34a' },
  process: { label: '加工包装', icon: '🏭', color: '#2563eb' },
  inspect: { label: '质量检测', icon: '🔬', color: '#7c3aed' },
  logistics: { label: '仓储物流', icon: '🚚', color: '#d97706' },
  shelf: { label: '上架销售', icon: '🛒', color: '#dc2626' },
}

export const CERT_TYPES = {
  organic: '有机产品认证',
  green: '绿色食品认证',
  gii: '地理标志认证',
  quality: '质量管理体系认证',
}

export const CERT_STATUS = {
  pending: { label: '待审核', type: 'warning' },
  active: { label: '已生效', type: 'success' },
  rejected: { label: '已驳回', type: 'info' },
  revoked: { label: '已撤销', type: 'danger' },
}

export const CATEGORIES = ['生鲜水果', '粮油米面', '茶叶', '肉禽蛋奶', '水产海鲜', '地方特产', '其他']

export const TX_TYPE_LABELS = {
  PRODUCT_REGISTER: '产品登记',
  TRACE_EVENT: '溯源事件',
  CERT_ISSUE: '证书签发',
  CERT_REVOKE: '证书撤销',
}

export const TX_TYPE_COLORS = {
  PRODUCT_REGISTER: 'primary',
  TRACE_EVENT: 'success',
  CERT_ISSUE: 'warning',
  CERT_REVOKE: 'danger',
}

export function txTypeLabel(type) {
  return TX_TYPE_LABELS[type] || type
}

export function txTypeColor(type) {
  return TX_TYPE_COLORS[type] || 'info'
}

export function eventMeta(type) {
  return EVENT_TYPES[type] || { label: type, icon: '📌', color: '#64748b' }
}

export function certStatusMeta(status) {
  return CERT_STATUS[status] || { label: status, type: 'info' }
}

export function fmtTime(ts) {
  if (!ts) return '—'
  const d = new Date(Number(ts))
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function fmtDate(ts) {
  if (!ts) return '—'
  const d = new Date(Number(ts))
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function shortHash(hash, size = 12) {
  if (!hash) return '—'
  return `${hash.slice(0, size)}…${hash.slice(-6)}`
}
