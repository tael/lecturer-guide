import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { notices } from '@/notices'
import { BROKEN_KEY, useHealth } from '@/storage'
import { useStore } from '@/store'
import type { Notice } from '@/types'

const KEY = 'lecturer-guide'
// 실제 공고의 내용이나 건수에 묶이지 않게 정해 둔 공고를 쓴다
const make = (id: string, region: string, jobType: string, end = '2027-01-08T17:00:00+09:00'): Notice => ({
  id, univ: `${id}대학교`, unit: '교무처', region, jobType, checkedAt: '2026-12-29', start: '2026-12-20T09:00:00+09:00', end,
  applyUrl: 'https://example.ac.kr', sourceUrl: 'https://example.ac.kr', how: '온라인 접수', cautions: [], requirements: [], docs: ['이력서'],
  courses: [{ name: '과목', area: '인문', field: '철학', degree: '박사', when: '월', note: '', count: 1 }],
})
const real = [...notices]
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-29T12:00:00+09:00'), toFake: ['Date'] })
  notices.splice(0, notices.length, make('가람', '서울', '강사'), make('나래', '대구', '겸임교원'), make('다온', '대구', '겸임교원'), make('라온', '부산', '강사', '2026-12-28T17:00:00+09:00'))
  localStorage.clear()
  useHealth.setState(useHealth.getInitialState(), true)
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  history.replaceState(null, '', '/')
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); notices.splice(0, notices.length, ...real) })

const visit = (query = '') => { history.replaceState(null, '', `/${query}`); return render(<App />) }
const card = (id: string) => within(screen.getByRole('article', { name: new RegExp(id) }))

test('저장이 막혀도 이어서 쓰고, 이유를 보고 다시 저장하면 그동안 고른 내용이 남는다', () => {
  visit()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new DOMException('full', 'QuotaExceededError') } })
  fireEvent.click(card('가람').getByRole('button', { name: '저장' }))
  expect(card('가람').getByRole('button', { name: '저장됨' })).toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('저장 공간이 모자라 저장하지 못했습니다')
  fireEvent.click(screen.getByRole('button', { name: '다시 저장' }))
  expect(screen.getByRole('alert')).toHaveTextContent('다시 시도했지만 저장하지 못했습니다')
  vi.unstubAllGlobals()
  fireEvent.click(screen.getByRole('button', { name: '다시 저장' }))
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('main')).toHaveFocus()
  expect(JSON.parse(localStorage.getItem(KEY)!).state.saved).toEqual(['가람'])
})

test('저장소를 읽지 못한 채 고른 내용은 전에 저장한 기록을 덮어쓰지 않고 합쳐진다', async () => {
  localStorage.setItem(KEY, JSON.stringify({ state: { saved: ['나래'], done: ['나래:이력서'] }, version: 0 }))
  const before = localStorage.getItem(KEY)
  const deny = () => { throw new DOMException('denied', 'SecurityError') }
  vi.stubGlobal('localStorage', { getItem: deny, setItem: deny })
  await useStore.persist.rehydrate()
  visit()
  expect(screen.getByRole('alert')).toHaveTextContent('저장을 막았습니다')
  fireEvent.click(card('가람').getByRole('button', { name: '저장' }))
  vi.unstubAllGlobals()
  expect(localStorage.getItem(KEY)).toBe(before)
  fireEvent.click(screen.getByRole('button', { name: '다시 저장' }))
  const { state } = JSON.parse(localStorage.getItem(KEY)!)
  expect([[...state.saved].sort(), state.done]).toEqual([['가람', '나래'], ['나래:이력서']])
})

test('깨진 저장 값은 읽을 수 있는 부분만 살리고, 원본은 지우라고 할 때까지 남긴다', async () => {
  const raw = JSON.stringify({ state: { saved: ['가람', 3], done: null, memos: { 가람: '전화 문의' }, view: 'all' }, version: 0 })
  localStorage.setItem(KEY, raw)
  await useStore.persist.rehydrate()
  visit()
  expect(card('가람').getByRole('button', { name: '저장됨' })).toBeInTheDocument()
  expect(useStore.getState().memos).toEqual({ 가람: '전화 문의' })
  expect(screen.getByRole('alert')).toHaveTextContent('저장한 공고, 서류 체크에서 읽을 수 없는 값만 빼고')
  fireEvent.click(card('나래').getByRole('button', { name: '저장' }))
  expect(localStorage.getItem(BROKEN_KEY)).toBe(raw)
  fireEvent.click(screen.getByRole('button', { name: '원본 지우고 안내 닫기' }))
  expect(localStorage.getItem(BROKEN_KEY)).toBeNull()

  localStorage.setItem(KEY, '{"state":{"saved":["가')
  await act(async () => { await useStore.persist.rehydrate() })
  expect(screen.getByText(/처음 상태로 열었습니다/)).toBeInTheDocument()
})

test('0건이면 조건마다 뺐을 때의 건수를 보이고, 누르면 그 건수가 나온다', () => {
  visit(`?${new URLSearchParams({ q: '가람', region: '대구', jobType: '겸임교원' })}`)
  const drops = () => within(screen.getByRole('list', { name: '조건을 하나만 빼면 나오는 공고' })).getAllByRole('button')
  expect(drops().map((b) => b.textContent)).toEqual(['검색어 "가람" 빼면 2건'])
  fireEvent.click(drops()[0])
  expect(screen.getAllByRole('article')).toHaveLength(2)
  expect(screen.getByText(/^공고 2건/)).toHaveFocus()
})

test('맞는 공고가 모두 마감됐거나 조건을 하나만 빼서는 나오지 않아도 다음 할 일을 보인다', () => {
  const first = visit(`?${new URLSearchParams({ region: '부산' })}`)
  expect(screen.getByText('조건에 맞는 공고가 모두 마감되었습니다.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '지역(부산) 빼면 3건' })).toBeInTheDocument()
  first.unmount()
  visit(`?${new URLSearchParams({ q: '없는말', region: '서울', jobType: '겸임교원' })}`)
  fireEvent.click(screen.getByRole('button', { name: '조건을 모두 빼고 3건 보기' }))
  expect(screen.getByText(/^공고 3건/)).toBeInTheDocument()
})

test('화면 오류가 나면 원인을 보이고, 다시 시도해 이어서 쓴다', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let broken = true
  const Part = () => { if (broken) throw new Error('값을 읽지 못함'); return <p>정상 화면</p> }
  useStore.setState({ saved: ['가람'] })
  render(<ErrorBoundary><Part /></ErrorBoundary>)
  expect(screen.getByRole('heading', { name: '화면을 보여 주는 중에 오류가 났습니다' })).toHaveFocus()
  expect(screen.getByRole('alert')).toHaveTextContent('오류 내용 : 값을 읽지 못함')
  expect(screen.getByRole('alert')).toHaveTextContent('저장한 기록(공고 1건)은 브라우저에 그대로 있습니다')
  broken = false
  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(screen.getByText('정상 화면')).toBeInTheDocument()
})
