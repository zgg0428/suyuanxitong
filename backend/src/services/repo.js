import { db } from '../db.js'

const now = () => Date.now()

export function mapProduct(r) {
  if (!r) return null
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    category: r.category,
    brand: r.brand,
    origin: r.origin,
    spec: r.spec,
    enterprise: r.enterprise,
    description: r.description,
    batch: r.batch,
    createdBy: r.created_by,
    registerTxId: r.register_tx_id,
    registerBlockHeight: r.register_block_height,
    createdAt: r.created_at,
  }
}

export function mapEvent(r) {
  if (!r) return null
  return {
    id: r.id,
    productId: r.product_id,
    eventType: r.event_type,
    title: r.title,
    org: r.org,
    location: r.location,
    operator: r.operator,
    detail: r.detail,
    occurredAt: r.occurred_at,
    txId: r.tx_id,
    blockHeight: r.block_height,
    createdAt: r.created_at,
  }
}

export const CERT_STATUS = {
  pending: '待审核',
  active: '已生效',
  rejected: '已驳回',
  revoked: '已撤销',
}

export const CERT_TYPES = {
  organic: '有机产品认证',
  green: '绿色食品认证',
  gii: '地理标志认证',
  quality: '质量管理体系认证',
}

export function mapCert(r) {
  if (!r) return null
  return {
    id: r.id,
    certNo: r.cert_no,
    productId: r.product_id,
    productCode: r.product_code,
    certType: r.cert_type,
    certTypeLabel: CERT_TYPES[r.cert_type] || r.cert_type,
    standard: r.standard,
    applicant: r.applicant,
    issuer: r.issuer,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    status: r.status,
    statusLabel: CERT_STATUS[r.status] || r.status,
    certHash: r.cert_hash,
    remark: r.remark,
    reviewRemark: r.review_remark,
    reviewer: r.reviewer,
    reviewedAt: r.reviewed_at,
    txId: r.tx_id,
    blockHeight: r.block_height,
    createdBy: r.created_by,
    createdAt: r.created_at,
  }
}

/* ---------------- 产品 ---------------- */

export function listProducts({ keyword, createdBy } = {}) {
  let sql = 'SELECT * FROM products WHERE 1 = 1'
  const params = []
  if (keyword) {
    sql += ' AND (name LIKE ? OR code LIKE ? OR enterprise LIKE ? OR origin LIKE ?)'
    const like = `%${keyword}%`
    params.push(like, like, like, like)
  }
  if (createdBy) {
    sql += ' AND created_by = ?'
    params.push(createdBy)
  }
  sql += ' ORDER BY id DESC'
  return db.prepare(sql).all(...params).map(mapProduct)
}

export function getProductById(id) {
  return mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(id)))
}

export function getProductByCode(code) {
  return mapProduct(db.prepare('SELECT * FROM products WHERE code = ?').get(String(code).trim()))
}

export function nextProductCode() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const prefix = `SR${ymd}`
  const row = db
    .prepare('SELECT code FROM products WHERE code LIKE ? ORDER BY code DESC LIMIT 1')
    .get(`${prefix}%`)
  const seq = row ? Number(row.code.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

export function createProduct(data) {
  const code = data.code || nextProductCode()
  const info = db
    .prepare(
      'INSERT INTO products (code, name, category, brand, origin, spec, enterprise, description, batch, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      code,
      data.name,
      data.category || null,
      data.brand || null,
      data.origin || null,
      data.spec || null,
      data.enterprise || null,
      data.description || null,
      data.batch || null,
      data.createdBy || null,
      data.createdAt || now()
    )
  return getProductById(info.lastInsertRowid)
}

export function setProductRegisterTx(id, txId, height) {
  db.prepare('UPDATE products SET register_tx_id = ?, register_block_height = ? WHERE id = ?').run(
    txId,
    height,
    Number(id)
  )
}

/* ---------------- 溯源事件 ---------------- */

export function listEvents(productId) {
  return db
    .prepare('SELECT * FROM trace_events WHERE product_id = ? ORDER BY occurred_at ASC, id ASC')
    .all(Number(productId))
    .map(mapEvent)
}

export function createEvent(data) {
  const info = db
    .prepare(
      'INSERT INTO trace_events (product_id, event_type, title, org, location, operator, detail, occurred_at, tx_id, block_height, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      Number(data.productId),
      data.eventType,
      data.title,
      data.org || null,
      data.location || null,
      data.operator || null,
      data.detail || null,
      data.occurredAt || now(),
      data.txId || null,
      data.blockHeight ?? null,
      now()
    )
  return mapEvent(db.prepare('SELECT * FROM trace_events WHERE id = ?').get(info.lastInsertRowid))
}

export function setEventTx(id, txId, height) {
  db.prepare('UPDATE trace_events SET tx_id = ?, block_height = ? WHERE id = ?').run(txId, height, Number(id))
}

/* ---------------- 证书 ---------------- */

export function listCerts({ status, productId, createdBy } = {}) {
  let sql = 'SELECT * FROM certificates WHERE 1 = 1'
  const params = []
  if (status) {
    sql += ' AND status = ?'
    params.push(status)
  }
  if (productId) {
    sql += ' AND product_id = ?'
    params.push(Number(productId))
  }
  if (createdBy) {
    sql += ' AND created_by = ?'
    params.push(createdBy)
  }
  sql += ' ORDER BY id DESC'
  return db.prepare(sql).all(...params).map(mapCert)
}

export function getCertById(id) {
  return mapCert(db.prepare('SELECT * FROM certificates WHERE id = ?').get(Number(id)))
}

export function getCertByNo(certNo) {
  return mapCert(db.prepare('SELECT * FROM certificates WHERE cert_no = ?').get(String(certNo).trim()))
}

export function nextCertNo() {
  const year = new Date().getFullYear()
  const prefix = `SRC-${year}-`
  const row = db
    .prepare('SELECT cert_no FROM certificates WHERE cert_no LIKE ? ORDER BY cert_no DESC LIMIT 1')
    .get(`${prefix}%`)
  const seq = row ? Number(row.cert_no.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(seq).padStart(4, '0')}`
}

export function createCert(data) {
  const info = db
    .prepare(
      'INSERT INTO certificates (cert_no, product_id, product_code, cert_type, standard, applicant, issuer, valid_from, valid_to, status, remark, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .run(
      data.certNo || nextCertNo(),
      Number(data.productId),
      data.productCode || null,
      data.certType,
      data.standard || null,
      data.applicant || null,
      data.issuer || null,
      data.validFrom ?? null,
      data.validTo ?? null,
      data.status || 'pending',
      data.remark || null,
      data.createdBy || null,
      now()
    )
  return getCertById(info.lastInsertRowid)
}

/** 仅允许更新固定的几个字段，避免任意字段被覆盖 */
export function updateCert(id, patch) {
  const allowed = [
    'valid_from',
    'valid_to',
    'status',
    'cert_hash',
    'review_remark',
    'reviewer',
    'reviewed_at',
    'tx_id',
    'block_height',
    'issuer',
    'cert_no',
  ]
  const entries = Object.entries(patch).filter(([k]) => allowed.includes(k))
  if (!entries.length) return getCertById(id)
  const sql = `UPDATE certificates SET ${entries.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`
  db.prepare(sql).run(...entries.map(([, v]) => v), Number(id))
  return getCertById(id)
}

/* ---------------- 审计日志 ---------------- */

export function listLogs(limit = 100) {
  return db
    .prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?')
    .all(Number(limit))
    .map((r) => ({
      id: r.id,
      username: r.username,
      name: r.name,
      role: r.role,
      action: r.action,
      target: r.target,
      detail: r.detail,
      createdAt: r.created_at,
    }))
}

/* ---------------- 统计 ---------------- */

export function countProducts() {
  return db.prepare('SELECT COUNT(*) AS c FROM products').get().c
}

export function countEvents() {
  return db.prepare('SELECT COUNT(*) AS c FROM trace_events').get().c
}

export function countCertsByStatus() {
  const rows = db.prepare('SELECT status, COUNT(*) AS c FROM certificates GROUP BY status').all()
  const out = { pending: 0, active: 0, rejected: 0, revoked: 0 }
  for (const r of rows) out[r.status] = r.c
  out.total = Object.values(out).reduce((a, b) => a + b, 0)
  return out
}

export function countCertTypes() {
  const rows = db.prepare('SELECT cert_type, COUNT(*) AS c FROM certificates GROUP BY cert_type').all()
  return rows.map((r) => ({
    type: r.cert_type,
    label: CERT_TYPES[r.cert_type] || r.cert_type,
    count: r.c,
  }))
}

/** 最近的溯源事件（含产品名称），用于总览页 */
export function recentEventsWithProduct(limit = 8) {
  return db
    .prepare(
      `SELECT e.*, p.name AS product_name, p.code AS product_code
       FROM trace_events e JOIN products p ON p.id = e.product_id
       ORDER BY e.occurred_at DESC, e.id DESC LIMIT ?`
    )
    .all(Number(limit))
    .map((r) => ({ ...mapEvent(r), productName: r.product_name, productCode: r.product_code }))
}

/** 最近 n 天溯源事件数量趋势 */
export function eventTrend(days = 7) {
  const rows = db
    .prepare(
      `SELECT date(created_at / 1000, 'unixepoch', 'localtime') AS d, COUNT(*) AS c
       FROM trace_events
       GROUP BY d ORDER BY d DESC LIMIT ?`
    )
    .all(days)
  const map = new Map(rows.map((r) => [r.d, r.c]))
  const out = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ date: key, count: map.get(key) || 0 })
  }
  return out
}
