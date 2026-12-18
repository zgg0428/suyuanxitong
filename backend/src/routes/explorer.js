import { Router } from 'express'
import { authRequired } from '../middleware/auth.js'
import { HttpError } from '../middleware/error.js'
import {
  countBlocks,
  countTxs,
  getBlock,
  getChain,
  getLatestBlock,
  getTx,
  getTxsByBlock,
  hashObject,
  verifyChain,
} from '../services/chain.js'

const router = Router()
router.use(authRequired)

router.get('/summary', (_req, res) => {
  res.json({
    blockCount: countBlocks(),
    txCount: countTxs(),
    latest: getLatestBlock(),
  })
})

router.get('/blocks', (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1)
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 10))
  const all = getChain().reverse()
  res.json({
    total: all.length,
    page,
    size,
    items: all.slice((page - 1) * size, page * size),
  })
})

router.get('/blocks/:height', (req, res, next) => {
  try {
    const block = getBlock(req.params.height)
    if (!block) throw new HttpError(404, '区块不存在')
    res.json({ block, transactions: getTxsByBlock(block.height) })
  } catch (err) {
    next(err)
  }
})

router.get('/tx/:txId', (req, res, next) => {
  try {
    const tx = getTx(req.params.txId)
    if (!tx) throw new HttpError(404, '交易不存在')
    res.json({
      tx,
      block: getBlock(tx.blockHeight),
      payloadIntact: hashObject(tx.payload) === tx.payloadHash,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/verify', (_req, res) => {
  res.json(verifyChain())
})

export default router
