import { Router } from 'express'
import { authRequired } from '../middleware/auth.js'
import { countBlocks, countTxs, getChain, verifyChain } from '../services/chain.js'
import {
  countCertTypes,
  countCertsByStatus,
  countEvents,
  countProducts,
  eventTrend,
  recentEventsWithProduct,
} from '../services/repo.js'

const router = Router()
router.use(authRequired)

router.get('/stats', (_req, res) => {
  const chain = verifyChain()
  res.json({
    products: countProducts(),
    events: countEvents(),
    certificates: countCertsByStatus(),
    blocks: countBlocks(),
    transactions: countTxs(),
    trend: eventTrend(7),
    certTypes: countCertTypes(),
    recentBlocks: getChain().slice(-6).reverse(),
    recentEvents: recentEventsWithProduct(6),
    chainValid: chain.valid,
    chainBrokenAt: chain.brokenAt,
  })
})

export default router
