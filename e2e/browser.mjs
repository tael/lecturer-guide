// 새 패키지 없이 설치된 Chrome 을 띄워 DevTools 프로토콜로 다루고, dist 를 임시 포트에 띄운다
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml' }
const WAIT = 8_000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** dist 를 빌드한 base 경로 아래에 띄운다 */
export async function serve(dist) {
  const index = await readFile(join(dist, 'index.html'), 'utf8').catch(() => { throw new Error('dist 가 없습니다. npm run build 를 먼저 실행하세요.') })
  const base = index.match(/src="([^"]*\/)assets\//)?.[1] ?? '/'
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const file = resolve(dist, decodeURIComponent(pathname).slice(base.length) || 'index.html')
    try {
      if (!pathname.startsWith(base) || !file.startsWith(dist + sep)) throw new Error('범위 밖')
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch {
      res.writeHead(404).end()
    }
  })
  await new Promise((ok, no) => server.once('error', no).listen(0, '127.0.0.1', ok))
  return { url: `http://127.0.0.1:${server.address().port}${base}`, close: () => { server.closeAllConnections(); server.close() } }
}

function findChrome() {
  const list = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ]
  const path = list.find((p) => p && existsSync(p))
  if (!path) throw new Error('Chrome 을 찾지 못했습니다. CHROME_PATH 에 실행 파일 경로를 적어 주세요.')
  return path
}

/** 임시 프로필로 Chrome 을 띄운다. 포트 대신 파이프로 이어 다른 Chrome 과 섞이지 않는다 */
export async function launch() {
  const path = findChrome()
  const profile = await mkdtemp(join(tmpdir(), 'lecturer-guide-e2e-'))
  const chrome = spawn(path, [
    '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-mock-keychain', '--password-store=basic', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
  const [, , , input, output] = chrome.stdio
  const calls = new Map()
  const listeners = new Set()
  let id = 0
  let dead
  const die = (reason) => {
    dead ??= new Error(reason)
    for (const { no } of calls.values()) no(dead)
    calls.clear()
  }
  const exited = new Promise((r) => chrome.once('close', r))
  chrome.once('error', (e) => die(`Chrome 을 띄우지 못했습니다 : ${e.message}`))
  chrome.once('exit', (code) => die(`Chrome 이 끝났습니다(${code})`))
  input.on('error', () => {})
  let rest = Buffer.alloc(0)
  output.on('data', (chunk) => {
    rest = Buffer.concat([rest, chunk])
    for (let end = rest.indexOf(0); end >= 0; end = rest.indexOf(0)) {
      const message = JSON.parse(rest.subarray(0, end).toString())
      rest = rest.subarray(end + 1)
      const call = calls.get(message.id)
      if (!call) { listeners.forEach((f) => f(message)); continue }
      calls.delete(message.id)
      if (message.error) call.no(new Error(`${call.method} : ${message.error.message}`))
      else call.ok(message.result)
    }
  })
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    if (dead) return no(dead)
    calls.set(++id, { ok, no, method })
    input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`)
  })
  const close = async () => {
    if (chrome.pid && chrome.exitCode === null) {
      // 정상 종료를 먼저 부탁하고, 끝나지 않으면 강제로 끝낸다
      send('Browser.close').catch(() => {})
      if (await Promise.race([exited.then(() => false), sleep(3_000).then(() => true)])) { chrome.kill('SIGKILL'); await exited }
    }
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  }
  return { send, on: (f) => listeners.add(f), off: (f) => listeners.delete(f), close, kill: () => chrome.kill('SIGKILL') }
}

/** 저장 공간이 따로인 새 창. now 는 페이지가 읽을 시각이고, setup 은 페이지보다 먼저 실행할 코드다 */
export async function openPage(chrome, { width, height, now, setup = '' }) {
  const { browserContextId } = await chrome.send('Target.createBrowserContext')
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true })
  const send = (method, params) => chrome.send(method, params, sessionId)
  const errors = []
  const listen = ({ method, params, sessionId: from }) => {
    if (from !== sessionId) return
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
    if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(params.type)) errors.push(params.args.map((a) => a.value ?? a.description).join(' '))
    if (method === 'Log.entryAdded' && params.entry.level === 'error') errors.push(`${params.entry.text} ${params.entry.url ?? ''}`)
    if (method === 'Fetch.requestPaused') {
      // 바깥 글꼴은 빈 파일로 답해, 인터넷이 없어도 결과가 같게 한다
      const { requestId, request } = params
      const local = /^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(request.url)
      const reply = local ? send('Fetch.continueRequest', { requestId })
        : send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/css' }], body: '' })
      reply.catch(() => {})
    }
  }
  chrome.on(listen)
  const shift = `(() => { const Real = Date, gap = ${now.getTime()} - Real.now()
    globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + gap) } static now() { return Real.now() + gap } } })();`
  await Promise.all([
    send('Page.enable'), send('Runtime.enable'), send('Log.enable'), send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }),
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 }),
    send('Emulation.setFocusEmulationEnabled', { enabled: true }),
    send('Page.addScriptToEvaluateOnNewDocument', { source: shift + setup }),
  ])

  /** 페이지에서 함수를 실행한다. 인자는 JSON 으로 넘기고, 요소는 넘겨받을 수 없어 있으면 true 로 바꾼다 */
  const run = async (fn, ...args) => {
    const expression = `Promise.resolve((${fn})(...${JSON.stringify(args)})).then((v) => (v instanceof Node ? true : v))`
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  /** 참이 될 때까지 기다린다. 페이지를 옮기는 중의 오류는 다시 시도한다 */
  const until = async (what, fn, ...args) => {
    const end = Date.now() + WAIT
    let last
    while (Date.now() < end) {
      try {
        const value = await run(fn, ...args)
        if (value) return value
        last = undefined
      } catch (e) { last = e }
      await sleep(40)
    }
    throw new Error(`${what} : ${WAIT / 1000}초 안에 확인하지 못했습니다${last ? ` (${last.message})` : ''}`)
  }
  const goto = async (url) => {
    await run(() => { globalThis.leaving = true })
    await send('Page.navigate', { url })
    await until('페이지 열기', () => !globalThis.leaving && document.readyState === 'complete' && document.querySelector('main') !== null)
  }
  const reload = async () => {
    await run(() => { globalThis.leaving = true })
    await send('Page.reload')
    await until('새로고침', () => !globalThis.leaving && document.readyState === 'complete' && document.querySelector('main') !== null)
  }
  /** 실제 마우스로 누른다. 다른 요소에 가려 누를 수 없으면 실패한다. find 는 요소를 돌려주는 함수다 */
  const click = async (what, find, ...args) => {
    const at = await until(`${what} 누르기`, `(...a) => {
      const el = (${find})(...a)
      if (!el || el.disabled) return
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
      const r = el.getBoundingClientRect()
      const x = r.x + r.width / 2, y = r.y + r.height / 2
      return r.width > 0 && el.contains(document.elementFromPoint(x, y)) && { x, y }
    }`, ...args)
    const mouse = (type) => send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 })
    await mouse('mousePressed')
    await mouse('mouseReleased')
  }
  const press = async (key, code) => {
    const event = { key, code: key, windowsVirtualKeyCode: code }
    await send('Input.dispatchKeyEvent', { type: 'keyDown', ...event })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...event })
  }
  const type = (text) => send('Input.insertText', { text })
  const close = async () => { chrome.off(listen); await chrome.send('Target.disposeBrowserContext', { browserContextId }) }
  return { send, run, until, goto, reload, click, press, type, close, errors, width }
}
