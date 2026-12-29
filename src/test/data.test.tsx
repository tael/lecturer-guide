import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { thumbOf } from '@/images'
import { excluded, notices, splitNote } from '@/notices'
import { useStore } from '@/store'
import { AREAS } from '@/types'

// 실제 공고 전체를 읽는다. 공고가 늘어도 통과하도록 건수나 대학 이름을 기대값에 적지 않는다
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-29T12:00:00+09:00'), toFake: ['Date'] })
  history.replaceState(null, '', '/')
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
})
afterEach(() => { vi.useRealTimers() })

test('모든 공고가 계열, 모집 유형, 서류 이름의 규칙을 지킨다', () => {
  const DATE = /^\d{4}-\d{2}-\d{2}$/
  expect(new Set(notices.map((n) => n.id)).size).toBe(notices.length)
  for (const n of notices) {
    expect(n.jobType, n.id).toBeTruthy()
    expect(new Set(n.docs).size, n.id).toBe(n.docs.length)
    expect(new Set(n.requirements).size, n.id).toBe(n.requirements.length)
    for (const { doc } of [...(n.conditionalDocs ?? []), ...(n.waivers ?? []), ...(n.sharedDocs ?? [])]) expect(n.docs, n.id).toContain(doc)
    for (const p of n.process ?? []) for (const d of [p.date, p.endDate]) if (d !== undefined) expect(d, n.id).toMatch(DATE)
    for (const c of n.courses) {
      expect(AREAS, c.name).toContain(c.area)
      if (c.hours !== undefined) expect(c.hours, c.name).toBeGreaterThan(0)
      if (c.fit) expect(c.area, c.name).toBe('교육')
      const { code, rest } = splitNote(c.note)
      expect([code, ...rest].filter(Boolean).join(' · ')).toBe(c.note)
    }
  }
})

test('인문, 사회·경영, 외국어, 교양 지원자가 자기 계열 과목을 찾을 수 있다', () => {
  for (const area of ['인문', '사회·경영', '외국어', '교양'] as const) {
    expect(notices.some((n) => n.courses.some((c) => c.area === area)), area).toBe(true)
  }
})

test('예체능, 공학·IT, 의약·보건, 자연 지원자와 겸임 지원자가 자기 공고를 찾을 수 있다', () => {
  for (const area of ['예체능', '공학·IT', '의약·보건', '자연'] as const) {
    expect(notices.some((n) => n.courses.some((c) => c.area === area)), area).toBe(true)
  }
  const adjunct = notices.filter((n) => n.jobType.includes('겸임'))
  expect(adjunct.length).toBeGreaterThan(0)
  // 겸임은 본직 요건을 모르면 지원할 수 있는지 판단할 수 없다
  for (const n of adjunct) expect(n.requirements.some((r) => /소속기관|본직|재직/.test(r)), n.id).toBe(true)
})

test('한 공고 안에서 과목 이름이 겹치지 않는다', () => {
  for (const n of notices) expect(new Set(n.courses.map((c) => c.name)).size, n.id).toBe(n.courses.length)
})

test('모든 공고는 접수 기간이 바르고 대학 공고로 연결되며, 실은 대학은 제외 목록에 없다', () => {
  for (const n of notices) {
    expect(Date.parse(n.start), n.id).toBeLessThan(Date.parse(n.end))
    expect(n.checkedAt, n.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(new URL(n.applyUrl).protocol, n.id).toMatch(/^https?:$/)
    expect(new URL(n.sourceUrl).hostname, n.id).toMatch(/\.(ac\.)?kr$/)
    expect(n.sourceUrl, n.id).not.toMatch(/hibrain|jinhakpro|kcue/)
    expect(n.courses.length, n.id).toBeGreaterThan(0)
    expect(excluded.map((x) => x.univ), n.id).not.toContain(n.univ)
  }
})

test('썸네일이 없는 공고도 같은 자리에 아이콘이 있는 카드로 보인다', () => {
  const id = 'no-thumbnail'
  notices.push({ ...notices[0], id, univ: '그림없는대학교' })
  try {
    render(<App />)
    expect(screen.getAllByRole('article', { hidden: true })).toHaveLength(notices.length)
    for (const n of notices) {
      const card = document.getElementById(`notice-${n.id}`)!
      expect(Boolean(card.querySelector('img')), n.id).toBe(Boolean(thumbOf(n.id)))
      expect(Boolean(card.querySelector('.lucide-graduation-cap')), n.id).toBe(!thumbOf(n.id))
    }
  } finally {
    notices.pop()
  }
})
