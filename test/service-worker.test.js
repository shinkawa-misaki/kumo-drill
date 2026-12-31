import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { toServiceWorker } from '../scripts/pwa.js'

const source = await readFile(new URL('../pwa/sw.js', import.meta.url), 'utf8')
const SCOPE = 'https://example.test/kumo/'
const FONT = 'https://fonts.gstatic.com/s/a.woff2'
const urlOf = (request) => new URL(request.url ?? request, SCOPE).href

/** ブラウザの代わりに、通信と端末の保存場所を用意して動かす */
const launch = ({ html = '版1', stores = new Map(), network = {} } = {}) => {
  const handlers = {}
  const requested = []
  const fetch = async (request) => {
    requested.push(urlOf(request))
    const body = network[urlOf(request)]
    if (body === undefined) throw new TypeError('オフライン')
    return { ok: true, body, clone: () => ({ ok: true, body }) }
  }
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const store = stores.get(name)
    return {
      addAll: async (requests) => {
        for (const request of requests) store.set(urlOf(request), await fetch(request))
      },
      match: async (request) => store.get(urlOf(request)),
      put: async (request, response) => void store.set(urlOf(request), response),
    }
  }
  class Request {
    constructor(path, options) {
      Object.assign(this, options, { url: new URL(path, SCOPE).href })
    }
  }
  const self = {
    registration: { scope: SCOPE },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, handler) => (handlers[type] = handler),
  }
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
  }
  vm.runInNewContext(toServiceWorker(source, { './': html, 'icon.png': '絵' }), {
    self,
    caches,
    fetch,
    Request,
    URL,
  })
  const emit = async (type, event = {}) => {
    const pending = []
    let response
    handlers[type]({
      ...event,
      waitUntil: (promise) => pending.push(promise),
      respondWith: (promise) => (response = promise),
    })
    const result = await response
    await Promise.all(pending)
    return result
  }
  const request = (url, options = {}) =>
    emit('fetch', { request: { url: urlOf(url), method: 'GET', mode: 'cors', ...options } })
  return { emit, request, requested, stores, network }
}

const online = { [SCOPE]: '画面', [`${SCOPE}icon.png`]: '絵' }

test('一度入れたら、通信がなくても画面が開くこと', async () => {
  const app = launch({ network: { ...online } })
  await app.emit('install')
  await app.emit('activate')
  for (const url of Object.keys(app.network)) delete app.network[url]
  assert.equal((await app.request('./', { mode: 'navigate' })).body, '画面')
  assert.equal((await app.request('index.html?from=icon', { mode: 'navigate' })).body, '画面')
  assert.equal((await app.request('icon.png')).body, '絵')
})

test('ファイルがそろわなければ、入れたことにしないこと', async () => {
  const app = launch({ network: { [SCOPE]: '画面' } })
  await assert.rejects(app.emit('install'))
})

test('新しい版に替わったら、古い版だけを消すこと', async () => {
  const stores = new Map([['other-app', new Map()]])
  const first = launch({ stores, network: { ...online } })
  await first.emit('install')
  await first.emit('activate')
  const second = launch({ html: '版2', stores, network: { ...online, [SCOPE]: '新しい画面' } })
  await second.emit('install')
  await second.emit('activate')
  assert.equal((await second.request('./', { mode: 'navigate' })).body, '新しい画面')
  assert.equal(stores.size, 2)
  assert.ok(stores.has('other-app'))
})

test('一度読んだフォントは、版が替わっても通信せずに使えること', async () => {
  const stores = new Map()
  const app = launch({ stores, network: { ...online, [FONT]: '丸文字' } })
  assert.equal((await app.request(FONT)).body, '丸文字')
  const next = launch({ html: '版2', stores, network: { ...online } })
  await next.emit('install')
  await next.emit('activate')
  next.requested.length = 0
  assert.equal((await next.request(FONT)).body, '丸文字')
  assert.deepEqual(next.requested, [])
})

test('ほかのサイトや送信のリクエストには、手を出さないこと', async () => {
  const app = launch()
  assert.equal(await app.request('https://other.test/a'), undefined)
  assert.equal(await app.request('./', { method: 'POST' }), undefined)
})
