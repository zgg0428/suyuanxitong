import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'
import { hashPassword } from './utils/password.js'

fs.mkdirSync(path.dirname(config.dbFile), { recursive: true })

export const db = new Database(config.dbFile)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT,
    org TEXT,
    role TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    brand TEXT,
    origin TEXT,
    spec TEXT,
    enterprise TEXT,
    description TEXT,
    batch TEXT,
    created_by TEXT,
    register_tx_id TEXT,
    register_block_height INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS trace_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    org TEXT,
    location TEXT,
    operator TEXT,
    detail TEXT,
    occurred_at INTEGER NOT NULL,
    tx_id TEXT,
    block_height INTEGER,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cert_no TEXT UNIQUE,
    product_id INTEGER NOT NULL,
    product_code TEXT,
    cert_type TEXT NOT NULL,
    standard TEXT,
    applicant TEXT,
    issuer TEXT,
    valid_from INTEGER,
    valid_to INTEGER,
    status TEXT NOT NULL DEFAULT 'pending',
    cert_hash TEXT,
    remark TEXT,
    review_remark TEXT,
    reviewer TEXT,
    reviewed_at INTEGER,
    tx_id TEXT,
    block_height INTEGER,
    created_by TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS blocks (
    height INTEGER PRIMARY KEY,
    hash TEXT NOT NULL,
    prev_hash TEXT NOT NULL,
    merkle_root TEXT NOT NULL,
    tx_count INTEGER NOT NULL,
    validator TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS transactions (
    tx_id TEXT PRIMARY KEY,
    block_height INTEGER NOT NULL,
    type TEXT NOT NULL,
    payload TEXT NOT NULL,
    payload_hash TEXT NOT NULL,
    signer TEXT,
    ref TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (block_height) REFERENCES blocks(height)
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    name TEXT,
    role TEXT,
    action TEXT NOT NULL,
    target TEXT,
    detail TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tx_ref ON transactions(ref);
  CREATE INDEX IF NOT EXISTS idx_tx_block ON transactions(block_height);
  CREATE INDEX IF NOT EXISTS idx_event_product ON trace_events(product_id);
  CREATE INDEX IF NOT EXISTS idx_cert_product ON certificates(product_id);
`)

const seedUsers = [
  { username: 'admin', password: 'admin123', name: '平台管理员', org: '平台运营中心', role: 'admin' },
  { username: 'issuer', password: 'issuer123', name: '认证审核员', org: '绿源认证中心', role: 'issuer' },
  { username: 'enterprise', password: 'enterprise123', name: '企业管理员', org: '海南优品农业科技有限公司', role: 'enterprise' },
  { username: 'consumer', password: 'consumer123', name: '消费者', org: null, role: 'consumer' },
]

const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c
if (userCount === 0) {
  const insert = db.prepare(
    'INSERT INTO users (username, password_hash, name, org, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  )
  const tx = db.transaction((users) => {
    const now = Date.now()
    for (const u of users) insert.run(u.username, hashPassword(u.password), u.name, u.org, u.role, now)
  })
  tx(seedUsers)
  console.log(`[db] 已初始化 ${seedUsers.length} 个演示账号`)
}

export function getUserByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username)
}

export function addAuditLog({ username, name, role, action, target, detail }) {
  db.prepare(
    'INSERT INTO audit_log (username, name, role, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(username || null, name || null, role || null, action, target || null, detail || null, Date.now())
}
