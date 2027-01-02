import test from 'node:test'
import assert from 'node:assert/strict'
import { watchInstall } from '../src/infrastructure/install.js'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0 Safari/537.36'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile Safari/537.36'

const browser = ({ userAgent = ANDROID, maxTouchPoints = 0, standalone, mode } = {}) =>
  Object.assign(new EventTarget(), {
    navigator: { userAgent, maxTouchPoints, standalone },
    matchMedia: (query) => ({ matches: query === `(display-mode: ${mode})` }),
  })

const promptEvent = (prompt) =>
  Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })

test('ブラウザが知らせてきたら、ボタンで入れられること', async () => {
  const target = browser()
  let changes = 0
  let asked = 0
  const installer = watchInstall(target, () => changes++)
  assert.equal(installer.state().canPrompt, false)

  const event = promptEvent(async () => asked++)
  target.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  assert.equal(installer.state().canPrompt, true)
  assert.equal(changes, 1)

  await installer.install()
  assert.equal(asked, 1)
  assert.equal(installer.state().canPrompt, false)
  assert.equal(changes, 2)
})

test('入れ終わったら、入っていると答えること', () => {
  const target = browser()
  const installer = watchInstall(target, () => {})
  assert.equal(installer.state().installed, false)
  target.dispatchEvent(new Event('appinstalled'))
  assert.equal(installer.state().installed, true)
})

test('入れたアプリとして開いているときは、入っていると答えること', () => {
  const installed = (options) => watchInstall(browser(options), () => {}).state().installed
  assert.equal(installed({ mode: 'standalone' }), true)
  assert.equal(installed({ userAgent: IPHONE, standalone: true }), true)
  assert.equal(installed({ userAgent: IPHONE, standalone: false, mode: 'browser' }), false)
})

test('端末の種類を見分けること', () => {
  const platform = (userAgent, maxTouchPoints) =>
    watchInstall(browser({ userAgent, maxTouchPoints }), () => {}).state().platform
  assert.equal(platform(IPHONE, 5), 'ios')
  assert.equal(platform(MAC_SAFARI, 5), 'ios')
  assert.equal(platform(MAC_SAFARI, 0), 'mac-safari')
  assert.equal(platform(MAC_CHROME, 0), 'pc')
  assert.equal(platform(ANDROID, 5), 'android')
})
