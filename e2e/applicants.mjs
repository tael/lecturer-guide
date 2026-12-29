// 전공이 다른 지원자 5명이 처음 와서 찾고, 비교하고, 저장하고, 제출을 표시하기까지를 따라간다
import assert from 'node:assert/strict'
import { openPage } from './browser.mjs'

/** words 는 검색창에 넣는 말과, 공고 데이터에서 그 말로 나와야 하는 과목이다. 해당하는 공고가 없으면 그 말은 건너뛴다 */
export const APPLICANTS = [
  {
    name: '어문 박사', area: '인문', degree: '박사 필수',
    words: { 영문학: (n, c) => c.field === '영어영문', 국어국문학과: (n, c) => c.field === '국어국문' },
  },
  {
    name: '음악 실기', area: '예체능', degree: '석사 가능',
    words: { 음악학과: (n, c) => c.field === '음악', 피아노: (n, c) => c.name.includes('피아노') },
  },
  {
    name: '한국어 강사', area: '외국어', degree: '석사 가능',
    words: { '한국어 강사': (n, c) => c.field === '한국어' && n.jobType.includes('강사'), '시간제 강사': (n) => n.jobType.includes('시간제 강사') },
  },
  {
    name: '현직 개발자 겸임', area: '공학·IT', degree: '실무 경력 인정',
    words: { 겸임교수: (n) => /겸임교[수원]/.test(n.jobType), 겸임교원: (n) => /겸임교[수원]/.test(n.jobType), 컴퓨터공학과: (n, c) => c.field.startsWith('컴퓨터') },
  },
  {
    name: '간호', area: '의약·보건', degree: '석사 가능',
    words: { 간호학과: (n, c) => c.field === '간호' },
  },
]

const shownIds = () => cards().map((c) => c.id.replace('notice-', ''))

/** 한 단계가 틀려도 끝까지 따라간 뒤 틀린 곳을 모아 알린다 */
export async function journey(chrome, url, who, { notices, now, setup, inspect, ...size }) {
  const page = await openPage(chrome, { ...size, now, setup })
  const steps = []
  const problems = []
  const open = notices.filter((n) => now < new Date(n.end))
  const courses = (id) => notices.find((n) => n.id === id).courses
  const step = async (name, run) => {
    try {
      await run()
      await inspect(page, name)
      steps.push(name)
    } catch (e) { problems.push(`${name} : ${e.message}`) }
  }
  const menu = async (name) => {
    await page.click(`${name} 탭`, (n) => button(n, document.querySelector('nav')), name)
    await page.until(`${name} 탭 열기`, (n) => document.querySelector('nav [aria-current=page]')?.textContent.startsWith(n), name)
  }
  const firstCourse = (id) => page.until('카드의 첫 과목', (i) => document.getElementById(`notice-${i}`)?.querySelector('details.group summary .font-semibold')?.textContent, id)
  const areaOf = (id, shown) => courses(id).find((c) => shown === c.name || shown.startsWith(`${c.name} (`))?.area

  await step('첫 화면', async () => {
    await page.goto(url)
    await page.click('관심 계열', (area) => button(area), who.area)
    const [id] = await page.until('공고 목록', shownIds)
    assert.ok(!(await page.run(() => /교육공학 추천|추천순|추천 근거|1순위/.test(document.body.textContent))), '교육을 고르지 않았는데 교육공학 추천이 보입니다')
    if (open.some((n) => n.courses.some((c) => c.area === who.area))) assert.equal(areaOf(id, await firstCourse(id)), who.area, '관심 계열의 공고와 과목이 먼저 오지 않습니다')
  })

  for (const [word, fits] of Object.entries(who.words)) {
    const wanted = open.filter((n) => n.courses.some((c) => fits(n, c))).map((n) => n.id)
    if (wanted.length === 0) continue
    await step(`검색 ${word}`, async () => {
      await page.goto(`${url}?view=all`)
      await page.click('검색창', () => document.querySelector('input[type=search]'))
      await page.type(word)
      await page.until('검색어가 주소에 적힘', (w) => new URLSearchParams(location.search).get('q') === w, word)
      const ids = await page.run(shownIds)
      assert.deepEqual(wanted.filter((id) => !ids.includes(id)), [], '있는 공고가 검색에서 빠졌습니다')
    })
  }

  let picked = []
  await step('자격으로 좁히기', async () => {
    await page.goto(`${url}?${new URLSearchParams({ view: 'all', area: who.area, degree: who.degree })}`)
    const ids = await page.run(shownIds)
    assert.ok(ids.length > 0, `${who.area}, ${who.degree} 로 나오는 공고가 없습니다`)
    // 비교할 상대가 없으면 전체에서 하나를 더 고른다
    picked = [...new Set([...ids, ...open.map((n) => n.id)])].slice(0, 2)
  })

  await step('비교', async () => {
    await page.goto(`${url}?${new URLSearchParams([...picked.map((id) => ['compare', id]), ['board', 'open']])}`)
    const rows = await page.until('비교표', () => [...document.querySelectorAll('dialog[open] tbody th')].map((th) => th.textContent))
    await inspect(page, '비교 창')
    // 줄이 모자라도 다음 단계를 이어서 볼 수 있게 창부터 닫는다
    await page.press('Escape', 27)
    await page.until('창이 닫힘', () => !document.querySelector('dialog'))
    for (const name of ['지원 자격', '학위 조건', '주당 시수', '준비 서류']) assert.ok(rows.includes(name), `비교표에 ${name} 줄이 없습니다`)
  })

  await step('저장과 준비', async () => {
    await page.click('저장', (id) => button('저장', document.getElementById(`notice-${id}`)), picked[0])
    await menu('저장')
    const areas = courses(picked[0]).map((c) => c.area)
    if (areas.includes(who.area)) assert.equal(areaOf(picked[0], await firstCourse(picked[0])), who.area, '저장한 공고에서 관심 계열 과목이 먼저 오지 않습니다')
    await page.click('준비 중', (id) => button('준비 중', document.getElementById(`notice-${id}`).querySelector('[role=group][aria-label="지원 상태"]')), picked[0])
    await page.until('준비 중으로 옮겨짐', (id) => button('준비 중 1') && button('준비 중', document.getElementById(`notice-${id}`)).ariaPressed === 'true', picked[0])
  })

  await step('제출 완료', async () => {
    const { steps: parts } = notices.find((n) => n.id === picked[0])
    // 온라인과 이메일처럼 접수가 나뉜 공고는 단계를 모두 체크해야 제출 완료가 된다
    for (const part of parts ?? []) {
      await page.click(`접수 단계 ${part}`, (id, name) => [...document.getElementById(`notice-${id}`).querySelectorAll('[role=group][aria-label$="접수 단계"] label')].find((l) => l.textContent.trim() === name)?.querySelector('input'), picked[0], part)
    }
    if (!parts) await page.click('제출 완료', (id) => button('제출 완료', document.getElementById(`notice-${id}`)), picked[0])
    await page.until('제출 완료로 옮겨짐', () => button('제출 완료 1') && button('준비 중 0'))
  })

  await step('일정', async () => {
    await menu('일정')
    await page.until('제출 완료가 일정에도 보임', () => [...document.querySelectorAll('ol li')].some((li) => visible(li) && li.textContent.includes('제출 완료')))
  })
  await page.close()
  if (problems.length > 0) throw new Error(problems.join('\n  '))
  return steps
}
