import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { degreesOf } from '@/degree'
import { NO_FILTER, notices, search } from '@/notices'
import { useStore } from '@/store'
import type { Area, Course, Notice } from '@/types'

// 전공이 다른 지원자가 쓰는 말로 찾는 시험. 실제 공고에 묶이지 않게 만든 공고만 쓴다
const course = (name: string, area: Area, field: string, degree = '별도 명시 없음'): Course => ({ name, area, field, degree, when: '월', note: '', count: 1 })
const make = (id: string, jobType: string, courses: Course[]): Notice => ({
  id, univ: `${id}대학교`, unit: '교무처', region: '서울', jobType, checkedAt: '2026-12-29',
  start: '2026-12-20T09:00:00+09:00', end: '2027-01-08T17:00:00+09:00',
  applyUrl: 'https://example.ac.kr', sourceUrl: 'https://example.ac.kr', how: '온라인 접수', cautions: [], requirements: [], docs: [], courses,
})
const now = new Date('2026-12-29T12:00:00+09:00')
const list = [
  make('가람', '시간제 강사', [course('초급 과정', '외국어', '한국어')]),
  make('나래', '겸임교수', [course('웹프로그래밍', '공학·IT', '컴퓨터·AI')]),
  make('다솜', '초빙교원', [course('영미시', '인문', '영어영문'), course('가족복지론', '사회·경영', '사회복지'), course('현대사회론', '사회·경영', '사회·인류')]),
  make('라온', '강사', [course('음성장애', '의약·보건', '언어치료', '언어병리학 박사'), course('실기', '예체능', '음악')]),
  make('마루', '강사', [course('회로이론', '공학·IT', '전기·전자'), course('집단면접', '사회·경영', '상담·심리')]),
]
const real = [...notices]
beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ['Date'] })
  notices.splice(0, notices.length, ...list)
  history.replaceState(null, '', '/')
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
})
afterEach(() => { notices.splice(0, notices.length, ...real); vi.useRealTimers() })

test('직급, 학과 이름, 과목이 요구하는 전공으로 검색해도 그 과목이 나온다', () => {
  const find = (query: string) => search(list, { ...NO_FILTER, query, view: 'all', hidden: [], sort: 'deadline' }, now).flatMap((n) => n.courses.map((c) => c.name))
  for (const q of ['시간제 강사', '한국어 강사', '한국어학과']) expect(find(q), q).toEqual(['초급 과정'])
  for (const q of ['겸임교수', '겸임교원', '컴퓨터공학과', '컴퓨터공학 겸임교원']) expect(find(q), q).toEqual(['웹프로그래밍'])
  for (const q of ['영문학', '영어영문학과', '영문과']) expect(find(q), q).toEqual(['영미시'])
  // 분야의 낱말을 이어 붙인 학과 이름은 대학마다 순서가 다르다
  for (const q of ['전기전자공학과', '전자전기공학과', '전자공학과']) expect(find(q), q).toEqual(['회로이론'])
  expect(find('상담심리학과')).toEqual(['집단면접'])
  expect(find('초빙교수')).toHaveLength(3)
  expect(find('언어병리학')).toEqual(['음성장애'])
  // 앞부분만 같은 다른 분야까지 넓히지 않는다
  expect(find('사회학과')).toEqual(['현대사회론'])
})

test('겸임의 근무경력, 임상경력, 관련 분야 경력도 실무 경력으로 보고 강의경력은 보지 않는다', () => {
  const works = (degree: string, ...requirements: string[]) => degreesOf({ requirements }, { degree }).includes('실무 경력 인정')
  expect(works('별도 명시 없음', '원 소속기관에서 상시 근무하고 근무경력 3년 이상')).toBe(true)
  expect(works('박사+임상경력 10년')).toBe(true)
  expect(works('학사+관련 분야 경력 2년')).toBe(true)
  expect(works('박사+대학 강의경력 2년 이상')).toBe(false)
  expect(works('박사', '근무경력 증명서 제출', '교육경력은 최근 3년만 인정')).toBe(false)
})

test('저장한 공고의 카드도 관심 계열 과목을 먼저 보인다', () => {
  useStore.setState({ saved: ['라온'], interest: '예체능' })
  history.replaceState(null, '', '/?tab=saved')
  render(<App />)
  const card = within(screen.getByRole('article', { name: /라온대학교/ }))
  const order = card.getByText('실기').compareDocumentPosition(card.getByText('음성장애'))
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
