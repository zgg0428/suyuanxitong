import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BACKEND_ROOT = path.resolve(__dirname, '..')

export const config = {
  port: Number(process.env.PORT || 3100),
  jwtSecret: process.env.JWT_SECRET || 'suyuan-renzheng-dev-secret-change-me',
  jwtExpiresIn: '12h',
  dbFile: path.join(BACKEND_ROOT, 'data', 'app.db'),
}

/** 角色中文名，用于审计日志与链上签名方展示 */
export const ROLE_LABELS = {
  admin: '平台管理员',
  issuer: '认证机构',
  enterprise: '企业',
  consumer: '消费者',
}
