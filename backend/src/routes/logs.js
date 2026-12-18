import { Router } from 'express'
import { authRequired, requireRole } from '../middleware/auth.js'
import { listLogs } from '../services/repo.js'

const router = Router()

router.get('/', authRequired, requireRole('admin', 'issuer'), (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100))
  res.json({ items: listLogs(limit) })
})

export default router
