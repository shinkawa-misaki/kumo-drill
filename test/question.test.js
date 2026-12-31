import test from 'node:test'
import assert from 'node:assert/strict'
import { createQuestion, isCorrect, shuffleChoices } from '../src/domain/question.js'
import { rawQuestion, seededRandom } from './helpers.js'

test('正しい形の問題を作れること', () => {
  const question = createQuestion(rawQuestion())
  assert.equal(question.stem, '問題文')
  assert.equal(isCorrect(question, 0), true)
  assert.equal(isCorrect(question, 1), false)
})

for (const [name, overrides] of [
  ['選択肢が3つ', { choices: ['a', 'b', 'c'] }],
  ['選択肢が5つ', { choices: ['a', 'b', 'c', 'd', 'e'] }],
  ['選択肢が重複', { choices: ['a', 'a ', 'c', 'd'] }],
  ['選択肢が空文字', { choices: ['a', ' ', 'c', 'd'] }],
  ['選択肢が文字列でない', { choices: ['a', 1, 'c', 'd'] }],
  ['正解の位置が範囲外', { answerIndex: 4 }],
  ['正解の位置が整数でない', { answerIndex: 0.5 }],
  ['正解の位置が文字列', { answerIndex: '0' }],
  ['知らない分野', { domain: 'unknown' }],
  ['知らない種類', { kind: 'unknown' }],
  ['問題文が空', { stem: '  ' }],
  ['解説がない', { explanation: undefined }],
  ['カードがない', { card: undefined }],
  ['カードの裏が空', { card: { front: '表', back: '' } }],
  ['IDがない', { id: '' }],
]) {
  test(`${name}の問題は作れないこと`, () => {
    assert.throws(() => createQuestion(rawQuestion(overrides)), /問題/)
  })
}

test('問題そのものがオブジェクトでなければ作れないこと', () => {
  assert.throws(() => createQuestion(null), /問題/)
})

test('出典はAWSのhttpsのURLだけを残すこと', () => {
  const urlOf = (sourceUrl) => createQuestion(rawQuestion({ sourceUrl })).sourceUrl
  assert.equal(urlOf('https://aws.amazon.com/s3/'), 'https://aws.amazon.com/s3/')
  assert.equal(urlOf('https://docs.aws.amazon.com/s3/'), 'https://docs.aws.amazon.com/s3/')
  assert.equal(urlOf('javascript:alert(1)'), null)
  assert.equal(urlOf('http://aws.amazon.com/'), null)
  assert.equal(urlOf('https://evil.example/aws.amazon.com'), null)
  assert.equal(urlOf('https://evil-aws.amazon.com.example/'), null)
  assert.equal(urlOf('https://evilaws.amazon.com/'), null)
  assert.equal(urlOf('https://'), null)
  assert.equal(urlOf(undefined), null)
})

test('AI予想の問題は、根拠のURLがなければ作れないこと', () => {
  assert.throws(() => createQuestion(rawQuestion({ kind: 'ai', sourceUrl: null })), /根拠/)
  assert.doesNotThrow(() => createQuestion(rawQuestion({ kind: 'exam', sourceUrl: null })))
})

test('選択肢を並べ替えても正解の中身は変わらないこと', () => {
  const question = createQuestion(rawQuestion())
  const positions = new Set()
  const random = seededRandom()
  for (let i = 0; i < 50; i++) {
    const shuffled = shuffleChoices(question, random)
    assert.equal(shuffled.choices[shuffled.answerIndex], '正解')
    assert.deepEqual([...shuffled.choices].sort(), [...question.choices].sort())
    positions.add(shuffled.answerIndex)
  }
  assert.equal(positions.size, 4)
})
