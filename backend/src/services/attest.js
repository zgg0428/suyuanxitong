import { hashObject } from './chain.js'

/**
 * 证书的“核心字段”集合：只有这些字段参与证书指纹计算。
 * 任何一项被改动，指纹都会变化，从而被验真流程发现。
 */
export function certCore(cert) {
  return {
    certNo: cert.certNo,
    productCode: cert.productCode,
    certType: cert.certType,
    standard: cert.standard,
    applicant: cert.applicant,
    issuer: cert.issuer,
    validFrom: cert.validFrom,
    validTo: cert.validTo,
  }
}

export function hashCertificate(cert) {
  return hashObject(certCore(cert))
}

/**
 * 验真一张证书：
 * - 用数据库当前字段重算指纹，与发证时写入的 cert_hash 比对
 * - 找到链上 CERT_ISSUE 交易，比对其 payload.certHash 与交易载荷哈希
 */
export function verifyCertificate(cert, txs) {
  const expectedHash = hashCertificate(cert)
  const hashMatch = !!cert.certHash && expectedHash === cert.certHash

  const issueTx = (txs || []).find(
    (t) => t.type === 'CERT_ISSUE' && t.payload?.certNo === cert.certNo
  )
  const revokeTx = (txs || []).find(
    (t) => t.type === 'CERT_REVOKE' && t.payload?.certNo === cert.certNo
  )

  const chainHash = issueTx?.payload?.certHash || null
  const chainFound = !!issueTx
  const chainHashMatch = !!chainHash && chainHash === cert.certHash
  const payloadIntact = issueTx ? hashObject(issueTx.payload) === issueTx.payloadHash : false

  const now = Date.now()
  const expired = !!cert.validTo && now > cert.validTo
  const notStarted = !!cert.validFrom && now < cert.validFrom

  const reasons = []
  if (!chainFound) reasons.push('链上未找到该证书的签发记录')
  if (chainFound && !payloadIntact) reasons.push('链上交易载荷被篡改，哈希不匹配')
  if (chainFound && !chainHashMatch) reasons.push('链上存证指纹与发证指纹不一致')
  if (!hashMatch) reasons.push('证书内容与发证时的指纹不一致，疑似被篡改')
  if (cert.status === 'revoked') reasons.push('证书已被认证机构撤销')
  if (cert.status === 'rejected') reasons.push('证书申请已被驳回')
  if (cert.status === 'pending') reasons.push('证书尚未完成审核签发')
  if (expired) reasons.push('证书已超过有效期')

  const valid =
    hashMatch &&
    chainFound &&
    chainHashMatch &&
    payloadIntact &&
    cert.status === 'active' &&
    !expired &&
    !notStarted

  return {
    valid,
    hashMatch,
    chainFound,
    chainHashMatch,
    payloadIntact,
    expired,
    notStarted,
    expectedHash,
    storedHash: cert.certHash,
    chainHash,
    issueTxId: issueTx?.txId || null,
    issueBlockHeight: issueTx?.blockHeight ?? null,
    revokeTxId: revokeTx?.txId || null,
    reasons,
  }
}
