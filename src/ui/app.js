import {
  labelOf,
  labelQuestion,
  unknownAmong,
  unknownQuestions,
} from '../application/label-question.js'
import { mistakenQuestions, recordAnswer } from '../application/record-answer.js'
import {
  retryUnknown,
  startFromBank,
  startFromMistakes,
  startFromRecords,
  startFromUnknown,
  startWithGenerated,
} from '../application/start-quiz.js'
import { pastResults, recordResult } from '../application/session-results.js'
import { countRecords, recordedQuestions } from '../application/study-record.js'
import * as Session from '../domain/quiz-session.js'
import { saveApp } from '../infrastructure/app-download.js'
import { createBrowserStorage } from '../infrastructure/browser-storage.js'
import { createClaudeQuestionGenerator } from '../infrastructure/claude-question-generator.js'
import { watchInstall } from '../infrastructure/install.js'
import { prepareOffline } from '../infrastructure/offline.js'
import { loadQuestionBank } from '../infrastructure/question-bank.js'
import { generatingScreen } from './generating-screen.js'
import { homeScreen } from './home-screen.js'
import { installScreen } from './install-screen.js'
import { quizScreen } from './quiz-screen.js'
import { recordsScreen } from './records-screen.js'
import { resultScreen } from './result-screen.js'
import { generationNotice } from './view-model.js'

// この画面では、もう一度頼んでも必ず断られるエラー
const PERMANENT_ERRORS = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled']

const openLocalStorage = () => {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const root = document.getElementById('app')
const storage = createBrowserStorage(openLocalStorage())
const random = Math.random
const deps = {
  bank: loadQuestionBank(),
  history: storage,
  labels: storage,
  mistakes: storage,
  corrects: storage,
  tallies: storage,
  results: storage,
  now: Date.now,
  random,
  generator: null,
}

let settings = storage.loadSettings()
let pane = 0
let recordGroup = 'mistaken'
let screen = 'home'
let downloads = null
let offlineReady = false
let home = null
let installing = null

// 端末に入れて使う版の目印。sw.js も、この版だけに置く
const installable = document.querySelector('link[rel="manifest"]') !== null
const installer = installable ? watchInstall(window, () => refreshInstall()) : null

const canInstall = () => installer !== null && !installer.state().installed

const refreshAvailable = () =>
  home?.setAvailable({
    generate: deps.generator !== null,
    save: downloads !== null,
    offline: offlineReady,
    install: canInstall(),
  })

const refreshInstall = () => {
  refreshAvailable()
  installing?.setState(installer.state())
}

const show = (name, element) => {
  screen = name
  root.replaceChildren(element)
  window.scrollTo(0, 0)
  element.querySelector('h1')?.focus({ preventScroll: true })
}

const showHome = () => {
  const savedSession = storage.loadSession()
  home = homeScreen({
    settings,
    savedSession,
    countMistakes: () => mistakenQuestions(deps, settings).length,
    countUnknown: () => unknownQuestions(deps, settings).length,
    onChange: (change) => {
      settings = { ...settings, ...change }
      storage.saveSettings(settings)
    },
    onStart: () => showQuiz(startFromBank(deps, settings)),
    onStartMistakes: () => showQuiz(startFromMistakes(deps, settings)),
    onStartUnknown: () => showQuiz(startFromUnknown(deps, settings)),
    onGenerate: generate,
    onResume: () => resume(savedSession),
    onSaveApp: () => saveApp(downloads),
    onShowInstall: showInstall,
    onShowRecords: showRecords,
  })
  refreshAvailable()
  show('home', home.element)
}

const showRecords = () =>
  show(
    'records',
    recordsScreen({
      count: settings.count,
      savedSession: storage.loadSession(),
      initialGroup: recordGroup,
      getCounts: () => countRecords(deps),
      getQuestions: (group) => recordedQuestions(deps, group),
      getTallies: () => storage.loadTallies(),
      results: pastResults(deps),
      getLabel: (question) => labelOf(deps, question),
      onLabel: (question, label) => labelQuestion(deps, question, label),
      onGroupChange: (group) => {
        recordGroup = group
      },
      onStart: (group) => showQuiz(startFromRecords(deps, group, settings.count)),
      onHome: showHome,
    })
  )

const showInstall = () => {
  installing = installScreen({
    state: installer.state(),
    onInstall: () => installer.install(),
    onSkip: () => {
      storage.skipInstall()
      showHome()
    },
  })
  show('install', installing.element)
}

const showQuiz = (session, { notice = null } = {}) => {
  storage.saveSession(session)
  show(
    'quiz',
    quizScreen({
      session,
      notice,
      initialPane: pane,
      getLabel: (question) => labelOf(deps, question),
      onLabel: (question, label) => labelQuestion(deps, question, label),
      onAnswer: (question, choiceIndex) => recordAnswer(deps, question, choiceIndex),
      onUpdate: (updated) => {
        if (!Session.isFinished(updated)) return storage.saveSession(updated)
        // showResult は結果を見直すときにも通るため、成績は終わったこの時にだけ残す
        recordResult(deps, updated)
        showResult(updated)
      },
      onPaneChange: (index) => {
        pane = index
      },
      onQuit: showHome,
    })
  )
}

const showResult = (session) => {
  // 読み直しても結果を見直し、再挑戦できるように、終わった挑戦も残す
  storage.saveSession(session)
  show(
    'result',
    resultScreen({
      summary: Session.summarize(session),
      unknownCount: unknownAmong(deps, session.questions).length,
      onRetry: () => showQuiz(Session.retry(session, { random })),
      onRetryMistakes: () => showQuiz(Session.retryMistakes(session, { random })),
      onRetryUnknown: () => showQuiz(retryUnknown(deps, session)),
      onNew: () => (deps.generator ? generate() : showQuiz(startFromBank(deps, settings))),
      onHome: showHome,
    })
  )
}

const resume = (session) => (Session.isFinished(session) ? showResult(session) : showQuiz(session))

const generate = async () => {
  const total = settings.count
  const controller = new AbortController()
  let abandoned = false
  const { element, setProgress } = generatingScreen({
    total,
    onStartNow: () => controller.abort(),
    onBack: () => {
      abandoned = true
      controller.abort()
      showHome()
    },
  })
  show('generating', element)

  const started = await startWithGenerated(deps, {
    ...settings,
    onProgress: setProgress,
    signal: controller.signal,
    isAbandoned: () => abandoned,
  })
  if (started === null) return
  const { session, generatedCount, error } = started
  if (PERMANENT_ERRORS.includes(error)) deps.generator = null
  showQuiz(session, { notice: generationNotice({ generatedCount, total, error }) })
}

// claude.ai の外では使えない機能。つながったときだけ、ホームにボタンを足す
const connectClaude = async (name, enable) => {
  const capability = await window.claude?.use?.(name).catch(() => null)
  if (!capability) return
  enable(capability)
  refreshAvailable()
}

const connectOffline = async () => {
  if (!installable) return
  offlineReady = await prepareOffline(navigator)
  refreshAvailable()
}

// HTML に書くと、応答の遅い回線でフォントを待つ間、アプリが始まらない
const loadFonts = () => {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  // 付けないと、オフライン用に残すとき、読めたかどうかを確かめられない
  link.crossOrigin = 'anonymous'
  link.href =
    'https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&family=Zen+Maru+Gothic:wght@500;700&display=swap'
  document.head.append(link)
}

// 新しい版が公開されるとページが読み直されるため、挑戦中か結果の画面なら、そこに戻す
const start = (previous) => {
  const session = ['quiz', 'result'].includes(previous?.screen) ? storage.loadSession() : null
  pane = previous?.pane === 1 ? 1 : 0
  if (session) resume(session)
  else if (canInstall() && !storage.isInstallSkipped()) showInstall()
  else showHome()
  loadFonts()
  connectOffline()
  connectClaude('sample', (sample) => {
    deps.generator = createClaudeQuestionGenerator(sample)
  })
  connectClaude('downloads', (capability) => {
    downloads = capability
  })
}

const hot = window.claude?.hot
hot?.snapshot?.(() => ({ screen, pane }))
if (hot?.ready) hot.ready(start)
else start(hot?.data)
