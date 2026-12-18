import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import './db.js'
import { ensureGenesis } from './services/chain.js'
import { runSeed } from './services/seed.js'
import { errorHandler } from './middleware/error.js'
import authRoutes from './routes/auth.js'
import productRoutes from './routes/products.js'
import certRoutes from './routes/certs.js'
import publicRoutes from './routes/public.js'
import explorerRoutes from './routes/explorer.js'
import dashboardRoutes from './routes/dashboard.js'
import logRoutes from './routes/logs.js'

ensureGenesis()
runSeed()

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }))
app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/certs', certRoutes)
app.use('/api/public', publicRoutes)
app.use('/api/explorer', explorerRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/logs', logRoutes)
app.use((req, _res, next) => {
  const err = new Error(`接口不存在: ${req.method} ${req.path}`)
  err.status = 404
  next(err)
})
app.use(errorHandler)

app.listen(config.port, () => {
  console.log(`[backend] 溯源认证服务已启动: http://127.0.0.1:${config.port}`)
})
