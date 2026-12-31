import test from 'node:test'
import assert from 'node:assert/strict'
import { createClaudeQuestionGenerator } from '../src/infrastructure/claude-question-generator.js'
import { rawQuestion, seededRandom } from './helpers.js'

const PLAN = [
  { domain: 'secure', exam: 6, ai: 1 },
  { domain: 'resilient', exam: 0, ai: 1 },
]

const fromPrompt = (prompt, callNumber) => {
  const count = Number(prompt.match(/ちょうど (\d+) 問/)[1])
  const domain = prompt.match(/domain は "(\w+)"/)[1]
  return Array.from({ length: count }, (_, i) =>
    rawQuestion({ id: undefined, kind: undefined, domain, stem: `${callNumber}-${i}` })
  )
}

const fakeSample = (reply = fromPrompt, limits = {}) => {
  const calls = []
  let running = 0
  const sample = {
    maxRunning: 0,
    calls,
    limits: async () => limits,
    json: async (prompt, options) => {
      const callNumber = calls.push({ prompt, options })
      sample.maxRunning = Math.max(sample.maxRunning, ++running)
      await new Promise((resolve) => setImmediate(resolve))
      running--
      return reply(prompt, callNumber)
    },
  }
  return sample
}

let nextId = 0
const generatorOf = (sample) =>
  createClaudeQuestionGenerator(sample, { createId: () => `g${nextId++}`, random: seededRandom() })

test('割り振りどおりの分野と種類で問題を作ること', async () => {
  const { questions, error } = await generatorOf(fakeSample()).generate(PLAN)
  assert.equal(error, null)
  const count = (domain, kind) =>
    questions.filter((q) => q.domain === domain && q.kind === kind).length
  assert.equal(count('secure', 'exam'), 6)
  assert.equal(count('secure', 'ai'), 1)
  assert.equal(count('resilient', 'ai'), 1)
  assert.equal(new Set(questions.map(({ id }) => id)).size, 8)
})

test('1回の依頼は5問まで、同時の依頼は2つまでに抑えること', async () => {
  const sample = fakeSample()
  await generatorOf(sample).generate([{ domain: 'secure', exam: 19, ai: 0 }])
  assert.equal(sample.calls.length, 4)
  assert.equal(sample.maxRunning, 2)
  for (const { prompt } of sample.calls) {
    assert.ok(Number(prompt.match(/ちょうど (\d+) 問/)[1]) <= 5)
  }
})

test('同じ分野の依頼でも内容が重ならないように、依頼ごとに別のテーマを渡すこと', async () => {
  const sample = fakeSample()
  await generatorOf(sample).generate([{ domain: 'secure', exam: 10, ai: 0 }])
  assert.notEqual(sample.calls[0].prompt, sample.calls[1].prompt)
})

test('作り直すたびに、違うテーマから頼むこと', async () => {
  const sample = fakeSample()
  const generator = generatorOf(sample)
  for (let i = 0; i < 20; i++) await generator.generate([{ domain: 'secure', exam: 3, ai: 0 }])
  const themes = new Set(sample.calls.map(({ prompt }) => prompt.match(/テーマ: (.+)（/)[1]))
  assert.equal(themes.size, 4)
})

test('再生成で前と同じ答えが返らないように、キャッシュを使わないこと', async () => {
  const sample = fakeSample()
  await generatorOf(sample).generate(PLAN)
  assert.ok(sample.calls.every(({ options }) => options.cache === false))
})

test('Web検索は、使える環境のAI予想の問題だけで使うこと', async () => {
  const usesSearch = async (limits) => {
    const sample = fakeSample(fromPrompt, limits)
    await generatorOf(sample).generate(PLAN)
    return sample.calls.map(({ prompt, options }) => [
      prompt.includes('今後の出題を予想'),
      options.webSearch === true,
    ])
  }
  assert.ok((await usesSearch({ webSearch: { maxSearches: 3 } })).every(([ai, web]) => ai === web))
  assert.ok((await usesSearch({})).every(([, web]) => !web))
})

test('本番で実際に出た問題の再現を頼まないこと', async () => {
  const sample = fakeSample()
  await generatorOf(sample).generate(PLAN)
  assert.ok(sample.calls.every(({ prompt }) => prompt.includes('実際の試験問題を再現しない')))
})

test('壊れた問題は捨て、正しい問題だけを返すこと', async () => {
  const sample = fakeSample(() => [rawQuestion({ stem: 'よい問題' }), { stem: '壊れた問題' }, null])
  const { questions } = await generatorOf(sample).generate([{ domain: 'secure', exam: 3, ai: 0 }])
  assert.deepEqual(
    questions.map(({ stem }) => stem),
    ['よい問題']
  )
})

test('頼んだ数より多く返っても、頼んだ数だけ使うこと', async () => {
  const sample = fakeSample(() => [1, 2, 3].map((n) => rawQuestion({ stem: `${n}` })))
  const { questions } = await generatorOf(sample).generate([{ domain: 'secure', exam: 1, ai: 0 }])
  assert.equal(questions.length, 1)
})

test('問題文が同じ問題は1つにまとめること', async () => {
  const sample = fakeSample(() => [rawQuestion(), rawQuestion()])
  const { questions } = await generatorOf(sample).generate([{ domain: 'secure', exam: 2, ai: 0 }])
  assert.equal(questions.length, 1)
})

test('配列で返らなければ、問題なしとして扱うこと', async () => {
  const { questions } = await generatorOf(fakeSample(() => ({}))).generate(PLAN)
  assert.deepEqual(questions, [])
})

test('失敗したら新しい依頼を止め、できた分とエラーを返すこと', async () => {
  const sample = fakeSample((prompt, n) => {
    if (n === 2) throw { code: 'rate_limited', message: '' }
    return fromPrompt(prompt, n)
  })
  const { questions, error } = await generatorOf(sample).generate([
    { domain: 'secure', exam: 30, ai: 0 },
  ])
  assert.equal(error, 'rate_limited')
  assert.ok(sample.calls.length <= 3)
  assert.ok(questions.length >= 5)
})

test('1つの依頼のJSONが壊れていても、残りの依頼は続けること', async () => {
  const sample = fakeSample((prompt, n) => {
    if (n === 1) throw { code: 'invalid_json', message: '' }
    return fromPrompt(prompt, n)
  })
  const { questions, error } = await generatorOf(sample).generate([
    { domain: 'secure', exam: 15, ai: 0 },
  ])
  assert.equal(sample.calls.length, 3)
  assert.equal(questions.length, 10)
  assert.equal(error, null)
})

test('できた問題の数を進み具合として知らせること', async () => {
  const progress = []
  await generatorOf(fakeSample()).generate(PLAN, { onProgress: (n) => progress.push(n) })
  assert.equal(progress.at(-1), 8)
  assert.deepEqual(
    progress,
    [...progress].sort((a, b) => a - b)
  )
})

test('中止したら新しい依頼を出さないこと', async () => {
  const controller = new AbortController()
  const sample = fakeSample((prompt, n) => {
    controller.abort()
    return fromPrompt(prompt, n)
  })
  await generatorOf(sample).generate([{ domain: 'secure', exam: 30, ai: 0 }], {
    signal: controller.signal,
  })
  assert.ok(sample.calls.length <= 2)
})
