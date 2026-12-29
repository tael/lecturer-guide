import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '@/App'
import { degreesOf } from '@/degree'
import { hoursOf, splitCourses } from '@/facts'
import { tagsOf } from '@/fit'
import { thumbOf } from '@/images'
import { deadlineIcs } from '@/ics'
import { matches } from '@/match'
import { badge, coursesIn, eventsOf, facetCounts, isPast, needsRecheck, nextStep, NO_FILTER, notices, search, splitNote, statusOf, stepBadge, widen } from '@/notices'
import { sharedGroups } from '@/prep'
import { useStore } from '@/store'

// 공고가 늘거나 제외한 대학이 바뀌어도 기대값이 달라지지 않게 정해 둔 공고만 읽는다. 실제 공고 전체는 data.test.tsx 가 검사한다
vi.mock('@/data/notices.json', async (importOriginal) => {
  const { default: real } = await importOriginal<{ default: typeof import('@/data/notices.json') }>()
  const ids = ['dankook', 'jnue', 'dnue', 'dnue-grad', 'inu', 'swu']
  const excluded = ['한양사이버대학교', '부산대학교', '강원대학교', '서울교육대학교'].map((univ) => ({ univ, reason: '접수 마감' }))
  return { default: { ...real, notices: ids.map((id) => real.notices.find((n) => n.id === id)!), excluded } }
})

const at= (s: string) => new Date(`${s}+09:00`)
const all = { ...NO_FILTER, view: 'all' as const, hidden: [], sort: 'fit' as const }
// 마감된 공고는 접히므로, 실행한 날짜에 따라 결과가 달라지지 않게 시각을 고정한다
// 화면 상태가 주소에 남으므로 시험마다 빈 주소에서 시작한다
beforeEach(() => { vi.useFakeTimers({ now: at('2026-12-29T12:00:00'), toFake: ['Date'] }); history.replaceState(null, '', '/') })
afterEach(() => { vi.useRealTimers() })
const dankook = notices.find((n) => n.id === 'dankook')!

test('마감 시각을 기준으로 상태가 바뀐다', () => {
  expect(badge(dankook, at('2026-12-29T01:00:00'))).toBe('마감 D-2')
  expect(badge(dankook, at('2026-12-31T11:59:00'))).toBe('오늘 마감')
  expect(statusOf(dankook, at('2026-12-31T12:00:00'))).toBe('closed')
  expect(statusOf(dankook, at('2026-12-24T11:59:00'))).toBe('upcoming')
})

test('분야로 거르면 맞는 과목만 남고 마감된 공고는 뒤로 간다', () => {
  const r = search(notices, { ...all, field: ['교육공학·디지털'] }, at('2027-01-05T00:00:00'))
  expect(r.map((n) => n.id)).toEqual(['dnue', 'dnue-grad', 'dankook'])
  expect(r.every((n) => n.courses.every((c) => c.field === '교육공학·디지털'))).toBe(true)
})

test('검색과 저장이 화면에 반영된다', () => {
  useStore.setState({ view: 'fit', interest: '교육' })
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /전체 보기/ }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '평생교육' } })
  expect(screen.getByRole('article', { name: /전주교육대학교/ })).toBeInTheDocument()
  expect(screen.queryByRole('article', { name: /학부 교육학과/ })).toBeNull()
  fireEvent.click(screen.getAllByRole('button', { name: '저장' }).at(-1)!)
  fireEvent.click(screen.getByRole('button', { name: /저장 1/ }))
  expect(screen.getAllByRole('article')).toHaveLength(1)
})

test('추천 보기는 우대 조건이 맞는 과목을 먼저 보이고 무관한 과목을 가린다', () => {
  const r = search(notices, { ...all, view: 'fit' }, at('2026-12-29T12:00:00'))
  expect(r.map((n) => n.id)).toEqual(['dankook', 'inu', 'jnue', 'dnue', 'dnue-grad'])
  expect(r[1].courses.map((c) => c.fit!.tier)).toEqual(['best', 'best', 'strong', 'strong'])
  expect(r.flatMap((n) => n.courses).every((c) => tagsOf(c).length > 0)).toBe(true)
})

test('가린 분야는 전체 보기에서 빠지고 분야를 직접 고르면 다시 보인다', () => {
  const now = at('2026-12-29T12:00:00')
  const names = (f: object) => search(notices, { ...all, hidden: ['유아·보육'], ...f }, now).flatMap((n) => n.courses.map((c) => c.name))
  expect(names({})).not.toContain('어린이집운영관리')
  expect(names({ field: ['유아·보육'] })).toContain('어린이집운영관리')
})

test('첫 화면은 전체 공고이고, 교육을 고른 사람만 추천 보기를 오간다', () => {
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  render(<App />)
  expect(screen.getAllByRole('article')).toHaveLength(notices.length)
  expect(screen.getByText('어린이집운영관리')).toBeInTheDocument()
  expect(screen.queryByText('1순위')).toBeNull()
  expect(screen.queryByRole('button', { name: /교육공학 추천/ })).toBeNull()
  fireEvent.click(within(screen.getByRole('region', { name: '어떤 계열의 강의를 찾으세요?' })).getByRole('button', { name: '교육' }))
  expect(screen.getByText('어린이집운영관리')).toBeInTheDocument()
  expect(screen.getAllByText('1순위').length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: /교육공학 추천/ }))
  expect(screen.getByText('인적자원개발 및 관리')).toBeInTheDocument()
  expect(screen.queryByText('어린이집운영관리')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /전체 보기/ }))
  expect(screen.getByText('어린이집운영관리')).toBeInTheDocument()
})

test('관심 계열은 한 번만 묻고 저장되며, 고른 계열의 공고와 과목이 먼저 오고 나중에 바꿀 수 있다', () => {
  const now = at('2026-12-29T12:00:00')
  const mixed = notices.map((n) => (n.id === 'dnue' ? { ...n, courses: n.courses.map((c, i) => (i === 2 ? { ...c, area: '예체능' as const } : c)) } : n))
  const found = search(mixed, { ...all, sort: 'deadline', interest: '예체능' }, now)
  expect([found[0].id, found[0].courses[0].area]).toEqual(['dnue', '예체능'])
  expect(found).toHaveLength(notices.length)
  expect(search(mixed, { ...all, sort: 'deadline', interest: '' }, now)[0].id).not.toBe('dnue')

  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  const first = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: '예체능' }))
  expect(screen.getByText(/^공고 6건/)).toHaveFocus()
  expect(screen.getByText(/예체능 계열 공고가 없어/)).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem('lecturer-guide')!).state.interest).toBe('예체능')
  first.unmount()

  render(<App />)
  expect(screen.queryByRole('button', { name: '건너뛰기' })).toBeNull()
  const select = screen.getByRole('combobox', { name: '관심 계열' })
  expect(select).toHaveValue('예체능')
  fireEvent.change(select, { target: { value: '' } })
  expect(screen.queryByText(/예체능 계열 공고가 없어/)).toBeNull()
  expect(useStore.getState().interest).toBe('')
})

test('예전에 저장된 추천 보기와 추천 링크는 전체 공고로 열리고 저장 값은 남는다', async () => {
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  localStorage.setItem('lecturer-guide', JSON.stringify({ state: { saved: ['swu'], done: ['swu:자기소개서'], view: 'fit', hidden: ['유아·보육'] }, version: 0 }))
  await useStore.persist.rehydrate()
  const first = render(<App />)
  expect(screen.getAllByRole('article')).toHaveLength(notices.length)
  expect(screen.getByText('어린이집운영관리')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '건너뛰기' })).toBeInTheDocument()
  first.unmount()
  history.replaceState(null, '', '/?view=fit&hide=유아·보육&sort=fit&region=서울')
  render(<App />)
  expect(screen.getByRole('article', { name: /서울여자대학교/ })).toBeInTheDocument()
  expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual({ view: 'all', region: '서울' })
  fireEvent.click(screen.getByRole('button', { name: '건너뛰기' }))
  const { saved, done, hidden } = useStore.getState()
  expect([saved, done, hidden]).toEqual([['swu'], ['swu:자기소개서'], ['유아·보육']])
})

test('추천 보기가 저장된 다른 계열 사람도 링크의 분야 조건을 그대로 받는다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'fit' })
  history.replaceState(null, '', '/?field=유아·보육')
  render(<App />)
  expect(within(screen.getByRole('group', { name: '분야' })).getByRole('button', { name: '유아·보육' })).toHaveAttribute('aria-pressed', 'true')
  expect(new URLSearchParams(location.search).get('field')).toBe('유아·보육')
})

test('보여 줄 공고가 없으면 다른 계열 공고를 보여 준다고 안내하지 않는다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '예체능' })
  render(<App />)
  expect(screen.getByText(/예체능 계열 공고가 없어/)).toBeInTheDocument()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '없는과목이름' } })
  expect(screen.getByText('조건에 맞는 공고가 없습니다.')).toBeInTheDocument()
  expect(screen.queryByText(/예체능 계열 공고가 없어/)).toBeNull()
})

test('공고 번호는 설명과 나뉘고 내용은 빠지지 않는다', () => {
  expect(splitNote('65020015 · 창의인재개발학과')).toEqual({ code: '65020015', rest: ['창의인재개발학과'] })
  expect(splitNote('현직 초등교사 우대')).toEqual({ code: '', rest: ['현직 초등교사 우대'] })
  const notes = notices.flatMap((n) => n.courses.map((c) => c.note))
  expect(notes.every((n) => { const { code, rest } = splitNote(n); return [code, ...rest].filter(Boolean).join(' · ') === n })).toBe(true)
  expect(notes.flatMap((n) => splitNote(n).rest).filter((r) => /\d{4}/.test(r))).toEqual([])
})

test('썸네일은 공고마다 다르다', () => {
  const thumbs = notices.map((n) => thumbOf(n.id))
  expect(thumbs.every(Boolean)).toBe(true)
  expect(new Set(thumbs).size).toBe(notices.length)
})

test.each([
  ['서울여대', ['swu']], ['서울여자대학교', ['swu']], ['여대', ['swu']], ['SWU', ['swu']],
  ['서울 여대', ['swu']], ['서울여 대', ['swu']], ['서울여자', ['swu']], ['ㅅㅇㅇㄷ', ['swu']],
  ['대구교대', ['dnue', 'dnue-grad']], ['대구교육대학교', ['dnue', 'dnue-grad']],
  ['전주교대', ['jnue']], ['인천대', ['inu']], ['단국대', ['dankook']], ['단국대 죽전', ['dankook']],
  ['서울대', []], ['대구대학교', []],
])('대학 이름 %s 검색', (query, ids) => {
  expect(search(notices, { ...all, query }, at('2026-12-29T12:00:00')).map((n) => n.id).sort()).toEqual([...ids].sort())
})

test('약칭과 정식 명칭은 어느 쪽에 적혀 있어도 서로 찾는다', () => {
  for (const [short, full] of [['서울여대', '서울여자대학교'], ['대구교대', '대구교육대학교'], ['한양사이버대', '한양사이버대학교'], ['서울과기대', '서울과학기술대학교'], ['한국외대', '한국외국어대학교']]) {
    expect(matches(short, full)).toBe(true)
    expect(matches(full, short)).toBe(true)
  }
})

test('추천 보기에서 0건이면 전체 결과 건수를 알리고 한 번에 넘어간다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '교육', view: 'fit', hidden: ['유아·보육'] })
  render(<App />)
  const box = screen.getByRole('searchbox')
  fireEvent.change(box, { target: { value: '서울여대' } })
  expect(screen.getByText('전체 공고에서 1건 찾았어요')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '전체에서 보기' }))
  expect(screen.getByRole('article', { name: /서울여자대학교/ })).toBeInTheDocument()
  expect(box).toHaveValue('서울여대')
  fireEvent.click(screen.getByRole('button', { name: '검색어 지우기' }))
  expect(box).toHaveValue('')
  fireEvent.change(box, { target: { value: '한양사이버대' } })
  expect(screen.getByText(/확인했지만 제외했습니다/)).toBeInTheDocument()
})

test('원문으로 보완한 뒤에도 이미 체크한 서류의 열쇠가 남아 있다', () => {
  const kept: Record<string, string[]> = {
    dankook: ['학사·석사·박사 졸업증명서와 성적증명서', '강의계획서(대학 양식)'],
    'dnue-grad': ['최종학위기 사본 또는 최종학력증명서', '주요 교육·연구 경력증명서', '외국 박사학위자는 한국연구재단 신고필증 사본'],
    inu: ['과목별 강의계획서', '자기소개서', '학사·석사·박사 졸업증명서와 성적증명서', '경력 및 재직증명서', '최종학위논문(요약서 대체 가능)'],
    swu: ['지원서', '자기소개서', '강의계획서', '학사·석사·박사 졸업증명서와 성적증명서(6개월 이내 발급)', '강의 시수가 나온 경력증명서'],
  }
  for (const [id, docs] of Object.entries(kept)) {
    expect(notices.find((n) => n.id === id)!.docs).toEqual(expect.arrayContaining(docs))
  }
  expect(notices.every((n) => new Set(n.docs).size === n.docs.length && new Set(n.requirements).size === n.requirements.length)).toBe(true)
})

test('단국대 접수 주의사항과 대구교대 학부 준비 서류가 화면에 나온다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  render(<App />)
  const card = (name: RegExp) => within(screen.getByRole('article', { name }))
  for (const text of [/교차 접수 불가/, /recruit_lec@dankook\.ac\.kr/, /PDF 하나로 결합/, /3개월 이내 발급/]) {
    expect(card(/단국대학교/).getByText(text)).toBeInTheDocument()
  }
  expect(card(/학부 교육학과/).getByLabelText(/최종학위기 사본/)).toBeInTheDocument()
  expect(card(/학부 교육학과/).getByLabelText(/주요 연구실적물 개요/)).toBeInTheDocument()
})

test('탈락 위험 주의사항은 접힌 영역 밖에 한 번만 보이고 없는 공고에는 자리도 없다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  render(<App />)
  for (const n of notices) {
    const card = within(screen.getByRole('article', { name: `${n.univ} ${n.unit}` }))
    for (const c of n.cautions) expect(card.getByText(c).closest('details')).toBeNull()
    expect(card.queryAllByText('접수 주의사항')).toHaveLength(n.cautions.length > 0 ? 1 : 0)
  }
  const cautions = (id: string) => notices.find((n) => n.id === id)!.cautions.join()
  expect(cautions('dankook')).toMatch(/이메일 서류 제출.*교차 접수 불가/)
  expect(cautions('inu')).toMatch(/최종 제출.*중복 지원하면 모두 무효/)
  expect(cautions('swu')).toMatch(/최종 지원.*한 직급에만/)
})

test('접수 상태로 거르고 정렬하며 0건이면 접수 상태를 지역보다 먼저 푼다', () => {
  const now = at('2026-12-29T12:00:00')
  const ids = (f: object) => search(notices, { ...all, ...f }, now).map((n) => n.id)
  expect(ids({ status: ['마감 임박'] })).toEqual(['dankook', 'swu'])
  expect(ids({ status: ['마감 임박'], sort: 'deadline' })).toEqual(['swu', 'dankook'])
  expect(ids({ status: ['접수 중'] })).toEqual(['dankook', 'inu', 'jnue', 'swu'])
  expect(ids({ status: ['접수 예정'] })).toEqual(['dnue', 'dnue-grad'])
  const wide = widen(notices, { ...all, status: ['마감 임박'], region: ['대구'] }, now)!
  expect([wide.filter.status, wide.filter.region]).toEqual([[], ['대구']])
  expect(wide.found.map((n) => n.id)).toEqual(['dnue', 'dnue-grad'])
})

test('요약의 마감 임박은 같은 건수의 목록을 켜고 0건 안내와 초기화가 접수 상태를 푼다', () => {
  vi.useFakeTimers({ now: at('2026-12-29T12:00:00'), toFake: ['Date'] })
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '교육', view: 'fit' })
  render(<App />)
  const chip = (name: string) => within(screen.getByRole('group', { name: '접수 상태' })).getByRole('button', { name })
  fireEvent.click(within(screen.getByRole('region', { name: '요약' })).getByRole('button', { name: /마감 임박.*1건/ }))
  expect(chip('마감 임박')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('article')).toHaveLength(1)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '인천대' } })
  expect(screen.getByText('접수 상태와 관계없이 전체 공고에서 1건 찾았어요')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '전체에서 보기' }))
  expect(chip('전체 상태')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('article', { name: /인천대학교/ })).toBeInTheDocument()
  fireEvent.click(chip('접수 예정'))
  fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }))
  expect(chip('전체 상태')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('button', { name: '필터 초기화' })).toBeNull()
})

test('해당자만 내는 서류는 진행률에서 빠지고 이미 체크한 값은 남는다', () => {
  localStorage.clear()
  const dnue = notices.find((n) => n.id === 'dnue')!
  const foreign = '외국 박사학위자는 한국연구재단 신고필증 사본'
  useStore.setState({ ...useStore.getInitialState(), view: 'all', done: dnue.docs.map((d) => `dnue:${d}`) })
  render(<App />)
  const card = within(screen.getByRole('article', { name: /학부 교육학과/ }))
  expect(card.getByText('서류 4/4')).toBeInTheDocument()
  expect(card.getByLabelText(foreign)).toBeChecked()
  fireEvent.click(card.getByLabelText(foreign))
  expect(card.getByText('서류 4/4')).toBeInTheDocument()
  expect(within(screen.getByRole('article', { name: /인천대학교/ })).getByText(/^내국인만 해당/)).toBeInTheDocument()
  for (const n of notices) for (const c of n.conditionalDocs ?? []) expect(n.docs).toContain(c.doc)
})

test('제출 완료는 저장되고 마감 임박에서 빠지며 저장 탭에 보인다', () => {
  vi.useFakeTimers({ now: at('2026-12-29T12:00:00'), toFake: ['Date'] })
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  render(<App />)
  const soon = () => within(screen.getByRole('region', { name: '요약' })).getByRole('button', { name: /마감 임박/ })
  const swu = () => within(screen.getByRole('article', { name: /서울여자대학교/ }))
  fireEvent.click(swu().getByRole('button', { name: '준비 중' }))
  expect(soon()).toHaveTextContent('2건')
  fireEvent.click(swu().getByRole('button', { name: '제출 완료' }))
  expect(soon()).toHaveTextContent('1건')
  expect(swu().getByText('마감 D-2')).not.toHaveClass('text-accent')
  expect(JSON.parse(localStorage.getItem('lecturer-guide')!).state.progress).toEqual({ swu: 'submitted' })
  fireEvent.click(screen.getByRole('button', { name: /저장 1/ }))
  expect(swu().getByRole('button', { name: '제출 완료' })).toHaveAttribute('aria-pressed', 'true')
})

test('두 단계 접수는 모두 체크해야 제출 완료가 되고 하나를 풀면 되돌아간다', () => {
  vi.useFakeTimers({ now: at('2026-12-29T12:00:00'), toFake: ['Date'] })
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  render(<App />)
  const card = within(screen.getByRole('article', { name: /단국대학교/ }))
  expect(card.queryByRole('button', { name: '제출 완료' })).toBeNull()
  fireEvent.click(card.getByLabelText('온라인 지원서 제출'))
  expect(card.getAllByText('접수 1/2단계')).toHaveLength(2)
  expect(card.getByText('마감 D-2')).toHaveClass('text-accent')
  fireEvent.click(card.getByLabelText('이메일 서류 제출'))
  expect(card.getAllByText('제출 완료')).toHaveLength(2)
  expect(card.getByText('마감 D-2')).not.toHaveClass('text-accent')
  fireEvent.click(card.getByLabelText('이메일 서류 제출'))
  expect(card.getByText('마감 D-2')).toHaveClass('text-accent')
})

test('예전 저장 값을 그대로 읽고, 주의사항은 접수 링크보다 먼저 탐색된다', async () => {
  useStore.setState(useStore.getInitialState())
  localStorage.setItem('lecturer-guide', JSON.stringify({ state: { saved: ['dankook'], done: ['dankook:강의계획서(대학 양식)'], view: 'all', hidden: [] }, version: 0 }))
  await useStore.persist.rehydrate()
  render(<App />)
  const card = within(screen.getByRole('article', { name: /단국대학교/ }))
  expect(card.getByRole('button', { name: '저장됨' })).toBeInTheDocument()
  expect(card.getByLabelText('강의계획서(대학 양식)')).toBeChecked()
  const link = card.getByRole('link', { name: /접수 사이트/ })
  expect(card.getByText('접수 주의사항').compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('캘린더 파일은 서울 시각의 마감과 하루 전 알림을 담고 줄 길이 제한을 지킨다', () => {
  const ics = deadlineIcs(notices, at('2026-12-29T12:00:00'))
  expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75 && !l.includes('\n'))).toBe(true)
  const text = ics.replace(/\r\n /g, '')
  expect(text).toMatch(/BEGIN:VTIMEZONE\r\nTZID:Asia\/Seoul\r\n[^]*TZOFFSETTO:\+0900/)
  const events = text.split('BEGIN:VEVENT').slice(1)
  expect(events).toHaveLength(notices.length)
  expect(events.every((e) => e.includes('\r\nTRIGGER:-P1D\r\n'))).toBe(true)
  expect(new Set(events.map((e) => /UID:(.*)/.exec(e)![1])).size).toBe(notices.length)
  expect(events[0]).toContain('\r\nDTSTAMP:20261229T030000Z\r\nDTSTART;TZID=Asia/Seoul:20261231T120000\r\n')
  expect(events[0]).toContain('한 분야에만 지원 가능\\, 초빙분야 교차 접수 불가\\n접수 사이트')
})

test('달력에서 날짜를 골라 일정을 보고 공고별, 저장 전체 마감을 파일로 받는다', async () => {
  vi.useFakeTimers({ now: at('2026-12-29T12:00:00'), toFake: ['Date'] })
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), saved: ['dankook', 'inu'] })
  const blobs: Blob[] = []
  const create = vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { blobs.push(b as Blob); return 'blob:test' })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: '일정' }))
    expect(screen.getByText('지난 일정 4건')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '달력' }))
    fireEvent.click(screen.getByRole('button', { name: '12월 31일, 접수 마감 2건 서울여자대학교, 단국대학교' }))
    expect(screen.getAllByText('접수 마감')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: /단국대학교.*캘린더 파일 받기/ }))
    fireEvent.click(screen.getByRole('button', { name: '저장한 마감 2건 캘린더 파일' }))
    const counts = (await Promise.all(blobs.map((b) => b.text()))).map((t) => t.split('BEGIN:VEVENT').length - 1)
    expect(counts).toEqual([1, 2])
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }))
    expect(screen.getByRole('button', { name: '1월 8일, 접수 마감 2건 대구교육대학교' })).toBeInTheDocument()
    // 전형 날짜가 2월에도 있어 그 달까지 넘어간다
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }))
    expect(screen.getByRole('button', { name: '2월 4일, 전형 1건 단국대학교' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled()
  } finally {
    create.mockRestore()
    click.mockRestore()
  }
})

test('접수 시작은 정각에 반영되고, 접수 상태를 풀어도 분야 가리기는 남으며, 인천대 논문은 면제 사유를 체크해야 진행률에서 빠진다', () => {
  // 날짜만 고정한 공통 설정을 풀고 타이머까지 가짜로 바꾼다
  vi.useRealTimers()
  vi.useFakeTimers({ now: at('2026-12-29T09:59:30') })
  localStorage.clear()
  const hidden = ['유아·보육', '교과교육']
  const inu = notices.find((n) => n.id === 'inu')!
  const required = ['과목별 강의계획서', '자기소개서', '학사·석사·박사 졸업증명서와 성적증명서', '경력 및 재직증명서']
  useStore.setState({ ...useStore.getInitialState(), interest: '교육', view: 'all', hidden, done: required.map((d) => `${inu.id}:${d}`) })
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: '접수 중' }))
  expect(screen.queryByRole('article', { name: /전주교육대학교/ })).toBeNull()
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(screen.getByRole('article', { name: /전주교육대학교/ })).toBeInTheDocument()
  // 접수 상태도 여러 개 고를 수 있으므로 접수 중을 풀고 접수 예정만 고른다
  fireEvent.click(screen.getByRole('button', { name: '접수 중' }))
  fireEvent.click(screen.getByRole('button', { name: '접수 예정' }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '인천대' } })
  fireEvent.click(screen.getByRole('button', { name: '전체에서 보기' }))
  expect(useStore.getState().hidden).toEqual(hidden)
  const card = within(screen.getByRole('article', { name: /인천대학교/ }))
  expect(card.getByText('서류 4/5')).toBeInTheDocument()
  expect(card.getByLabelText(/최종학위논문/)).not.toBeChecked()
  fireEvent.click(card.getByLabelText('논문 없이 학위를 취득해 내지 않음'))
  expect(card.getByText('서류 4/4')).toBeInTheDocument()
  expect(card.queryByLabelText(/최종학위논문/)).toBeNull()
  for (const n of notices) for (const w of n.waivers ?? []) expect(n.docs).toContain(w.doc)
})

test('확인한 지 3일이 넘은 접수 중 공고만 원문 재확인을 권한다', () => {
  const jnue = notices.find((n) => n.id === 'jnue')!
  expect(needsRecheck(jnue, at('2027-01-01T23:59:00'))).toBe(false)
  expect(needsRecheck(jnue, at('2027-01-02T00:00:00'))).toBe(true)
  expect(needsRecheck({ ...jnue, checkedAt: '2027-01-02' }, at('2027-01-02T00:00:00'))).toBe(false)
  vi.setSystemTime(at('2027-01-02T12:00:00'))
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  render(<App />)
  const open = within(screen.getByRole('article', { name: /전주교육대학교/ }))
  expect(open.getByText('12월 29일 원문 확인')).toBeInTheDocument()
  expect(open.getByText('원문을 확인한 지 4일 지났습니다')).toBeInTheDocument()
  expect(open.getByRole('link', { name: /공고 원문/ })).toHaveAttribute('href', jnue.sourceUrl)
  const upcoming = within(screen.getByRole('article', { name: /학부 교육학과/ }))
  expect(upcoming.getByText('12월 29일 원문 확인')).toBeInTheDocument()
  expect(upcoming.queryByText(/원문을 확인한 지/)).toBeNull()
})

test('마감된 공고는 목록 아래에 접히고 건수에서 빠지며 검색으로 찾을 수 있다', () => {
  vi.setSystemTime(at('2027-01-02T12:00:00'))
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  render(<App />)
  const foldOf = (id: string) => document.getElementById(`notice-${id}`)!.closest('details')
  expect(screen.getByText(/^공고 4건/)).toBeInTheDocument()
  const fold = screen.getByText('마감된 공고 2건').closest('details')
  expect(fold).not.toHaveAttribute('open')
  expect([foldOf('dankook'), foldOf('swu'), foldOf('jnue')]).toEqual([fold, fold, null])
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '단국대' } })
  expect(screen.getByText('조건에 맞는 공고가 모두 마감되었습니다.')).toBeInTheDocument()
  expect(foldOf('dankook')).toBe(screen.getByText('마감된 공고 1건').closest('details'))
})

test('이 달 일정 모두 보기를 누르면 초점이 일정 제목으로 옮겨 간다', () => {
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: '일정' }))
  fireEvent.click(screen.getByRole('button', { name: '달력' }))
  fireEvent.click(screen.getByRole('button', { name: /^12월 31일/ }))
  const button = screen.getByRole('button', { name: '이 달 일정 모두 보기' })
  button.focus()
  fireEvent.click(button)
  expect(button).not.toBeInTheDocument()
  expect(screen.getByText(/^12월 일정/)).toHaveFocus()
})

test('저장 탭 현황판은 급한 순으로 남은 서류, 상태, 시간을 보이고 누르면 카드로 간다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), saved: ['dnue', 'jnue', 'inu', 'dankook', 'swu'], progress: { swu: 'submitted' }, done: ['dankook:강의계획서(대학 양식)'] })
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /저장 5/ }))
  const rows = within(screen.getByRole('region', { name: '지원 준비 현황' })).getAllByRole('listitem')
  const expected = [
    [/단국대학교/, /남은 서류 2개/, /2일 남음/],
    [/인천대학교/, /남은 서류 5개/, /6일 4시간 남음/],
    [/대구교육대학교/, /남은 서류 4개/, /접수 시작까지 5일 22시간/],
    [/전주교육대학교/, /서류는 공고 원문 확인/],
    [/서울여자대학교/, /1일 23시간 남음/],
  ]
  const stages = rows.map((r) => within(r).getByRole<HTMLSelectElement>('combobox').selectedOptions[0].text)
  expect(stages).toEqual(['준비 전', '준비 전', '준비 전', '준비 전', '제출 완료'])
  expect(rows).toHaveLength(expected.length)
  expected.forEach((texts, i) => texts.forEach((t) => expect(rows[i]).toHaveTextContent(t)))
  expect(rows[4]).not.toHaveTextContent('남은 서류')
  fireEvent.click(within(rows[1]).getByRole('button'))
  const card = screen.getByRole('article', { name: /인천대학교/ })
  expect(card).toHaveFocus()
  expect(scroll.mock.contexts).toEqual([card])
})

test('함께 준비할 서류를 한 번에 체크하면 공고 카드에 반영되고 제출했거나 마감된 공고는 빠진다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), saved: ['dankook', 'inu', 'swu'], done: ['inu:자기소개서'] })
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /저장 3/ }))
  const shared = within(screen.getByRole('region', { name: '함께 준비할 서류' }))
  const degree = () => shared.getByText('졸업·학위·성적증명서').closest('details')!
  expect(degree()).toHaveTextContent('준비 0/3')
  expect(degree()).toHaveTextContent('3개월 이내(단국대학교)')
  fireEvent.click(within(degree()).getByLabelText(/^단국대학교/))
  expect(degree()).toHaveTextContent('6개월 이내(서울여자대학교)')
  fireEvent.click(within(degree()).getByLabelText('3건 모두 준비됨'))
  expect(degree()).toHaveTextContent('준비 3/3')
  expect(within(screen.getByRole('article', { name: /인천대학교/ })).getByText('서류 2/5')).toBeInTheDocument()
  fireEvent.click(within(screen.getByRole('article', { name: /서울여자대학교/ })).getByRole('button', { name: '제출 완료' }))
  expect(degree()).toHaveTextContent('준비 2/2')
  expect(shared.queryByText('자기소개서')).toBeNull()
  const ids = (now: string) => sharedGroups(notices, useStore.getState(), at(now)).flatMap((g) => g.entries.map((e) => e.n.id))
  expect(ids('2026-12-31T11:59:00')).toContain('dankook')
  expect(ids('2026-12-31T12:00:00')).not.toContain('dankook')
  for (const n of notices) for (const d of n.sharedDocs ?? []) expect(n.docs).toContain(d.doc)
})

test.each([['PNU', '부산대학교'], ['KNU', '강원대학교'], ['SNUE', '서울교육대학교']])('제외한 대학은 영문 약칭 %s 로도 이유가 나온다', (query, univ) => {
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  render(<App />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: query } })
  expect(screen.getByText(/확인했지만 제외했습니다/)).toHaveTextContent(univ)
})

test('추천 과목과 전체 과목 수가 유지된다', () => {
  expect([coursesIn('fit').length, coursesIn('all').length]).toEqual([13, 54])
  expect(search(notices, all, at('2026-12-29T12:00:00')).flatMap((n) => n.courses)).toHaveLength(54)
})

const visit = (query: string) => { history.replaceState(null, '', `/${query}`); return render(<App />) }

test('검색 조건은 주소에 남아 새로 열거나 뒤로 가도 같고, 모르는 값은 무시하며 링크가 저장된 보기를 바꾸지 않는다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '교육', view: 'fit', hidden: ['유아·보육'] })
  const push = vi.spyOn(history, 'pushState')
  const first = visit('')
  const names = () => screen.queryAllByRole('article').map((a) => a.getAttribute('aria-label'))
  fireEvent.click(screen.getByRole('button', { name: /전체 보기/ }))
  fireEvent.click(screen.getByRole('button', { name: '대구' }))
  fireEvent.change(screen.getByRole('combobox', { name: '정렬' }), { target: { value: 'fit' } })
  const before = location.search
  push.mockClear()
  for (const value of ['교', '교육', '교육 대학원']) fireEvent.change(screen.getByRole('searchbox'), { target: { value } })
  expect(push).toHaveBeenCalledTimes(1)
  push.mockRestore()
  const [shared, result] = [location.search, names()]
  expect(result).toHaveLength(1)
  expect(Object.fromEntries(new URLSearchParams(shared))).toEqual({ view: 'all', hide: '유아·보육', q: '교육 대학원', region: '대구', sort: 'fit' })
  history.replaceState(null, '', before)
  act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(names()).toHaveLength(2)
  first.unmount()

  useStore.setState({ view: 'fit', hidden: ['교과교육'] })
  const second = visit(shared)
  expect(names()).toEqual(result)
  expect(screen.getByRole('searchbox')).toHaveValue('교육 대학원')
  expect(screen.getByRole('button', { name: '유아·보육 가림' })).toBeInTheDocument()
  expect([useStore.getState().view, useStore.getState().hidden]).toEqual(['fit', ['교과교육']])
  second.unmount()

  visit('?tab=none&view=x&field=없음&region=부산&status=constructor&sort=x&notice=none')
  expect(names()).toHaveLength(5)
  expect(screen.queryByRole('button', { name: '필터 초기화' })).toBeNull()
  expect(new URLSearchParams(location.search).get('status')).toBeNull()
})

test('공고 링크를 복사해 열면 보기 설정이나 마감과 관계없이 그 공고로 간다', async () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), view: 'all' })
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  const first = visit('')
  fireEvent.click(screen.getByRole('button', { name: /서울여자대학교.*링크 복사/ }))
  expect(await screen.findByText('공고 링크를 복사했습니다')).toBeInTheDocument()
  const url = new URL(writeText.mock.calls[0][0])
  writeText.mockRestore()
  expect(url.search).toBe('?notice=swu')
  first.unmount()

  useStore.setState({ view: 'fit' })
  vi.setSystemTime(at('2027-01-02T12:00:00'))
  visit(url.search)
  const card = screen.getByRole('article', { name: /서울여자대학교/ })
  expect(card).toHaveFocus()
  expect(card.closest('details')).toHaveAttribute('open')
  expect(location.search).toBe('?notice=swu')
  expect(useStore.getState().view).toBe('fit')
})

test('함께 준비할 서류는 요구가 같은 공고끼리만 한 번에 체크된다', () => {
  localStorage.clear()
  const final = '최종학위기 사본 또는 최종학력증명서'
  useStore.setState({ ...useStore.getInitialState(), saved: ['dankook', 'dnue'], done: [`dnue:${final}`] })
  const first = visit('?tab=saved')
  const degree = () => within(within(screen.getByRole('region', { name: '함께 준비할 서류' })).getByText('졸업·학위·성적증명서').closest('details')!)
  expect(degree().getByLabelText(/^대구교육대학교/)).toBeChecked()
  expect(degree().queryByLabelText(/모두 준비됨/)).toBeNull()
  first.unmount()

  useStore.setState({ saved: ['dankook', 'inu', 'dnue', 'dnue-grad'] })
  visit('?tab=saved')
  fireEvent.click(degree().getByLabelText('대구교육대학교 2건 모두 준비됨'))
  expect(useStore.getState().done).toEqual([`dnue:${final}`, `dnue-grad:${final}`])
  expect(degree().getByLabelText('단국대학교, 인천대학교 2건 모두 준비됨')).not.toBeChecked()
})

test('누른 버튼이나 카드가 사라져도 초점이 이어지고, 마감 임박에서 제출 완료한 공고는 조건을 바꿀 때 빠진다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), saved: ['swu', 'dankook'] })
  const first = visit('?view=all&status=마감 임박')
  const swu = () => screen.queryByRole('article', { name: /서울여자대학교/ })
  const submit = within(swu()!).getByRole('button', { name: '제출 완료' })
  submit.focus()
  fireEvent.click(submit)
  expect(submit).toHaveFocus()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '대학교' } })
  expect(swu()).toBeNull()
  const reset = screen.getByRole('button', { name: '필터 초기화' })
  reset.focus()
  fireEvent.click(reset)
  expect(screen.getByText(/^공고 6건/)).toHaveFocus()
  first.unmount()

  visit('?tab=saved')
  fireEvent.click(within(swu()!).getByRole('button', { name: '저장됨' }))
  expect(screen.getByRole('article', { name: /단국대학교/ })).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: '저장됨' }))
  expect(screen.getByText('저장한 공고가 없습니다.').parentElement).toHaveFocus()
})

test('마감되거나 제출한 공고에는 할 일을 권하지 않고, 다른 탭에서 바꾼 저장 값을 덮어쓰지 않는다', () => {
  vi.setSystemTime(at('2027-01-02T12:00:00'))
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), saved: ['dankook', 'inu'], progress: { inu: 'submitted' } })
  visit('?tab=saved')
  expect(screen.getByRole('button', { name: '저장한 마감 1건 캘린더 파일' })).toBeInTheDocument()
  for (const row of within(screen.getByRole('region', { name: '지원 준비 현황' })).getAllByRole('listitem')) {
    expect(row).not.toHaveTextContent(/남은 서류|필수 서류 준비됨|원문 확인/)
  }
  const inu = within(screen.getByRole('article', { name: /인천대학교/ }))
  expect(inu.queryByText(/원문을 확인한 지/)).toBeNull()
  fireEvent.click(inu.getByRole('button', { name: '제출 완료' }))
  expect(inu.getByText(/원문을 확인한 지/)).toBeInTheDocument()

  const stored = JSON.parse(localStorage.getItem('lecturer-guide')!)
  stored.state.saved.push('jnue')
  localStorage.setItem('lecturer-guide', JSON.stringify(stored))
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'lecturer-guide' })) })
  fireEvent.click(within(screen.getByRole('article', { name: /전주교육대학교/ })).getByRole('button', { name: '준비 중' }))
  expect(useStore.getState().saved).toEqual(['dankook', 'inu', 'jnue'])
})

test('보고 있는 동안 마감되거나 재확인 안내가 떠도 카드의 자리와 초점이 남는다', () => {
  vi.useRealTimers()
  vi.useFakeTimers({ now: at('2026-12-31T11:59:30') })
  localStorage.clear()
  useStore.setState(useStore.getInitialState())
  const first = visit('?view=all&status=접수 중')
  const card = screen.getByRole('article', { name: /단국대학교/ })
  const checklist = within(card).getByText('지원 자격과 준비 서류').closest('details')!
  checklist.open = true
  const box = within(card).getByLabelText('강의계획서(대학 양식)')
  box.focus()
  const order = screen.getAllByRole('article')
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(within(card).getByText('마감')).toBeInTheDocument()
  expect(screen.getAllByRole('article')).toEqual(order)
  expect(checklist.open).toBe(true)
  expect(box).toHaveFocus()
  expect(screen.getByText(/^공고 2건/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '전체 상태' }))
  expect(document.getElementById('notice-dankook')!.closest('details')).toBe(screen.getByText('마감된 공고 2건').closest('details'))
  first.unmount()

  vi.setSystemTime(at('2027-01-01T23:59:30'))
  visit('?view=all')
  const link = within(screen.getByRole('article', { name: /전주교육대학교/ })).getByRole('link', { name: '공고 원문' })
  link.focus()
  act(() => { vi.advanceTimersByTime(30_000) })
  expect(link).toHaveTextContent('공고 원문 다시 확인')
  expect(link).toHaveFocus()
})

test('학위 문장과 공고 자격에서 확인되는 조건만 붙이고, 모르면 원문 확인으로 둔다', () => {
  const of = (degree: string, ...requirements: string[]) => degreesOf({ requirements }, { degree })
  expect(of('관련 전공 박사')).toEqual(['박사 필수'])
  expect(of('교육학 또는 심리학 박사')).toEqual(['박사 필수'])
  expect(of('박사+4년제 대학 강의경력 2년 이상 또는 동등 경력')).toEqual(['박사 필수'])
  expect(of('동일 전공 박사 또는 석사+현직 교사 7년')).toEqual(['석사 가능', '실무 경력 인정'])
  expect(of('석사 이상, 박사 우대')).toEqual(['석사 가능'])
  expect(of('학사 이상')).toEqual(['석사 가능', '학사 가능'])
  for (const text of ['공고문 확인', '교육학 박사 우대', '박사 또는 동등 자격']) expect(of(text)).toEqual(['원문 확인 필요'])
  expect(of('공고문 확인', '석사학위 이상 소지자', '산업체 경력 3년 이상')).toEqual(['석사 가능', '실무 경력 인정'])
  expect(of('공고문 확인', '외국 박사학위 소지자는 신고필증 제출', '산업체 경력은 인정하지 않음')).toEqual(['원문 확인 필요'])
  expect(of('박사', '석사학위 이상 소지자')).toEqual(['박사 필수'])
})

test('같은 조건 안은 하나라도, 다른 조건끼리는 모두 맞아야 하고 건수와 정렬이 그 결과를 따른다', () => {
  const now = at('2026-12-29T12:00:00')
  const edit = (id: string, patch: object) => ({ ...notices.find((n) => n.id === id)!, ...patch })
  const list = [edit('swu', { jobType: '겸임교원·강사', checkedAt: '2026-12-27' }), edit('inu', { checkedAt: '2026-12-29' }), edit('dnue', { jobType: '초빙교원', checkedAt: '2026-12-28' })]
  const filter = { ...all, sort: 'deadline' as const }
  const ids = (f: object) => search(list, { ...filter, ...f }, now).map((n) => n.id)
  expect(ids({ region: ['서울', '대구'] })).toEqual(['swu', 'dnue'])
  expect(ids({ region: ['서울', '대구'], jobType: ['강사'] })).toEqual(['swu'])
  expect(ids({ status: ['마감 임박', '접수 예정'] })).toEqual(['swu', 'dnue'])
  expect(ids({ sort: 'checked' })).toEqual(['inu', 'dnue', 'swu'])
  const sizes = search(list, { ...filter, sort: 'courses' }, now).map((n) => n.courses.length)
  expect(sizes).toEqual([...sizes].sort((a, b) => b - a))
  // 이미 고른 지역은 다른 지역의 건수를 줄이지 않고, 다른 조건은 줄인다
  const { region } = facetCounts(list, { ...filter, region: ['서울'], jobType: ['강사'] }, now)
  expect([region['서울'], region['인천'], region['대구']]).toEqual([1, 1, 0])
  const wide = widen(list, { ...filter, region: ['대구'], jobType: ['강사'] }, now)!
  expect([wide.released, wide.found.map((n) => n.id)]).toEqual([['jobType'], ['dnue']])
})

test('결과 보기를 누르면 조건 묶음을 먼저 접고 나서 결과 건수로 초점을 옮긴다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  render(<App />)
  const toggle = screen.getByRole('button', { name: '필터' })
  fireEvent.click(toggle)
  const count = screen.getByText(/^공고 \d+건, /)
  const expanded: (string | null)[] = []
  count.addEventListener('focus', () => expanded.push(toggle.getAttribute('aria-expanded')))
  fireEvent.click(screen.getByRole('button', { name: /^결과 \d+건 보기$/ }))
  expect(count).toHaveFocus()
  expect(expanded).toEqual(['false'])
})

test('카드의 정보 칸은 늘 같은 순서이고, 공고에 없는 값은 없다고 적는다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  const courses = dankook.courses.map((c) => ({ ...c, hours: undefined }))
  notices.push({ ...dankook, id: 'bare', univ: '빈칸대학교', courses, pay: undefined, benefits: undefined, term: undefined, process: undefined })
  try {
    render(<App />)
    const cells = (name: RegExp) =>
      [...within(screen.getByRole('article', { name })).getByLabelText('모집 조건').children].map((row) => [row.querySelector('dt')!.textContent, row.querySelector('dd')!.textContent])
    const none = '공고에 없음'
    expect(cells(/빈칸대학교/)).toEqual([['주당 시수', none], ['보수·처우', none], ['모집 유형', '강사'], ['임용 기간', none], ['전형 일정', none]])
    const filled = cells(/단국대학교/)
    expect(filled.map(([k]) => k)).toEqual(['주당 시수', '보수·처우', '모집 유형', '임용 기간', '전형 일정'])
    expect(filled[0][1]).toBe('과목별 2-6시수')
    expect(filled[4][1]).toContain('서류심사날짜는 공고에 없음')
  } finally {
    notices.pop()
  }
  const [a, b] = dankook.courses
  expect(hoursOf([{ ...a, hours: 3 }, { ...b, hours: undefined }])).toEqual({ text: '3시수', missing: 1 })
})

test('다음 전형은 마지막 날이 끝날 때까지 보이고 일정 탭에도 나온다', () => {
  const n = { ...dankook, process: [{ step: '발표', date: '2027-01-20' }, { step: '면접', date: '2027-01-05', endDate: '2027-01-07' }, { step: '등록', note: '추후 안내' }] }
  const next = (s: string) => { const p = nextStep(n, at(s)); return p && [p.step, stepBadge(p, at(s))] }
  expect(next('2027-01-04T23:59:00')).toEqual(['면접', 'D-1'])
  expect(next('2027-01-05T00:00:00')).toEqual(['면접', '오늘'])
  expect(next('2027-01-07T23:59:00')).toEqual(['면접', '진행 중'])
  expect(next('2027-01-08T00:00:00')).toEqual(['발표', 'D-12'])
  expect(next('2027-01-21T00:00:00')).toBeUndefined()
  expect(eventsOf([n]).filter((e) => !isPast(e, at('2027-01-07T23:59:00'))).map((e) => e.step?.step)).toEqual(['면접', '발표'])

  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  const first = visit('')
  expect(within(screen.getByRole('article', { name: /서울여자대학교/ })).getByText(/^다음 전형/)).toHaveTextContent('임용 예정자 발표 D-17')
  first.unmount()
  visit('?tab=schedule')
  expect(screen.getByText('임용 예정자 발표')).toBeInTheDocument()
})

test('과목이 많으면 조건에 맞는 과목부터 보이고 나머지는 접으며, 거른 과목도 펴서 볼 수 있다', async () => {
  const { first, more } = splitCourses(dankook.courses)
  expect([...first, ...more]).toEqual(dankook.courses)
  expect(splitCourses(dankook.courses.slice(0, 6)).more).toEqual([])
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  const whole = visit('')
  const card = () => within(screen.getByRole('article', { name: /단국대학교/ }))
  const list = (name: string) => card().getByText(name).closest('ul')!
  expect(list(first[0].name).closest('details')).toBeNull()
  expect(list(more[0].name).closest('details')).not.toHaveAttribute('open')
  whole.unmount()

  const target = dankook.courses.at(-1)!
  visit(`?q=${encodeURIComponent(target.name)}`)
  expect(list(target.name).closest('details')).toBeNull()
  expect(card().queryByText(first[0].name)).toBeNull()
  fireEvent.click(card().getByText(`조건에 맞지 않는 과목 ${dankook.courses.length - 1}개`))
  expect(await card().findByText(first[0].name)).toBeInTheDocument()
})

test('예전 단일 값 주소에 조건을 더해 공유하고 칩으로 하나씩 지우며, 좁은 화면의 묶음은 접혀 있다', () => {
  localStorage.clear()
  useStore.setState({ ...useStore.getInitialState(), interest: '' })
  const first = visit('?region=대구')
  const names = () => screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))
  const toggle = screen.getByRole('button', { name: '필터 1' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const before = names().length
  const seoul = screen.getByRole('button', { name: '서울' })
  expect(seoul).toHaveAttribute('aria-description', '1건')
  fireEvent.click(seoul)
  expect(names()).toHaveLength(before + 1)
  fireEvent.click(screen.getByRole('button', { name: '박사 필수' }))
  fireEvent.change(screen.getByRole('combobox', { name: '정렬' }), { target: { value: 'courses' } })
  expect(screen.queryByRole('option', { name: '추천순' })).toBeNull()
  const [shared, result] = [location.search, names()]
  const q = new URLSearchParams(shared)
  expect([q.getAll('region'), q.getAll('degree'), q.get('sort')]).toEqual([['대구', '서울'], ['박사 필수'], 'courses'])
  first.unmount()

  visit(shared)
  expect(names()).toEqual(result)
  const picked = () => screen.queryByRole('list', { name: '고른 조건' })
  expect(within(picked()!).getAllByRole('button')).toHaveLength(3)
  fireEvent.click(screen.getByRole('button', { name: '지역 대구 지우기' }))
  expect(new URLSearchParams(location.search).getAll('region')).toEqual(['서울'])
  expect(screen.getByText(/^공고 \d+건, /)).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }))
  expect(picked()).toBeNull()
  expect(names()).toHaveLength(notices.length)
})
