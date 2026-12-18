import { Router } from 'express'
import { addAuditLog } from '../db.js'
import { authRequired, requireRole } from '../middleware/auth.js'
import { HttpError } from '../middleware/error.js'
import { commitBlock, getTxsByRef, refOf, verifyRecords } from '../services/chain.js'
import { hashCertificate, verifyCertificate } from '../services/attest.js'
import {
  CERT_TYPES,
  createCert,
  getCertById,
  getProductById,
  listCerts,
  updateCert,
} from '../services/repo.js'

const router = Router()
router.use(authRequired)

const DEFAULT_ISSUER = '绿源认证中心'
const ONE_YEAR = 365 * 86400000

router.get('/', (req, res) => {
  const filter = { status: req.query.status, productId: req.query.productId }
  if (req.user.role === 'enterprise') filter.createdBy = req.user.username
  if (req.user.role === 'consumer') filter.status = 'active'
  res.json({ items: listCerts(filter) })
})

router.get('/:id', (req, res, next) => {
  try {
    const certificate = getCertById(req.params.id)
    if (!certificate) throw new HttpError(404, '证书不存在')
    const product = getProductById(certificate.productId)
    const txs = getTxsByRef(refOf.cert(certificate.id))
    res.json({
      certificate,
      product,
      txs,
      attestation: verifyCertificate(certificate, txs),
      chain: verifyRecords(refOf.cert(certificate.id)),
    })
  } catch (err) {
    next(err)
  }
})

/** 企业发起认证申请（申请不上链，签发才上链） */
router.post('/', requireRole('enterprise', 'admin'), (req, res, next) => {
  try {
    const body = req.body || {}
    const product = getProductById(body.productId)
    if (!product) throw new HttpError(404, '产品不存在')
    const certType = String(body.certType || '')
    if (!CERT_TYPES[certType]) throw new HttpError(400, '请选择正确的认证类型')

    const exists = listCerts({ productId: product.id }).find(
      (c) => c.certType === certType && ['pending', 'active'].includes(c.status)
    )
    if (exists) throw new HttpError(400, '该产品已有同类认证申请或有效证书')

    const validFrom = body.validFrom ? Number(body.validFrom) : Date.now()
    const validTo = body.validTo ? Number(body.validTo) : validFrom + ONE_YEAR

    const certificate = createCert({
      productId: product.id,
      productCode: product.code,
      certType,
      standard: body.standard || '',
      applicant: body.applicant || product.enterprise,
      issuer: body.issuer || DEFAULT_ISSUER,
      validFrom,
      validTo,
      remark: body.remark || '',
      createdBy: req.user.username,
    })

    addAuditLog({
      username: req.user.username,
      name: req.user.name,
      role: req.user.role,
      action: '提交认证申请',
      target: certificate.certNo,
      detail: `${CERT_TYPES[certType]} / 产品 ${product.code}`,
    })

    res.status(201).json({ certificate })
  } catch (err) {
    next(err)
  }
})

/** 认证机构审核：通过则计算证书指纹并上链存证 */
router.post('/:id/review', requireRole('issuer', 'admin'), (req, res, next) => {
  try {
    const cert = getCertById(req.params.id)
    if (!cert) throw new HttpError(404, '证书不存在')
    if (cert.status !== 'pending') throw new HttpError(400, '该证书不在待审核状态')

    const body = req.body || {}
    const approve = body.approve === true || body.approve === 'true'
    const reviewer = req.user.name || req.user.username

    if (!approve) {
      const rejected = updateCert(cert.id, {
        status: 'rejected',
        review_remark: body.reviewRemark || '材料不符合认证要求',
        reviewer,
        reviewed_at: Date.now(),
      })
      addAuditLog({
        username: req.user.username,
        name: req.user.name,
        role: req.user.role,
        action: '驳回认证申请',
        target: cert.certNo,
        detail: body.reviewRemark || '',
      })
      return res.json({ certificate: rejected })
    }

    const validFrom = body.validFrom ? Number(body.validFrom) : cert.validFrom || Date.now()
    const validTo = body.validTo ? Number(body.validTo) : cert.validTo || validFrom + ONE_YEAR
    if (validTo <= validFrom) throw new HttpError(400, '证书有效期设置不正确')

    updateCert(cert.id, {
      valid_from: validFrom,
      valid_to: validTo,
      issuer: body.issuer || cert.issuer || DEFAULT_ISSUER,
    })
    const fresh = getCertById(cert.id)
    const certHash = hashCertificate(fresh)

    const payload = {
      certNo: fresh.certNo,
      productId: fresh.productId,
      productCode: fresh.productCode,
      certType: fresh.certType,
      standard: fresh.standard,
      applicant: fresh.applicant,
      issuer: fresh.issuer,
      validFrom,
      validTo,
      certHash,
      reviewer,
      issuedAt: Date.now(),
    }

    const { block, txIds } = commitBlock({
      validator: fresh.issuer,
      txs: [{ type: 'CERT_ISSUE', payload, signer: req.user.username, ref: refOf.cert(fresh.id) }],
    })

    const issued = updateCert(cert.id, {
      status: 'active',
      cert_hash: certHash,
      tx_id: txIds[0],
      block_height: block.height,
      reviewer,
      reviewed_at: Date.now(),
      review_remark: body.reviewRemark || '资料齐全，审核通过',
    })

    addAuditLog({
      username: req.user.username,
      name: req.user.name,
      role: req.user.role,
      action: '签发认证证书',
      target: issued.certNo,
      detail: `证书指纹 ${certHash.slice(0, 16)}… / 区块 #${block.height}`,
    })

    res.json({ certificate: issued, block, certHash })
  } catch (err) {
    next(err)
  }
})

/** 证书撤销：撤销动作同样上链，保留完整历史 */
router.post('/:id/revoke', requireRole('issuer', 'admin'), (req, res, next) => {
  try {
    const cert = getCertById(req.params.id)
    if (!cert) throw new HttpError(404, '证书不存在')
    if (cert.status !== 'active') throw new HttpError(400, '只有已生效的证书可以撤销')
    const reason = String((req.body || {}).reason || '').trim()
    if (!reason) throw new HttpError(400, '请填写撤销原因')

    const payload = {
      certNo: cert.certNo,
      productCode: cert.productCode,
      certHash: cert.certHash,
      reason,
      operator: req.user.name || req.user.username,
      revokedAt: Date.now(),
    }
    const { block, txIds } = commitBlock({
      validator: cert.issuer || DEFAULT_ISSUER,
      txs: [{ type: 'CERT_REVOKE', payload, signer: req.user.username, ref: refOf.cert(cert.id) }],
    })

    const revoked = updateCert(cert.id, {
      status: 'revoked',
      review_remark: `[已撤销] ${reason}`,
      reviewer: req.user.name || req.user.username,
      reviewed_at: Date.now(),
    })

    addAuditLog({
      username: req.user.username,
      name: req.user.name,
      role: req.user.role,
      action: '撤销认证证书',
      target: cert.certNo,
      detail: `${reason} / 区块 #${block.height}`,
    })

    res.json({ certificate: revoked, block, txId: txIds[0] })
  } catch (err) {
    next(err)
  }
})

export default router
