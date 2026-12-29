import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PrepBoard } from '@/components/PrepBoard'
import { deadlineIcs } from '@/ics'
import { byUrgency } from '@/prep'
import { useStore } from '@/store'
import type { IcsOptions, Notice } from '@/types'

// 실제 공고가 바뀌어도 기대값이 그대로도록 시험용 공고를 만들어 쓴다
const now = new Date('2027-03-02T12:00:00+09:00')
const make = (id: string, end: string, docs: string[], more: Partial<Notice> = {}): Notice => ({
  id, univ: `${id}대학교`, unit: '교양대학', region: '서울', jobType: '겸임교원', checkedAt: '2027-03-01',
  start: '2027-03-01T10:00:00+09:00', end: `${end}T18:00:00+09:00`,
  applyUrl: 'https://example.ac.kr/apply', sourceUrl: 'https://example.ac.kr/notice',
  how: '온라인 접수', cautions: [], requirements: [], docs, courses: [], ...more,
})
const papers = ['이력서', '강의계획서', '경력증명서', '재직증명서', '성적증명서']
const ids = (list: Notice[]) => list.map((n) => n.id)

beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ['Date'] })
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
})
afterEach(() => { vi.useRealTimers() })

test('마감 임박을 먼저, 나머지는 남은 시간에 비해 서류가 많은 순으로 두고 제출했거나 마감된 공고는 뒤로 보낸다', () => {
  const list = [
    make('missed', '2027-03-01', papers, { start: '2027-02-20T10:00:00+09:00' }), make('sent', '2027-03-03', papers),
    make('light', '2027-03-09', ['이력서']), make('heavy', '2027-03-11', papers), make('soon', '2027-03-04', ['이력서']),
  ]
  const state = { progress: { sent: 'waiting' as const }, steps: [], done: [] as string[] }
  expect(ids(byUrgency(list, state, now))).toEqual(['soon', 'heavy', 'light', 'sent', 'missed'])
  const done = papers.map((d) => `heavy:${d}`)
  expect(ids(byUrgency(list, { ...state, done }, now))).toEqual(['soon', 'light', 'heavy', 'sent', 'missed'])
})

test('현황판에서 상태를 옮기고 메모를 남기며, 접수 단계가 남은 공고는 제출 완료로 옮기지 못한다', () => {
  const list = [make('one', '2027-03-04', ['이력서']), make('two', '2027-03-09', ['이력서'], { steps: ['온라인', '우편'] })]
  useStore.setState({ saved: ids(list) })
  render(<PrepBoard list={list} now={now} onPick={() => {}} />)
  const stage = (id: string) => screen.getByRole('combobox', { name: new RegExp(`^${id}대학교`) })
  const chip = (name: string) => screen.getByRole('button', { name })
  const stored = () => JSON.parse(localStorage.getItem('lecturer-guide')!).state

  fireEvent.change(screen.getByLabelText('one대학교 교양대학 메모'), { target: { value: '추천서 부탁하기' } })
  expect(stored().memos).toEqual({ one: '추천서 부탁하기' })

  fireEvent.click(chip('준비 전 2'))
  stage('one').focus()
  fireEvent.change(stage('one'), { target: { value: 'waiting' } })
  expect(stored().progress).toEqual({ one: 'waiting' })
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(chip('준비 전 1')).toHaveFocus()
  expect(chip('결과 대기 1')).toBeInTheDocument()

  fireEvent.click(chip('전체 2'))
  expect(within(stage('two')).getByRole('option', { name: '제출 완료' })).toBeDisabled()
  fireEvent.click(screen.getByLabelText('온라인'))
  expect(stage('two')).toHaveValue('preparing')
  fireEvent.click(screen.getByLabelText('우편'))
  expect(stage('two')).toHaveValue('submitted')
  fireEvent.change(stage('two'), { target: { value: 'waiting' } })
  expect(stage('two')).toHaveValue('waiting')
  // 단계를 모두 풀면 결과 대기로 남지 않는다
  fireEvent.click(screen.getByLabelText('온라인'))
  fireEvent.click(screen.getByLabelText('우편'))
  expect(stage('two')).toHaveValue('preparing')
})

test('캘린더 파일에 전형 일정과 알림을 고를 수 있고, 날짜가 바뀌어도 UID 가 같다', () => {
  const process = [
    { step: '서류심사', date: '2027-03-01' },
    { step: '면접', date: '2027-03-30', endDate: '2027-03-31' },
    { step: '최종 발표', note: '4월 중' },
  ]
  const open = make('open', '2027-03-09', [], { process })
  const closed = make('closed', '2027-03-01', [], { process })
  const events = (list: Notice[], options?: IcsOptions) =>
    deadlineIcs(list, now, options).replace(/\r\n /g, '').split('BEGIN:VEVENT').slice(1)
  const uid = (e: string) => /UID:(.*)/.exec(e)![1]

  const basic = events([open, closed])
  expect(basic.map(uid)).toEqual(['open-20270301-deadline@lecturer-guide'])
  expect(basic[0]).toContain('TRIGGER:-P1D')

  const chosen = events([open, closed], { process: true, alarm: false })
  expect(chosen).toHaveLength(3)
  expect(chosen.join()).not.toContain('VALARM')
  expect(uid(chosen[0])).toBe(uid(basic[0]))
  expect(new Set(chosen.map(uid)).size).toBe(3)
  expect(chosen[1]).toContain('\r\nDTSTART;VALUE=DATE:20270330\r\nDTEND;VALUE=DATE:20270401\r\n')

  const moved = make('open', '2027-03-10', [], { process: [process[0], { step: '면접', date: '2027-04-05' }] })
  expect(events([moved], { process: true, alarm: true }).map(uid)).toEqual(chosen.slice(0, 2).map(uid))
})
