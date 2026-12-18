import { Router } from 'express'
import { addAuditLog } from '../db.js'
import { authRequired, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/error.js'
import { commitBlock, refOf, verifyRecords } from '../services/chain.js'
import {
  createEvent,
  createProduct,
  getProductById,
  listEvents,
  listProducts,
  setProductRegisterTx,
} from '../services/repo.js'
import { assembleProductView } from '../services/inspect.js'

const router = Router()
router.use(authRequired)

router.get('/', (req, res) => {
  const createdBy = req.user.role === 'enterprise' ? req.user.username : undefined
  res.json({ items: listProducts({ keyword: req.query.keyword, createdBy }) })
})

router.get('/:id', (req, res, next) => {
  try {
    const product = getProductById(req.params.id)
    if (!product) throw new HttpError(404, '产品不存在')
    res.json(assembleProductView(product))
  } catch (err) {
    next(err)
  }
})

router.post('/', requireRole('enterprise', 'admin'), (req, res, next) => {
  try {
    const body = req.body || {}
    const name = String(body.name || '').trim()
    if (!name) throw new HttpError(400, '请填写产品名称')
    if (!String(body.origin || '').trim()) throw new HttpError(400, '请填写产品产地')

    const product = createProduct({
      name,
      category: body.category,
      brand: body.brand,
      origin: body.origin,
      spec: body.spec,
      batch: body.batch,
      description: body.description,
      enterprise: body.enterprise || req.user.org,
      createdBy: req.user.username,
    })

    const occurredAt = body.occurredAt ? Number(body.occurredAt) : Date.now()
    const operator = req.user.name || req.user.username
    const productPayload = {
      productId: product.id,
      code: product.code,
      name: product.name,
      category: product.category,
      brand: product.brand,
      origin: product.origin,
      spec: product.spec,
      batch: product.batch,
      enterprise: product.enterprise,
      operator,
      createdAt: Date.now(),
    }
    const eventPayload = {
      productId: product.id,
      eventType: 'produce',
      title: '产品完成溯源登记',
      org: product.enterprise,
      location: product.origin,
      operator,
      detail: `产品「${product.name}」完成登记，生成唯一溯源码 ${product.code}`,
      occurredAt,
    }

    const { block, txIds } = commitBlock({
      validator: product.enterprise,
      txs: [
        { type: 'PRODUCT_REGISTER', payload: productPayload, signer: req.user.username, ref: refOf.product(product.id) },
        { type: 'TRACE_EVENT', payload: eventPayload, signer: req.user.username, ref: refOf.product(product.id) },
      ],
    })

    setProductRegisterTx(product.id, txIds[0], block.height)
    createEvent({ ...eventPayload, txId: txIds[1], blockHeight: block.height })

    addAuditLog({
      username: req.user.username,
      name: req.user.name,
      role: req.user.role,
      action: '产品注册',
      target: product.code,
      detail: `产品已上链，区块 #${block.height}`,
    })

    res.status(201).json({ product: getProductById(product.id), block, txIds })
  } catch (err) {
    next(err)
  }
})

/** 追加溯源事件（生产 / 加工 / 检测 / 物流 / 上架） */
router.post('/:id/events', requireRole('enterprise', 'admin'), (req, res, next) => {
  try {
    const product = getProductById(req.params.id)
    if (!product) throw new HttpError(404, '产品不存在')

    const body = req.body || {}
    const allowed = ['produce', 'process', 'inspect', 'logistics', 'shelf']
    const eventType = String(body.eventType || '')
    if (!allowed.includes(eventType)) throw new HttpError(400, '溯源环节类型不合法')
    const title = String(body.title || '').trim()
    if (!title) throw new HttpError(400, '请填写事件标题')

    const occurredAt = body.occurredAt ? Number(body.occurredAt) : Date.now()
    const operator = body.operator || req.user.name || req.user.username

    const payload = {
      productId: product.id,
      eventType,
      title,
      org: body.org || req.user.org,
      location: body.location || product.origin,
      operator,
      detail: body.detail || '',
      occurredAt,
    }

    const { block, txIds } = commitBlock({
      validator: body.org || req.user.org || product.enterprise,
      txs: [{ type: 'TRACE_EVENT', payload, signer: req.user.username, ref: refOf.product(product.id) }],
    })

    const event = createEvent({ ...payload, txId: txIds[0], blockHeight: block.height })

    addAuditLog({
      username: req.user.username,
      name: req.user.name,
      role: req.user.role,
      action: '上报溯源事件',
      target: product.code,
      detail: `${title} / 区块 #${block.height}`,
    })

    res.status(201).json({ event, block, txId: txIds[0] })
  } catch (err) {
    next(err)
  }
})

router.get('/:id/chain', (req, res, next) => {
  try {
    const product = getProductById(req.params.id)
    if (!product) throw new HttpError(404, '产品不存在')
    res.json(verifyRecords(refOf.product(product.id)))
  } catch (err) {
    next(err)
  }
})

export default router
