import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { notices } from '@/notices'
import { useStore } from '@/store'
import { recordsOf } from '@/transfer'
import type { Notice } from '@/types'

// 실제 공고의 내용이나 건수에 묶이지 않게 정해 둔 공고 3건을 쓴다
const make = (i: number): Notice => ({
  id: `n${i}`, univ: `시험${i}대학교`, unit: '교무처', region: '서울', jobType: '강사', checkedAt: '2026-12-29',
  start: '2026-12-20T09:00:00+09:00', end: `2027-01-0${i}T17:00:00+09:00`,
  applyUrl: 'https://example.ac.kr', sourceUrl: 'https://example.ac.kr', how: '온라인 접수', cautions: [], requirements: [], docs: ['이력서'],
  courses: [{ name: `과목${i}`, area: '인문', field: '철학', degree: '박사', when: '월', note: '', count: 1 }],
})
const real = [...notices]
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-29T12:00:00+09:00'), toFake: ['Date'] })
  notices.splice(0, notices.length, make(1), make(2), make(3))
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
})
afterEach(() => { notices.splice(0, notices.length, ...real); vi.restoreAllMocks(); vi.useRealTimers() })

const visit = (query: string) => { history.replaceState(null, '', `/${query}`); return render(<App />) }
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const choose = (content: string) => fireEvent.change(screen.getByLabelText('불러올 파일'), { target: { files: [new File([content], 'a.json')] } })
const records = () => recordsOf(useStore.getState())
const phone = { saved: ['n1', 'n2'], done: ['n1:이력서'], progress: { n1: 'submitted' as const, n2: 'preparing' as const }, steps: ['n2:온라인'], memos: { n1: '추천서 부탁' } }
const computer = { saved: ['n3', 'n2'], done: ['n3:이력서'], progress: { n1: 'preparing' as const, n2: 'waiting' as const }, steps: [], memos: { n1: '학과에 문의' } }

test('내보낸 파일을 다른 기기에서 합치거나 바꿔 불러오고, 고르기 전에는 저장 값이 그대로다', async () => {
  const blobs: Blob[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blobs.push(b as Blob); return 'blob:x' })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  useStore.setState(phone)
  const first = visit('?tab=saved')
  fireEvent.click(button('파일로 내보내기'))
  const file = await blobs[0].text()
  first.unmount()

  useStore.setState(computer)
  visit('?tab=saved')
  const merged = {
    saved: ['n3', 'n2', 'n1'], done: ['n3:이력서', 'n1:이력서'], steps: ['n2:온라인'],
    progress: { n1: 'submitted', n2: 'waiting' }, memos: { n1: '학과에 문의\n추천서 부탁' },
  }
  // 같은 파일을 두 번 합쳐도 결과가 같다
  for (const before of [computer, merged]) {
    choose(file)
    const apply = await screen.findByRole('button', { name: '합쳐서 불러오기' })
    expect(records()).toEqual(before)
    fireEvent.click(apply)
    expect(records()).toEqual(merged)
    expect(button('파일 불러오기')).toHaveFocus()
  }

  choose(file)
  fireEvent.click(await screen.findByRole('radio', { name: /^바꾸기/ }))
  fireEvent.click(button('바꿔서 불러오기'))
  expect(records()).toEqual(phone)
  expect(JSON.parse(localStorage.getItem('lecturer-guide')!).state).toMatchObject(phone)
})

test('깨진 파일은 저장 값을 바꾸지 않고 이유를 알린다', async () => {
  useStore.setState(computer)
  visit('?tab=saved')
  const good = { app: 'lecturer-guide', version: 1, ...phone }
  const cases: [string, RegExp][] = [
    [JSON.stringify(good).slice(0, 40), /파일이 깨졌거나/],
    ['{"saved":["n1"]}', /내보낸 파일이 아닙니다/],
    [JSON.stringify({ ...good, version: 99 }), /더 새로운 버전/],
    [JSON.stringify({ ...good, done: [1], progress: { n1: 'constructor' } }), /서류 체크, 지원 상태/],
  ]
  for (const [content, reason] of cases) {
    choose(content)
    expect(await screen.findByText(reason)).toHaveAttribute('role', 'alert')
    expect(screen.queryByRole('radio')).toBeNull()
    expect(records()).toEqual(computer)
  }
})

test('공유 링크에는 공고 목록만 담기고, 받은 사람은 저장 목록이 그대로인 채 보고 담는다', async () => {
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  useStore.setState(phone)
  const first = visit('?tab=saved')
  fireEvent.click(button('저장 목록 링크 복사'))
  expect(await screen.findByText('저장 목록 링크를 복사했습니다')).toBeInTheDocument()
  const { search } = new URL(writeText.mock.calls[0][0])
  expect(search).toBe('?share=n1&share=n2')
  first.unmount()

  useStore.setState(computer)
  visit(`${search}&share=gone`)
  expect(screen.getAllByRole('article')).toHaveLength(2)
  expect(screen.getByText(/링크에 있던 1건은/)).toBeInTheDocument()
  expect(records()).toEqual(computer)
  // 비교할 공고를 담아도 받은 목록에 머문다
  fireEvent.click(within(screen.getByRole('article', { name: /시험1대학교/ })).getByRole('button', { name: '비교' }))
  expect(new URLSearchParams(location.search).getAll('share')).toEqual(['n1', 'n2', 'gone'])
  fireEvent.click(button('1건 모두 저장'))
  expect(records()).toEqual({ ...computer, saved: ['n3', 'n2', 'n1'] })
  expect(screen.getByText(/모두 내 저장 목록에/)).toHaveFocus()
  fireEvent.click(button('내 저장 목록 보기'))
  // 누른 버튼이 사라져도 초점이 옮겨 간 탭에 이어진다
  expect(button('저장 3')).toHaveFocus()
  expect(screen.getAllByRole('article')).toHaveLength(3)
  expect(new URLSearchParams(location.search).has('share')).toBe(false)
})
