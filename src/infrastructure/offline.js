/**
 * アプリを端末に入れ、通信がなくても開けるようにする。
 * @returns 端末に入り終わり、オフラインで使えるか
 */
export const prepareOffline = async ({ serviceWorker, storage }) => {
  if (!serviceWorker) return false
  try {
    await serviceWorker.register('sw.js', { updateViaCache: 'none' })
    await serviceWorker.ready
  } catch {
    return false
  }
  // 端末の空きが減ったときに、アプリと記録を消されにくくする。断られても使えるので、答えは待たない
  storage?.persist?.().catch(() => {})
  return true
}
