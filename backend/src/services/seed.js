import { addAuditLog } from '../db.js'
import { commitBlock, refOf } from './chain.js'
import { hashCertificate } from './attest.js'
import {
  countProducts,
  createCert,
  createEvent,
  createProduct,
  setProductRegisterTx,
  updateCert,
} from './repo.js'

const DAY = 86400000
const ago = (days) => Date.now() - Math.round(days * DAY)

const ENTERPRISE_USER = 'enterprise'
const ENTERPRISE_ORG = '海南优品农业科技有限公司'
const ISSUER_ORG = '绿源认证中心'
const REVIEWER = '认证审核员'

const dataset = [
  {
    product: {
      name: '海南妃子笑荔枝',
      category: '生鲜水果',
      brand: '优品鲜',
      origin: '海南省海口市琼山区',
      spec: '2.5kg/箱',
      batch: 'LZ-2026-0612',
      description: '自有基地直采，采后 2 小时预冷，全程冷链运输。',
    },
    events: [
      {
        eventType: 'produce',
        title: '基地采摘与预冷入库',
        org: ENTERPRISE_ORG,
        location: '海南省海口市琼山区荔枝基地',
        operator: '陈志远',
        detail: '清晨采摘，2 小时内进入 4℃ 预冷库，果温记录已上传。',
        occurredAt: ago(6),
      },
      {
        eventType: 'inspect',
        title: '农残与糖度检测',
        org: '海南热带农产品质量检测中心',
        location: '海南省海口市',
        operator: '林晓',
        detail: '52 项农药残留均未检出，可溶性固形物 18.6%，检测报告编号 JC-2026-0713。',
        occurredAt: ago(5),
      },
      {
        eventType: 'logistics',
        title: '冷链发运（海口 → 广州）',
        org: '顺鲜冷链物流有限公司',
        location: '海口冷链集配中心',
        operator: '王海',
        detail: '全程 2~6℃ 温控，车载温度记录仪数据随车上传。',
        occurredAt: ago(3),
      },
      {
        eventType: 'shelf',
        title: '商超门店上架销售',
        org: '优品鲜生鲜超市',
        location: '广州市天河区体育东路店',
        operator: '李婷',
        detail: '批次 LZ-2026-0612 已完成上架，支持扫码验真。',
        occurredAt: ago(1),
      },
    ],
    cert: {
      certType: 'organic',
      standard: 'GB/T 19630-2019 有机产品',
      validFrom: ago(4),
      validTo: ago(4) + 365 * DAY,
      reviewedAt: ago(4),
      remark: '有机种植基地认证',
    },
  },
  {
    product: {
      name: '五常稻花香大米',
      category: '粮油米面',
      brand: '稻香源',
      origin: '黑龙江省五常市民乐乡',
      spec: '5kg/袋',
      batch: 'WC-2026-1103',
      description: '五常核心产区稻花香 2 号，当季新米，低温碾磨。',
    },
    events: [
      {
        eventType: 'produce',
        title: '水稻收割与田间记录',
        org: ENTERPRISE_ORG,
        location: '黑龙江省五常市民乐乡',
        operator: '赵国强',
        detail: '9 月 28 日完成收割，田间投入品记录已归档。',
        occurredAt: ago(5),
      },
      {
        eventType: 'process',
        title: '低温碾磨与真空包装',
        org: '五常稻香源米业加工厂',
        location: '黑龙江省五常市加工园区',
        operator: '孙丽',
        detail: '碾磨温度低于 35℃，真空包装后充氮保鲜。',
        occurredAt: ago(4),
      },
      {
        eventType: 'logistics',
        title: '成品粮发运',
        org: '北方粮运物流',
        location: '五常站 → 广州大朗站',
        operator: '周斌',
        detail: '铁路集装箱运输，车厢温湿度记录完整。',
        occurredAt: ago(2),
      },
    ],
    cert: {
      certType: 'green',
      standard: 'NY/T 391-2021 绿色食品',
      validFrom: Date.now(),
      validTo: Date.now() + 365 * DAY,
      status: 'pending',
      remark: '绿色食品认证申请，等待现场审核',
    },
  },
  {
    product: {
      name: '云南勐海普洱熟茶饼',
      category: '茶叶',
      brand: '古茶坊',
      origin: '云南省西双版纳州勐海县',
      spec: '357g/饼',
      batch: 'PE-2026-0328',
      description: '勐海大叶种晒青毛茶发酵压制，五年干仓陈化。',
    },
    events: [
      {
        eventType: 'produce',
        title: '古树茶园春茶采摘',
        org: ENTERPRISE_ORG,
        location: '云南省勐海县布朗山茶园',
        operator: '岩温',
        detail: '一芽二叶标准采摘，当日完成摊晾。',
        occurredAt: ago(7),
      },
      {
        eventType: 'process',
        title: '渥堆发酵与石磨压制',
        org: '勐海古茶坊茶业',
        location: '云南省勐海县茶厂',
        operator: '玉香',
        detail: '45 天渥堆发酵，石磨压制 357g 茶饼，批次 PE-2026-0328。',
        occurredAt: ago(6),
      },
      {
        eventType: 'inspect',
        title: '理化与微生物检测',
        org: '云南省茶叶质量监督检验研究院',
        location: '云南省昆明市',
        operator: '杨岚',
        detail: '水分 9.2%，铅含量低于限值，微生物指标合格。',
        occurredAt: ago(5),
      },
      {
        eventType: 'shelf',
        title: '品牌旗舰店上架',
        org: '古茶坊官方旗舰店',
        location: '线上渠道',
        operator: '岩罕',
        detail: '完成上架并生成一物一码溯源标签。',
        occurredAt: ago(2),
      },
    ],
    cert: {
      certType: 'gii',
      standard: 'GB/T 22111-2008 地理标志产品',
      validFrom: ago(3),
      validTo: ago(3) + 730 * DAY,
      reviewedAt: ago(3),
      remark: '勐海普洱茶地理标志专用标志使用核准',
    },
  },
]

function seedProduct(item) {
  const product = createProduct({
    ...item.product,
    enterprise: ENTERPRISE_ORG,
    createdBy: ENTERPRISE_USER,
  })

  const [first, ...rest] = item.events
  const operator = first.operator

  const { block, txIds } = commitBlock({
    validator: product.enterprise,
    txs: [
      {
        type: 'PRODUCT_REGISTER',
        signer: ENTERPRISE_USER,
        ref: refOf.product(product.id),
        payload: {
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
          createdAt: product.createdAt,
        },
      },
      {
        type: 'TRACE_EVENT',
        signer: ENTERPRISE_USER,
        ref: refOf.product(product.id),
        payload: { productId: product.id, ...first },
      },
    ],
  })

  setProductRegisterTx(product.id, txIds[0], block.height)
  createEvent({ productId: product.id, ...first, txId: txIds[1], blockHeight: block.height })

  for (const event of rest) {
    const result = commitBlock({
      validator: event.org,
      txs: [
        {
          type: 'TRACE_EVENT',
          signer: ENTERPRISE_USER,
          ref: refOf.product(product.id),
          payload: { productId: product.id, ...event },
        },
      ],
    })
    createEvent({
      productId: product.id,
      ...event,
      txId: result.txIds[0],
      blockHeight: result.block.height,
    })
  }

  if (!item.cert) return
  const spec = item.cert
  const cert = createCert({
    productId: product.id,
    productCode: product.code,
    certType: spec.certType,
    standard: spec.standard,
    applicant: product.enterprise,
    issuer: ISSUER_ORG,
    validFrom: spec.validFrom,
    validTo: spec.validTo,
    remark: spec.remark,
    createdBy: ENTERPRISE_USER,
  })

  if (spec.status === 'pending') {
    addAuditLog({
      username: ENTERPRISE_USER,
      name: '企业管理员',
      role: 'enterprise',
      action: '提交认证申请',
      target: cert.certNo,
      detail: `${spec.standard} / 产品 ${product.code}`,
    })
    return
  }

  const certHash = hashCertificate(cert)
  const { block: certBlock, txIds: certTxIds } = commitBlock({
    validator: ISSUER_ORG,
    txs: [
      {
        type: 'CERT_ISSUE',
        signer: 'issuer',
        ref: refOf.cert(cert.id),
        payload: {
          certNo: cert.certNo,
          productId: product.id,
          productCode: product.code,
          certType: cert.certType,
          standard: cert.standard,
          applicant: cert.applicant,
          issuer: cert.issuer,
          validFrom: cert.validFrom,
          validTo: cert.validTo,
          certHash,
          reviewer: REVIEWER,
          issuedAt: spec.reviewedAt,
        },
      },
    ],
  })

  updateCert(cert.id, {
    status: 'active',
    cert_hash: certHash,
    tx_id: certTxIds[0],
    block_height: certBlock.height,
    reviewer: REVIEWER,
    reviewed_at: spec.reviewedAt,
    review_remark: '资料齐全，现场审核通过',
  })

  addAuditLog({
    username: 'issuer',
    name: REVIEWER,
    role: 'issuer',
    action: '签发认证证书',
    target: cert.certNo,
    detail: `证书指纹 ${certHash.slice(0, 16)}… / 区块 #${certBlock.height}`,
  })
}

export function runSeed() {
  if (countProducts() > 0) return
  console.log('[seed] 正在生成演示数据…')
  try {
    for (const item of dataset) seedProduct(item)
    addAuditLog({
      username: 'admin',
      name: '平台管理员',
      role: 'admin',
      action: '初始化演示数据',
      target: 'system',
      detail: `已生成 ${dataset.length} 个溯源产品及对应认证记录`,
    })
    console.log('[seed] 演示数据生成完成')
  } catch (err) {
    console.error('[seed] 演示数据生成失败', err)
  }
}
