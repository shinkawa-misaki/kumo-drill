const FILENAME = 'kumo-drill.html'

/**
 * 1 つの HTML にまとめたアプリを端末に保存する。
 * @param downloads `claude.use('downloads')` で得た機能
 * @returns 利用者に見せる文。見せるものがなければ空文字
 */
export const saveApp = async (downloads, fetchFile = fetch) => {
  try {
    const response = await fetchFile(FILENAME)
    if (!response.ok) throw new Error('ファイルを取得できませんでした')
    await downloads.save({ filename: FILENAME, data: await response.blob() })
    return '保存しました。パソコンのブラウザで開くと使えます。iPhone では、このページをそのままお使いください。'
  } catch (error) {
    if (error?.code === 'declined') return ''
    if (error?.code === 'host_unavailable') {
      return 'このアプリからは保存できません。ブラウザで claude.ai を開いてお試しください。'
    }
    return '保存できませんでした。時間をおいてお試しください。'
  }
}
