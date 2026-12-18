import { ensureGenesis, verifyChain } from '../src/services/chain.js'

ensureGenesis()
const result = verifyChain()

console.log('================ 链上存证校验 ================')
console.log(`区块总数: ${result.blockCount}`)
console.log(`交易总数: ${result.txCount}`)
console.log(`校验时间: ${new Date(result.checkedAt).toLocaleString()}`)
console.log('---------------------------------------------')
for (const d of result.details) {
  const flag = d.ok ? 'OK  ' : 'FAIL'
  console.log(
    `[${flag}] #${String(d.height).padStart(4, '0')} hash=${d.hash.slice(0, 16)}… txs=${d.txCountActual}`
  )
  if (!d.ok) {
    if (!d.hashOk) console.log('       区块哈希不匹配，重新计算结果: ' + d.hashRecalculated)
    if (!d.merkleOk) console.log('       Merkle 根不匹配，重新计算结果: ' + d.merkleRecalculated)
    if (!d.prevOk) console.log('       与前一个区块的链接断开')
    if (!d.txCountOk) console.log(`       交易数量不一致: 记录 ${d.txCount} / 实际 ${d.txCountActual}`)
  }
}
console.log('---------------------------------------------')
console.log(result.valid ? '结论: 链上数据完整，未发现篡改' : `结论: 在区块 #${result.brokenAt} 发现异常`)
process.exit(result.valid ? 0 : 1)
