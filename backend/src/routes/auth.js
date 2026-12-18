import { Router } from 'express'
import { addAuditLog, getUserByUsername } from '../db.js'
import { verifyPassword } from '../utils/password.js'
import { signToken } from '../utils/jwt.js'
import { authRequired } from '../middleware/auth.js'
import { HttpError } from '../middleware/error.js'

const router = Router()

function toPublicUser(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    org: user.org,
    role: user.role,
  }
}

router.post('/login', (req, res, next) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) throw new HttpError(400, '请输入用户名和密码')
    const user = getUserByUsername(String(username).trim())
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new HttpError(401, '用户名或密码错误')
    }
    const token = signToken({
      id: user.id,
      username: user.username,
      name: user.name,
      org: user.org,
      role: user.role,
    })
    addAuditLog({
      username: user.username,
      name: user.name,
      role: user.role,
      action: '登录系统',
      target: user.role,
      detail: '签发访问令牌',
    })
    res.json({ token, user: toPublicUser(user) })
  } catch (err) {
    next(err)
  }
})

router.get('/me', authRequired, (req, res) => {
  res.json({
    id: req.user.id,
    username: req.user.username,
    name: req.user.name,
    org: req.user.org,
    role: req.user.role,
  })
})

export default router
