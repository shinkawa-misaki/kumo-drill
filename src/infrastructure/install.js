const APP_DISPLAY_MODES = ['standalone', 'minimal-ui', 'window-controls-overlay', 'fullscreen']

const isInstalled = ({ navigator, matchMedia }) =>
  navigator.standalone === true ||
  APP_DISPLAY_MODES.some((mode) => matchMedia(`(display-mode: ${mode})`).matches)

const platformOf = ({ userAgent, maxTouchPoints }) => {
  // iPad の Safari は Mac と名乗るため、指で触れる画面かどうかで見分ける
  const isIpad = /Macintosh/.test(userAgent) && maxTouchPoints > 1
  if (isIpad || /iPhone|iPad|iPod/.test(userAgent)) return 'ios'
  if (/Android/.test(userAgent)) return 'android'
  if (/Macintosh/.test(userAgent) && !/Chrom|Edg|Firefox/.test(userAgent)) return 'mac-safari'
  return 'pc'
}

/**
 * 端末に入れられるかを見張る。ブラウザは読み込みの直後に知らせてくるので、早めに呼ぶ。
 * @param onChange 入れられるかどうかが変わったときに呼ぶ
 */
export const watchInstall = (browser, onChange) => {
  let prompt = null
  let installed = isInstalled(browser)

  browser.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    prompt = event
    onChange()
  })
  browser.addEventListener('appinstalled', () => {
    prompt = null
    installed = true
    onChange()
  })

  return {
    /** canPrompt: ボタンで入れられるか。入れられないブラウザでは、手順を見せる */
    state: () => ({
      installed,
      canPrompt: prompt !== null,
      platform: platformOf(browser.navigator),
    }),
    install: async () => {
      // 同じ知らせは 1 度しか使えない
      const current = prompt
      prompt = null
      await current?.prompt()
      onChange()
    },
  }
}
