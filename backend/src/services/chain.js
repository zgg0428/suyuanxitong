import crypto from 'node:crypto'
import { db } from '../db.js'

const ZERO_HASH = '0'.repeat(64)
/** 创世区块固定时间戳，保证链结构可复现 */
const GENESIS_TIME = Date.UTC(2026, 0, 1)

/** 确定性序列化：递归按 key 排序，保证同一对象在任何顺序下哈希一致 */
export function stableStringify(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return '[' + value.map((v) => stableStringify(v)).join(',') + ']'
  }
  const keys = Object.keys(value).sort()
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}'
}

export function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex')
}

export function hashObject(obj) {
  return sha256(stableStringify(obj))
}

/** 两两成对的 Merkle 根；奇数节点复制最后一个 */
export function calcMerkleRoot(hashes) {
  if (!hashes.length) return ZERO_HASH
  let level = [...hashes]
  while (level.length > 1) {
    const next = []
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]
      const right = level[i + 1] ?? left
      next.push(sha256(left + right))
    }
    level = next
  }
  return level[0]
}

/** 区块哈希：区块头字段的确定性哈希 */
export function calcBlockHash(block) {
  return hashObject({
    height: block.height,
    prevHash: block.prev_hash ?? block.prevHash,
    merkleRoot: block.merkle_root ?? block.merkleRoot,
    txCount: block.tx_count ?? block.txCount,
    validator: block.validator,
    createdAt: block.created_at ?? block.createdAt,
  })
}

export function mapBlock(row) {
  if (!row) return null
  return {
    height: row.height,
    hash: row.hash,
    prevHash: row.prev_hash,
    merkleRoot: row.merkle_root,
    txCount: row.tx_count,
    validator: row.validator,
    createdAt: row.created_at,
  }
}

export function mapTx(row) {
  if (!row) return null
  let payload = null
  try {
    payload = JSON.parse(row.payload)
  } catch {
    payload = row.payload
  }
  return {
    txId: row.tx_id,
    blockHeight: row.block_height,
    type: row.type,
    payload,
    payloadHash: row.payload_hash,
    signer: row.signer,
    ref: row.ref,
    createdAt: row.created_at,
  }
}

/** 业务引用前缀，避免不同实体的自增 id 冲突 */
export const refOf = {
  product: (id) => `product:${Number(id)}`,
  cert: (id) => `cert:${Number(id)}`,
}

export function ensureGenesis() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM blocks').get().c
  if (count > 0) return
  const genesis = {
    height: 0,
    hash: '',
    prev_hash: ZERO_HASH,
    merkle_root: ZERO_HASH,
    tx_count: 0,
    validator: 'GENESIS',
    created_at: GENESIS_TIME,
  }
  genesis.hash = calcBlockHash(genesis)
  db.prepare(
    'INSERT INTO blocks (height, hash, prev_hash, merkle_root, tx_count, validator, created_at) VALUES (@height, @hash, @prev_hash, @merkle_root, @tx_count, @validator, @created_at)'
  ).run(genesis)
}

/**
 * 把一批业务交易打包成一个新区块并落库。
 * txs: [{ type, payload, signer, ref }]
 */
export function commitBlock({ txs, validator }) {
  if (!txs || !txs.length) throw new Error('区块至少包含一笔交易')
  const now = Date.now()
  const insertTx = db.prepare(
    'INSERT INTO transactions (tx_id, block_height, type, payload, payload_hash, signer, ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )
  const insertBlock = db.prepare(
    'INSERT INTO blocks (height, hash, prev_hash, merkle_root, tx_count, validator, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )

  const run = db.transaction(() => {
    const last = db.prepare('SELECT * FROM blocks ORDER BY height DESC LIMIT 1').get()
    const height = last.height + 1
    const preparedTxs = txs.map((t) => ({
      type: t.type,
      payload: t.payload,
      payloadHash: hashObject(t.payload),
      signer: t.signer || 'system',
      ref: t.ref != null ? String(t.ref) : null,
    }))
    const block = {
      height,
      prev_hash: last.hash,
      merkle_root: calcMerkleRoot(preparedTxs.map((t) => t.payloadHash)),
      tx_count: preparedTxs.length,
      validator: validator || 'local-node',
      created_at: now,
      hash: '',
    }
    block.hash = calcBlockHash(block)
    insertBlock.run(
      block.height,
      block.hash,
      block.prev_hash,
      block.merkle_root,
      block.tx_count,
      block.validator,
      block.created_at
    )

    const txIds = preparedTxs.map((t, index) => {
      const txId = sha256(`${height}:${index}:${t.payloadHash}:${now}:${t.type}`)
      insertTx.run(
        txId,
        height,
        t.type,
        stableStringify(t.payload),
        t.payloadHash,
        t.signer,
        t.ref,
        now
      )
      return txId
    })
    return { block: mapBlock(block), txIds }
  })

  return run()
}

export function getChain() {
  return db.prepare('SELECT * FROM blocks ORDER BY height ASC').all().map(mapBlock)
}

export function getLatestBlock() {
  return mapBlock(db.prepare('SELECT * FROM blocks ORDER BY height DESC LIMIT 1').get())
}

export function getBlock(height) {
  return mapBlock(db.prepare('SELECT * FROM blocks WHERE height = ?').get(Number(height)))
}

export function getTxsByBlock(height) {
  return db
    .prepare('SELECT * FROM transactions WHERE block_height = ? ORDER BY rowid ASC')
    .all(Number(height))
    .map(mapTx)
}

export function getTx(txId) {
  return mapTx(db.prepare('SELECT * FROM transactions WHERE tx_id = ?').get(txId))
}

export function getTxsByRef(ref) {
  return db
    .prepare('SELECT * FROM transactions WHERE ref = ? ORDER BY block_height ASC, rowid ASC')
    .all(String(ref))
    .map(mapTx)
}

export function countBlocks() {
  return db.prepare('SELECT COUNT(*) AS c FROM blocks').get().c
}

export function countTxs() {
  return db.prepare('SELECT COUNT(*) AS c FROM transactions').get().c
}

/** 判断某笔交易所在区块的哈希是否自洽 */
function blockIntegrity(blockRow) {
  if (!blockRow) return false
  const txs = db.prepare('SELECT payload_hash FROM transactions WHERE block_height = ?').all(blockRow.height)
  const merkle = calcMerkleRoot(txs.map((t) => t.payload_hash))
  return calcBlockHash(blockRow) === blockRow.hash && merkle === blockRow.merkle_root && txs.length === blockRow.tx_count
}

/**
 * 校验整条链：逐块重算区块哈希、Merkle 根，并检查前后链接。
 */
export function verifyChain() {
  const blocks = db.prepare('SELECT * FROM blocks ORDER BY height ASC').all()
  const txStmt = db.prepare('SELECT payload_hash FROM transactions WHERE block_height = ? ORDER BY rowid ASC')
  const details = []
  let brokenAt = null
  let totalTx = 0

  blocks.forEach((b, i) => {
    const txs = txStmt.all(b.height)
    totalTx += txs.length
    const merkleRecalculated = calcMerkleRoot(txs.map((t) => t.payload_hash))
    const hashRecalculated = calcBlockHash(b)
    const prevOk = i === 0 ? b.prev_hash === ZERO_HASH : b.prev_hash === blocks[i - 1].hash
    const hashOk = hashRecalculated === b.hash
    const merkleOk = merkleRecalculated === b.merkle_root
    const txCountOk = txs.length === b.tx_count
    const ok = prevOk && hashOk && merkleOk && txCountOk
    if (!ok && brokenAt === null) brokenAt = b.height
    details.push({
      height: b.height,
      ok,
      hash: b.hash,
      hashRecalculated,
      hashOk,
      merkleRoot: b.merkle_root,
      merkleRecalculated,
      merkleOk,
      prevOk,
      txCount: b.tx_count,
      txCountActual: txs.length,
      txCountOk,
    })
  })

  return {
    valid: brokenAt === null,
    blockCount: blocks.length,
    txCount: totalTx,
    brokenAt,
    checkedAt: Date.now(),
    details,
  }
}

/**
 * 校验某条业务记录（产品 / 证书）的链上存证：
 * 1) 交易载荷重新哈希是否等于存证哈希
 * 2) 交易是否存在于链上且所属区块自洽
 */
export function verifyRecords(ref) {
  const txs = getTxsByRef(ref)
  const blockStmt = db.prepare('SELECT * FROM blocks WHERE height = ?')
  const items = txs.map((tx) => {
    const payloadHashRecalculated = hashObject(tx.payload)
    const payloadOk = payloadHashRecalculated === tx.payloadHash
    const block = blockStmt.get(tx.blockHeight)
    const blockOk = blockIntegrity(block)
    return {
      txId: tx.txId,
      type: tx.type,
      blockHeight: tx.blockHeight,
      blockHash: block?.hash || null,
      payloadHash: tx.payloadHash,
      payloadHashRecalculated,
      payloadOk,
      blockOk,
      ok: payloadOk && blockOk,
      createdAt: tx.createdAt,
    }
  })
  return {
    valid: items.length > 0 && items.every((i) => i.ok),
    txCount: items.length,
    items,
  }
}
