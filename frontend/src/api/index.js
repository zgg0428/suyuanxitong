import http from './http'

export const api = {
  login: (username, password) => http.post('/auth/login', { username, password }),
  me: () => http.get('/auth/me'),

  products: (params) => http.get('/products', { params }),
  product: (id) => http.get(`/products/${id}`),
  createProduct: (data) => http.post('/products', data),
  addEvent: (id, data) => http.post(`/products/${id}/events`, data),
  productChain: (id) => http.get(`/products/${id}/chain`),

  certs: (params) => http.get('/certs', { params }),
  cert: (id) => http.get(`/certs/${id}`),
  applyCert: (data) => http.post('/certs', data),
  reviewCert: (id, data) => http.post(`/certs/${id}/review`, data),
  revokeCert: (id, data) => http.post(`/certs/${id}/revoke`, data),

  publicTrace: (code) => http.get(`/public/trace/${encodeURIComponent(code)}`),
  publicCert: (certNo) => http.get(`/public/cert/${encodeURIComponent(certNo)}`),
  publicStats: () => http.get('/public/stats'),
  publicSamples: () => http.get('/public/samples'),

  blocks: (params) => http.get('/explorer/blocks', { params }),
  block: (height) => http.get(`/explorer/blocks/${height}`),
  tx: (txId) => http.get(`/explorer/tx/${txId}`),
  verifyChain: () => http.get('/explorer/verify'),
  explorerSummary: () => http.get('/explorer/summary'),

  dashboard: () => http.get('/dashboard/stats'),
  logs: (limit = 100) => http.get('/logs', { params: { limit } }),
}
