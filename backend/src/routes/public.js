import { Router } from 'express'
import { HttpError } from '../middleware/error.js'
import { countBlocks, countTxs, getTxsByRef, refOf } from '../services/chain.js'
import { verifyCertificate } from '../services/attest.js'
import {
  countCertsByStatus,
  countProducts,
  getCertByNo,
  getProductByCode,
  listProducts,
} from '../services/repo.js'
import { assembleProductView } from '../services/inspect.js'

const router = Router()

/** 对外公开字段：隐去内部账号等运营信息 */
function publicProduct(product) {
  const { createdBy, ...rest } = product
  return rest
}

/** 消费者按溯源码查询 */
router.get('/trace/:code', (req, res, next) => {
  try {
    const product = getProductByCode(req.params.code)
    if (!product) throw new HttpError(404, '未查询到该溯源码对应的产品')
    const view = assembleProductView(product)
    view.product = publicProduct(view.product)
    view.certificates = view.certificates.map(({ createdBy, ...rest }) => rest)
    res.json(view)
  } catch (err) {
    next(err)
  }
})

/** 消费者按证书编号验真 */
router.get('/cert/:certNo', (req, res, next) => {
  try {
    const certificate = getCertByNo(req.params.certNo)
    if (!certificate) throw new HttpError(404, '未查询到该证书编号')
    const product = getProductByCode(certificate.productCode)
    const txs = getTxsByRef(refOf.cert(certificate.id))
    const { createdBy, ...safeCert } = certificate
    res.json({
      certificate: safeCert,
      product: product ? publicProduct(product) : null,
      attestation: verifyCertificate(certificate, txs),
      txs,
    })
  } catch (err) {
    next(err)
  }
})

/** 首页公开统计 */
router.get('/stats', (_req, res) => {
  const certs = countCertsByStatus()
  res.json({
    products: countProducts(),
    certificates: certs,
    blocks: countBlocks(),
    transactions: countTxs(),
    ts: Date.now(),
  })
})

/** 公众查询页的示例溯源码，便于演示 */
router.get('/samples', (_req, res) => {
  const items = listProducts()
    .slice(0, 4)
    .map((p) => ({ code: p.code, name: p.name, category: p.category }))
  res.json({ items })
})

export default router
