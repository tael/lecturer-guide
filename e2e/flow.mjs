// 첫 방문부터 공유까지를 실제 Chrome 에서 확인한다. npm run build 뒤에 npm run e2e
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { APPLICANTS, journey } from './applicants.mjs'
import { launch, openPage, serve } from './browser.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const SIZES = [{ width: 390, height: 844 }, { width: 1440, height: 900 }]
const LIMIT = 90_000
const KEY = 'lecturer-guide'

// 공고가 바뀌어도 접수 중인 공고가 있도록, 공고를 확인한 날의 정오로 시각을 고정한다
const { checkedAt, notices } = JSON.parse(await readFile(resolve(ROOT, 'src/data/notices.json'), 'utf8'))
const now = new Date(`${checkedAt}T12:00:00+09:00`)

// 페이지 안에서 쓰는 찾기 함수. 복사한 주소는 클립보드 대신 copied 에 남긴다
const setup = `
  globalThis.visible = (el) => el.checkVisibility()
  globalThis.button = (name, root = document) => [...root.querySelectorAll('button, summary')].find((b) => visible(b) && (b.getAttribute('aria-label') ?? b.textContent).trim().startsWith(name))
  globalThis.cards = () => [...document.querySelectorAll('article')].filter(visible)
  globalThis.found = () => Number([...document.querySelectorAll('[role=status]')].map((p) => p.textContent.match(/^공고 (\\d+)건, /)?.[1]).find(Boolean))
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { globalThis.copied = text } } })
`

/** 가로로 넘치거나, 좁은 화면의 버튼이 44px 보다 낮거나, 콘솔 오류가 있으면 실패한다 */
async function inspect(page, where) {
  const { overflow, out, low } = await page.run((width) => ({
    overflow: Math.max(document.documentElement.scrollWidth, innerWidth) - width,
    out: [...document.querySelectorAll('body *')].filter((e) => visible(e) && !e.closest('[role=region][tabindex]') && e.getBoundingClientRect().right > width + 1).slice(-3).map((e) => e.textContent.trim().slice(0, 30)),
    low: [...document.querySelectorAll('button, summary, select')].filter((b) => visible(b) && b.getBoundingClientRect().height < 43.9).map((b) => b.textContent.trim().slice(0, 30)),
  }), page.width)
  assert.ok(overflow <= 0, `${where} : 가로로 ${overflow}px 넘칩니다(${out.join(' / ')})`)
  if (page.width < 768) assert.deepEqual(low, [], `${where} : 높이가 44px 보다 낮은 버튼이 있습니다`)
  assert.deepEqual(page.errors, [], `${where} : 콘솔 오류가 있습니다`)
}

const isSaved = (id) => button('저장됨', document.getElementById(id)) !== undefined

async function flow(chrome, url, size) {
  const steps = []
  const open = async () => openPage(chrome, { ...size, now, setup })
  const page = await open()
  const step = async (name, run) => {
    try {
      await run()
      await inspect(page, name)
      steps.push(name)
    } catch (e) {
      throw new Error(`${size.width}px, ${name}\n  ${e.message}`)
    }
  }
  const menu = async (name) => {
    await page.click(`${name} 탭`, (n) => button(n, document.querySelector('nav')), name)
    await page.until(`${name} 탭 열기`, (n) => document.querySelector('nav [aria-current=page]')?.textContent.startsWith(n), name)
  }
  let first
  let doc

  await step('첫 방문', async () => {
    await page.goto(url)
    await page.click('관심 계열 건너뛰기', () => button('건너뛰기'))
    await page.until('질문이 사라지고 공고가 보임', () => !button('건너뛰기') && cards().length > 0 && found() > 0)
  })

  await step('필터', async () => {
    if (size.width < 1024) await page.click('필터 열기', () => button('필터'))
    const picked = await page.until('건수가 있는 지역', () => {
      const total = found()
      const chip = [...document.querySelectorAll('[role=group][aria-label=지역] button')].find((b) => { const n = parseInt(b.getAttribute('aria-description')); return n > 0 && n < total })
      return chip && { name: chip.firstChild.textContent.trim(), count: parseInt(chip.getAttribute('aria-description')) }
    })
    await page.click(`지역 ${picked.name}`, (n) => [...document.querySelectorAll('[role=group][aria-label=지역] button')].find((b) => b.firstChild.textContent.trim() === n), picked.name)
    await page.until('칩의 건수만큼 공고가 남고 주소에 조건이 적힘', ({ name, count }) => found() === count && new URLSearchParams(location.search).get('region') === name, picked)
    if (size.width < 1024) await page.click('결과 보기', () => button('결과 '))
    await page.click('검색창', () => document.querySelector('input[type=search]'))
    await page.type('없는과목이름')
    const back = await page.until('0건에서 검색어를 뺀 건수', () => found() === 0 && parseInt(button('검색어 "없는과목이름"')?.querySelector('b').textContent))
    await inspect(page, '결과 0건')
    await page.click('검색어 빼기', () => button('검색어 "없는과목이름"'))
    await page.until('알린 건수만큼 다시 나옴', (n) => found() === n && document.activeElement.textContent.startsWith('공고 '), back)
    await page.click('필터 초기화', () => button('필터 초기화'))
    await page.until('조건이 지워짐', () => !new URLSearchParams(location.search).has('region') && !button('필터 초기화'))
  })

  await step('저장', async () => {
    first = await page.until('서류가 있는 공고', () => cards().find((c) => c.querySelector('details input[type=checkbox]'))?.id)
    await page.click('저장', (id) => button('저장', document.getElementById(id)), first)
    await page.until('저장됨', `(id) => (${isSaved})(id) && button('저장 1', document.querySelector('nav'))`, first)
  })

  await step('서류 체크', async () => {
    await page.click('준비 서류 펴기', (id) => button('지원 자격과 준비 서류', document.getElementById(id)), first)
    const box = '(id) => [...document.getElementById(id).querySelectorAll("input[type=checkbox]")].find(visible)'
    doc = await page.until('서류 이름', `(id) => (${box})(id)?.closest('label').textContent`, first)
    await page.click('서류', box, first)
    await page.until('체크됨', `(id) => (${box})(id).checked`, first)
  })

  await step('새로고침 뒤 유지', async () => {
    await page.reload()
    await page.until('저장이 남음', isSaved, first)
    await menu('저장')
    await page.until('서류 체크가 남음', (id, name) => [...(document.getElementById(id)?.querySelectorAll('label') ?? [])].find((l) => l.textContent === name)?.querySelector('input').checked, first, doc)
    await inspect(page, '저장 탭')
    await menu('일정')
    await inspect(page, '일정 목록')
    await page.click('달력', () => button('달력'))
    await page.until('달력', () => document.querySelector('table'))
    await inspect(page, '일정 달력')
    await menu('공고')
  })

  let compared
  await step('비교', async () => {
    for (const i of [0, 1]) await page.click(`${i + 1}번째 비교`, (n) => button('비교', cards()[n]), i)
    await page.click('비교하기', () => document.getElementById('open-compare'))
    await page.until('비교 창에 공고 2건이 있고 초점이 창 안에 있음', () => {
      const dialog = document.querySelector('dialog[open]')
      return dialog?.querySelectorAll('thead th').length === 3 && dialog.contains(document.activeElement)
    })
    // 좁은 화면에서도 표는 창 안에서만 옆으로 넘어간다
    await inspect(page, '비교 창')
    await page.click('비교 링크 복사', () => button('비교 링크 복사', document.querySelector('dialog')))
    compared = await page.until('복사한 비교 주소', () => globalThis.copied)
    await page.press('Escape', 27)
    await page.until('닫힌 뒤 비교하기로 돌아온 초점', () => !document.querySelector('dialog') && document.activeElement.id === 'open-compare')
  })

  await step('공유 주소', async () => {
    await menu('저장')
    await page.click('옮기기와 공유 펴기', () => button('다른 기기로 옮기기와 공유'))
    await page.run(() => { globalThis.copied = '' })
    await page.click('저장 목록 링크 복사', () => button('저장 목록 링크 복사'))
    const shared = await page.until('복사한 저장 목록 주소', () => globalThis.copied)
    const friend = await open()
    try {
      await friend.goto(shared)
      await friend.until('받은 공고가 보임', (id) => cards().length === 1 && cards()[0].id === id, first)
      assert.ok(!(await friend.run(isSaved, first)), '받기만 했는데 저장되었습니다')
      await inspect(friend, '받은 저장 목록')
      await friend.goto(compared)
      await friend.until('받은 비교 창', () => document.querySelectorAll('dialog[open] thead th').length === 3)
      await inspect(friend, '받은 비교 창')
    } finally {
      await friend.close()
    }
  })

  await step('깨진 저장 값', async () => {
    await page.run((key) => localStorage.setItem(key, '{"state":{"saved":["'), KEY)
    await page.reload()
    await page.until('깨진 값 안내와 공고 화면', () => [...document.querySelectorAll('[role=alert]')].some((a) => a.textContent.includes('깨져')) && button('저장', document.querySelector('nav')))
  })
  await page.close()
  return steps
}

/** 보이는 글자 중 배경과의 명암비가 4.5 보다 낮은 것. 끈 버튼은 뺀다 */
const faint = () => {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
  const rgba = (color) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data] }
  const over = (top, under) => under.map((v, i) => v + (top[i] - v) * top[3] / 255)
  const light = (color) => {
    const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const behind = (el) => (el ? over(rgba(getComputedStyle(el).backgroundColor), behind(el.parentElement)) : [255, 255, 255])
  const ratio = (el, color) => {
    const back = behind(el)
    const [a, b] = [light(over(rgba(color), back)), light(back)].sort((x, y) => y - x)
    return (a + 0.05) / (b + 0.05)
  }
  const texts = [...document.querySelectorAll('body *')].filter((el) => visible(el) && !el.disabled && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()))
  const pairs = [
    ...texts.map((el) => [el.textContent.trim().slice(0, 20), ratio(el, getComputedStyle(el).color)]),
    ...[...document.querySelectorAll('[placeholder]')].filter(visible).map((el) => [el.placeholder, ratio(el, getComputedStyle(el, '::placeholder').color)]),
  ]
  return [...new Set(pairs.filter(([, r]) => r < 4.5).map(([text, r]) => `${text} ${r.toFixed(2)}`))]
}

const ids = notices.slice(0, 3).map((n) => n.id)
const query = (key, list) => list.map((id) => `${key}=${id}`).join('&')
const SCREENS = {
  '공고 목록': '?view=all', '추천 보기': '?view=fit', '결과 0건': '?view=all&q=없는과목이름&status=접수 중', 일정: '?tab=schedule', 저장: '?tab=saved',
  '비교 창': `?${query('compare', ids)}&board=open`, '받은 목록': `?${query('share', ids)}`,
}
// 1440px 화면을 200% 로 확대하면 720x450 이고, 320px 은 좁은 휴대폰과 400% 확대다. text 는 글자만 200% 로 키운 것이다
const ZOOMS = [
  { name: '200% 확대', width: 720, height: 450 }, { name: '폭 320px', width: 320, height: 640 },
  { name: '글자 200%', width: 1440, height: 900, text: true },
]

/** 확대해도 넘치지 않고 글자가 흐리지 않은지 모든 화면에서 본다 */
async function zoomed(chrome, url, { name, text, ...size }) {
  const stored = JSON.stringify({ state: { saved: ids, interest: '교육', progress: { [ids[1]]: 'submitted' }, memos: { [ids[0]]: '메모' } }, version: 0 })
  const page = await openPage(chrome, { ...size, now, setup: `${setup} if (location.protocol === 'http:') localStorage.setItem('${KEY}', ${JSON.stringify(stored)})` })
  const problems = []
  for (const [screen, search] of Object.entries(SCREENS)) {
    await page.goto(url + search)
    if (text) await page.run(() => { document.documentElement.style.fontSize = '200%' })
    await inspect(page, screen).catch((e) => problems.push(e.message))
    const pale = await page.run(faint)
    if (pale.length > 0) problems.push(`${screen} : 글자가 흐립니다(${pale.join(' / ')})`)
  }
  await page.close()
  if (problems.length > 0) throw new Error(`${name}\n  ${problems.join('\n  ')}`)
  return Object.keys(SCREENS)
}

/** 저장 공간이 가득 차도 이어서 쓰고, 목록 중간에서도 안내가 보이는지 본다 */
async function unsaved(chrome, url, size) {
  const page = await openPage(chrome, { ...size, now, setup: `${setup} globalThis.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException('', 'QuotaExceededError') }` })
  await page.goto(`${url}?view=all`)
  await page.click('마지막 공고 저장', () => button('저장', cards().at(-1)))
  await page.until('안내가 화면 안에 보임', () => {
    const r = document.querySelector('[data-storage-alert]')?.getBoundingClientRect()
    return button('저장됨') && r && r.top >= 0 && r.bottom <= innerHeight / 2
  })
  await inspect(page, '저장 실패 안내')
  await page.run(() => { Storage.prototype.setItem = globalThis.realSet })
  await page.click('다시 저장', () => button('다시 저장'))
  await page.until('다시 저장됨', (key) => !document.querySelector('[data-storage-alert]') && JSON.parse(localStorage.getItem(key)).state.saved.length === 1, KEY)
  await page.close()
  return ['저장 실패 안내', '다시 저장']
}

const site = await serve(resolve(ROOT, 'dist'))
let chrome
const stop = async () => { site.close(); await chrome?.close() }
// 중간에 끊어도 Chrome 과 임시 프로필을 남기지 않는다
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void stop().finally(() => process.exit(130)))
let timer
try {
  chrome = await launch()
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${LIMIT / 1000}초 안에 끝나지 않았습니다`)), LIMIT) })
  // 창마다 저장 공간이 따로라 함께 돌린다
  const jobs = [
    ...SIZES.map((s) => ({ name: `${s.width}px`, run: flow(chrome, site.url, s) })),
    ...SIZES.map((s) => ({ name: `${s.width}px 저장 실패`, run: unsaved(chrome, site.url, s) })),
    ...ZOOMS.map((z) => ({ name: z.name, run: zoomed(chrome, site.url, z) })),
    ...APPLICANTS.map((who) => ({ name: `390px ${who.name}`, run: journey(chrome, site.url, who, { ...SIZES[0], notices, now, setup, inspect }) })),
  ]
  const results = await Promise.race([Promise.allSettled(jobs.map((j) => j.run)), late])
  results.forEach((r, i) => console.log(r.status === 'fulfilled' ? `통과 ${jobs[i].name} : ${r.value.join(', ')}` : `실패 ${jobs[i].name} : ${r.reason.message}`))
  if (results.some((r) => r.status === 'rejected')) process.exitCode = 1
} catch (e) {
  console.error(`실패 ${e.message}`)
  process.exitCode = 1
} finally {
  clearTimeout(timer)
  await stop()
}
