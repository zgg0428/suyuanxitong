import { getTxsByRef, refOf, verifyRecords } from './chain.js'
import { listEvents, listCerts } from './repo.js'
import { verifyCertificate } from './attest.js'

/**
 * 组装产品视图：基础信息 + 溯源事件 + 认证证书 + 链上存证校验结果。
 * 公众查询与后台详情共用，保证两端口径一致。
 */
export function assembleProductView(product) {
  const events = listEvents(product.id)
  const certificates = listCerts({ productId: product.id })

  const productRecords = verifyRecords(refOf.product(product.id))
  const certRecords = certificates.map((cert) => {
    const records = verifyRecords(refOf.cert(cert.id))
    const attestation = verifyCertificate(cert, getTxsByRef(refOf.cert(cert.id)))
    // 未签发的申请还没有链上记录，不参与“存证完整性”判定
    const chainOk = records.txCount > 0 ? records.valid : ['pending', 'rejected'].includes(cert.status)
    return { certId: cert.id, certNo: cert.certNo, records, attestation, chainOk }
  })

  const valid = productRecords.valid && certRecords.every((c) => c.chainOk)

  return {
    product,
    events,
    certificates,
    chainCheck: {
      valid,
      product: productRecords,
      certificates: certRecords,
    },
  }
}
