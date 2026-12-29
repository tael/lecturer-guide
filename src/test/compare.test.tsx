import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { degreeLines, docLines } from '@/compare'
import { badge, notices } from '@/notices'
import { docKey, requiredDocs } from '@/prep'
import { useStore } from '@/store'
import type { Notice } from '@/types'

// 실제 공고의 내용이나 건수에 묶이지 않게, 실제 공고 대신 정해 둔 공고 5건을 쓴다
const make = (i: number, more: Partial<Notice> = {}): Notice => ({
  id: `n${i}`, univ: `시험${i}대학교`, unit: '교무처', region: '서울', jobType: '강사', checkedAt: '2026-12-29',
  start: '2026-12-20T09:00:00+09:00', end: `2027-01-0${i}T17:00:00+09:00`,
  applyUrl: 'https://example.ac.kr', sourceUrl: 'https://example.ac.kr', how: '온라인 접수', cautions: [], requirements: [], docs: ['이력서', '강의계획서'],
  courses: [
    { name: `과목${i}`, area: '인문', field: '철학', degree: '박사', when: '월', hours: 3, note: '', count: 1 },
    { name: `실습${i}`, area: '예체능', field: '음악', degree: '박사', when: '화', hours: 3, note: '', count: 1 },
  ],
  ...more,
})
const now = new Date('2026-12-29T12:00:00+09:00')
const real = [...notices]
beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ['Date'] })
  notices.splice(0, notices.length, make(1), make(2, { pay: '시간당 5만원', cautions: ['우편 접수 불가'] }), make(3), make(4), make(5))
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
})
afterEach(() => { notices.splice(0, notices.length, ...real); vi.useRealTimers() })

const visit = (query: string) => { history.replaceState(null, '', `/${query}`); return render(<App />) }
const pick = (i: number) => {
  const button = within(screen.getByRole('article', { name: new RegExp(`시험${i}대학교`) })).getByRole('button', { name: '비교' })
  fireEvent.click(button)
  return button
}
const picked = () => new URLSearchParams(location.search).getAll('compare')
const board = () => screen.queryByRole('dialog', { name: '공고 비교' })
const rowNames = () => within(board()!).getAllByRole('rowheader').map((r) => r.textContent)

test('공고를 담아 나란히 비교하고 다른 줄만 보며, 비교 링크로 열어도 같다', async () => {
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  const first = visit('')
  pick(2)
  expect(screen.queryByRole('button', { name: '비교하기' })).toBeNull()
  expect(pick(1)).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(screen.getByRole('button', { name: '비교하기' }))
  const all = ['마감', '모집 유형', '지원 자격', '학위 조건', '주당 시수', '보수·처우', '전형 일정', '준비 서류', '접수 주의사항']
  expect(rowNames()).toEqual(all)
  const cells = within(within(board()!).getByRole('row', { name: /^보수·처우/ })).getAllByRole('cell')
  expect(cells.map((c) => c.textContent)).toEqual(['시간당 5만원', '공고에 없음'])
  expect(within(board()!).getByText(badge(notices[0], now))).toBeInTheDocument()
  fireEvent.click(screen.getByRole('checkbox', { name: '값이 다른 줄만 보기' }))
  expect(rowNames()).toEqual(['마감', '보수·처우', '접수 주의사항'])
  fireEvent.click(screen.getByRole('button', { name: '비교 링크 복사' }))
  expect(await screen.findByText('비교 링크를 복사했습니다')).toBeInTheDocument()
  const { search } = new URL(writeText.mock.calls[0][0])
  writeText.mockRestore()
  first.unmount()

  visit(`${search}&compare=none&compare=n1`)
  expect(picked()).toEqual(['n2', 'n1'])
  expect(rowNames()).toEqual(all)
})

test('5번째는 담지 않고 이유를 알리며, 빼거나 닫아도 초점이 이어지고 뒤로 가기로 닫힌다', () => {
  visit('')
  for (const i of [1, 2, 3, 4]) pick(i)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(pick(5)).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('alert')).toHaveTextContent('4건까지 비교할 수 있어 시험5대학교')
  expect(picked()).toEqual(['n1', 'n2', 'n3', 'n4'])
  pick(4)
  expect(screen.queryByRole('alert')).toBeNull()

  const before = location.search
  const open = () => fireEvent.click(screen.getByRole('button', { name: '비교하기' }))
  open()
  history.replaceState(null, '', before)
  act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
  expect(board()).toBeNull()
  open()
  // Esc 를 누르면 브라우저가 창을 닫고 close 를 보낸다
  act(() => { (board() as HTMLDialogElement).close() })
  expect(board()).toBeNull()
  expect(screen.getByRole('button', { name: '비교하기' })).toHaveFocus()
  expect(picked()).toHaveLength(3)

  open()
  const remove = (i: number) => screen.getByRole('button', { name: new RegExp(`시험${i}대학교.*비교에서 빼기`) })
  fireEvent.click(remove(1))
  expect(remove(2)).toHaveFocus()
  fireEvent.click(remove(2))
  expect(screen.queryByRole('checkbox', { name: '값이 다른 줄만 보기' })).toBeNull()
  fireEvent.click(remove(3))
  expect(board()).toBeNull()
  expect(picked()).toEqual([])
  expect(screen.getByText(/^공고 \d+건, /)).toHaveFocus()
})

const menu = (name: string) => within(screen.getByRole('navigation', { name: '메뉴' })).getByRole('button', { name })
/** 브라우저가 다른 기록으로 옮긴 것처럼 주소를 바꾸고 popstate 를 보낸다 */
const travel = (search: string) => {
  history.replaceState(null, '', search)
  act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
}

test('뒤로 가도 고른 공고가 남고, 비운 뒤 앞으로 가도 비교 창이 다시 열리지 않는다', () => {
  visit('')
  const before = location.search
  fireEvent.click(menu('저장'))
  fireEvent.click(menu('공고'))
  pick(1)
  pick(2)
  travel(before)
  expect(picked()).toEqual(['n1', 'n2'])
  expect(screen.getByText('비교할 공고 2/4')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: '비교하기' }))
  const opened = location.search
  fireEvent.click(screen.getByRole('button', { name: '닫기' }))
  fireEvent.click(screen.getByRole('button', { name: '비우기' }))
  travel(opened)
  expect(board()).toBeNull()
  expect(picked()).toEqual([])
})

test('비교 창이 열린 기록으로 돌아가도 조건이 바뀌었으면 그 사이 제출 완료한 공고를 뺀다', () => {
  notices[1] = make(2, { end: notices[0].end })
  visit(`?${new URLSearchParams([['status', '마감 임박'], ['compare', 'n1'], ['compare', 'n2'], ['board', 'open']])}`)
  const opened = location.search
  const card = (i: number) => document.getElementById(`notice-n${i}`)
  expect(card(1)).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '닫기' }))
  fireEvent.click(menu('저장'))
  act(() => useStore.setState({ progress: { n1: 'submitted' } }))
  travel(opened)
  expect(board()).not.toBeNull()
  expect(card(2)).not.toBeNull()
  expect(card(1)).toBeNull()
})

test('마감과 남은 날이 같아도 접수 시작 시각이 다르면 다른 줄로 본다', () => {
  const end = '2027-01-08T17:00:00+09:00'
  notices.splice(0, 2, make(1, { start: '2027-01-02T09:00:00+09:00', end }), make(2, { start: '2027-01-02T14:00:00+09:00', end }))
  visit('?compare=n1&compare=n2&board=open')
  fireEvent.click(screen.getByRole('checkbox', { name: '값이 다른 줄만 보기' }))
  expect(rowNames()).toEqual(['마감'])
})

test('일부 과목의 학위 조건에는 과목 수를 붙이고, 서류는 체크와 제출 상태에 따라 센다', () => {
  const n = make(1, { conditionalDocs: [{ doc: '강의계획서' }] })
  expect(degreeLines(n)).toEqual(['박사 필수'])
  expect(degreeLines({ ...n, courses: [n.courses[0], { ...n.courses[1], degree: '석사' }] })).toEqual(['박사 필수 (과목 1개)', '석사 가능 (과목 1개)'])
  const state = { progress: {}, steps: [], done: [] as string[] }
  expect(docLines(n, state, now)).toEqual(['필수 서류 1개', '남은 서류 1개', '해당하면 내는 서류 1개'])
  const done = requiredDocs(n, []).required.map((d) => docKey(n, d))
  expect(docLines(n, { ...state, done }, now)[1]).toBe('필수 서류 준비됨')
  expect(docLines(n, { ...state, progress: { n1: 'submitted' } }, now)[1]).toBe('제출 완료')
  expect(docLines(n, state, new Date(n.end))).toEqual(['필수 서류 1개', '해당하면 내는 서류 1개'])
})
