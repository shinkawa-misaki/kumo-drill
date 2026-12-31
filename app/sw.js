// アプリのファイルを端末に入れておき、通信がなくても開けるようにする。学習の記録はここでは扱わない
// VERSION と FILES は scripts/build.js が入れる
const VERSION = '2e05f07970d6'
const FILES = ["./","manifest.webmanifest","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png"]
const PREFIX = 'kumo-app-'
const APP = PREFIX + VERSION
const FONTS = 'kumo-fonts'
const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']

const install = async () => {
  const cache = await caches.open(APP)
  await cache.addAll(FILES.map((path) => new Request(path, { cache: 'reload' })))
  // 画面は 1 つの HTML で完結していて、開いている画面が古いファイルを読みにくることはない。
  // 待たずに切り替え、次に開いたときに新しい版を出す
  await self.skipWaiting()
}

const activate = async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(PREFIX) && key !== APP) await caches.delete(key)
  }
  await self.clients.claim()
}

const respondFromApp = async (request) => {
  const cache = await caches.open(APP)
  const key = request.mode === 'navigate' ? './' : request
  return (await cache.match(key, { ignoreSearch: true })) ?? fetch(request)
}

// 日本語のフォントは多くのファイルに分かれているため、画面で使った分だけを残す
const respondFont = async (event) => {
  const cache = await caches.open(FONTS)
  const saved = await cache.match(event.request, { ignoreVary: true })
  if (saved) return saved
  const response = await fetch(event.request)
  if (response.ok) event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}))
  return response
}

self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) => event.waitUntil(activate()))
self.addEventListener('fetch', (event) => {
  const { method, url } = event.request
  if (method !== 'GET') return
  if (FONT_ORIGINS.includes(new URL(url).origin)) event.respondWith(respondFont(event))
  else if (url.startsWith(self.registration.scope)) event.respondWith(respondFromApp(event.request))
})
