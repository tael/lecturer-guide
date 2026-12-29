import raw from './data/notices.json'
import { rankOf, showsFit, tagsOf } from './fit'
import { matches } from './match'
import type { Course, Interest, Notice, Status, View } from './types'

export const { checkedAt, semester, excluded } = raw
export const notices = raw.notices as Notice[]
/** 관심 계열이 교육인 사람이 전체 보기에서 한 번에 가릴 수 있는 분야 */
export const HIDEABLE = ['유아·보육', '교과교육']

export const REGIONS = [...new Set(notices.flatMap((n) => n.region.split('·')))]

export const inView = (c: Course, view: View) => view === 'all' || c.fit !== undefined
export const coursesIn = (view: View) => notices.flatMap((n) => n.courses.filter((c) => inView(c, view)))
export const fieldsIn = (view: View) => [...new Set(coursesIn(view).map((c) => c.field))].sort()

/** 관심 계열 과목이 있는 공고를 앞에 둔다. 관심 계열을 고르지 않았으면 순서를 바꾸지 않는다 */
export const interestFirst = (a: Notice, b: Notice, interest?: Interest) => {
  const off = (n: Notice) => Number(!n.courses.some((c) => c.area === interest))
  return off(a) - off(b)
}

export function statusOf(n: Notice, now: Date): Status {
  if (now < new Date(n.start)) return 'upcoming'
  return now < new Date(n.end) ? 'open' : 'closed'
}

const DAY = 86_400_000
const KST = 9 * 3_600_000
/** 한국 날짜 번호. 보는 기기의 시간대와 무관하게 센다 */
const kstDay = (d: Date) => Math.floor((d.getTime() + KST) / DAY)
/** 한국 시각을 2026-12-31T12:00:00 꼴로 적는다. 앞 10자는 날짜, 앞 7자는 달이다 */
export const kstIso = (d: Date) => new Date(d.getTime() + KST).toISOString().slice(0, 19)

export function badge(n: Notice, now: Date): string {
  const s = statusOf(n, now)
  if (s === 'closed') return '마감'
  const left = kstDay(new Date(s === 'open' ? n.end : n.start)) - kstDay(now)
  if (s === 'upcoming') return left === 0 ? '오늘 접수 시작' : `접수 ${left}일 전`
  return left === 0 ? '오늘 마감' : `마감 D-${left}`
}

/** 접수 중이면 마감까지, 접수 전이면 접수 시작까지 남은 시간. 마감됐으면 빈 문자열이다 */
export function timeLeft(n: Notice, now: Date): string {
  const s = statusOf(n, now)
  if (s === 'closed') return ''
  const total = Math.floor((Date.parse(s === 'open' ? n.end : n.start) - now.getTime()) / 60_000)
  const [d, h, m] = [Math.floor(total / 1440), Math.floor(total / 60) % 24, total % 60]
  const parts = d > 0 ? [d && `${d}일`, h && `${h}시간`] : [h && `${h}시간`, m && `${m}분`]
  const text = parts.filter(Boolean).join(' ') || '1분 미만'
  return s === 'open' ? `${text} 남음` : `접수 시작까지 ${text}`
}

export const formatKst = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso))

export interface ScheduleEvent { n: Notice; at: string; end: boolean }
/** 공고마다 접수 시작과 마감을 뽑아 이른 순으로 늘어놓는다 */
export const eventsOf = (list: Notice[]): ScheduleEvent[] =>
  list.flatMap((n) => [{ n, at: n.start, end: false }, { n, at: n.end, end: true }])
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))

/** 접수 중이고 마감까지 남은 날이 3일 이하인 공고. 제출 완료한 공고(submitted)는 뺀다 */
export const isSoon = (n: Notice, now: Date, submitted: string[] = []) =>
  !submitted.includes(n.id) && statusOf(n, now) === 'open' && kstDay(new Date(n.end)) - kstDay(now) <= 3

const RECHECK_DAYS = 3
/** 공고 원문을 확인한 뒤 지난 날 수 */
export const checkedAgo = (n: Notice, now: Date) => kstDay(now) - kstDay(new Date(n.checkedAt))
/** 접수 중인데 확인한 지 3일이 넘어 원문을 다시 봐야 하는 공고 */
export const needsRecheck = (n: Notice, now: Date) => statusOf(n, now) === 'open' && checkedAgo(n, now) > RECHECK_DAYS

export const SOON = '마감 임박'
/** 접수 상태 필터. 이름이 화면에 그대로 보인다. 접수 중에는 마감 임박도 들어간다 */
export const STATUSES: Record<string, (n: Notice, now: Date, submitted?: string[]) => boolean> = {
  [SOON]: isSoon,
  '접수 중': (n, now) => statusOf(n, now) === 'open',
  '접수 예정': (n, now) => statusOf(n, now) === 'upcoming',
}

const CODE =/^(\d{8}|[가-힣]+\d{4}|그룹 \d{3})$/
/** note 맨 앞에 적힌 대학 내부 공고 번호를 나머지 설명과 나눈다 */
export function splitNote(note: string): { code: string; rest: string[] } {
  const parts = note.split(' · ').filter(Boolean)
  return CODE.test(parts[0] ?? '') ? { code: parts[0], rest: parts.slice(1) } : { code: '', rest: parts }
}

export type Sort = 'fit' | 'deadline'
export interface Filter { query: string; field: string; region: string; status: string; view: View; hidden: string[]; sort: Sort; interest?: Interest; submitted?: string[] }

/** 추천 과목이 없는 공고끼리 빼면 NaN 이 되지만 정렬에서 0 과 같게 다뤄진다 */
const best = (n: Notice) => Math.min(...n.courses.map(rankOf))

/** 목록을 보는 동안(since 이후) 마감된 공고는 마감 직전 시각으로 다뤄, 보고 있던 자리에서 옮기거나 빼지 않는다 */
const listedAt = (n: Notice, now: Date, since: Date) => {
  const end = Date.parse(n.end)
  return since.getTime() < end && end <= now.getTime() ? new Date(end - 1) : now
}
const closedLast = (a: Notice, b: Notice, now: Date, since: Date) => {
  const closed = (n: Notice) => Number(statusOf(n, listedAt(n, now, since)) === 'closed')
  return closed(a) - closed(b)
}
const byEnd = (a: Notice, b: Notice) => Date.parse(a.end) - Date.parse(b.end)
/** 마감 빠른 순. since 전에 마감된 공고는 뒤로 돌린다 */
export const byDeadline = (list: Notice[], now: Date, since = now) => [...list].sort((a, b) => closedLast(a, b, now, since) || byEnd(a, b))

/**
 * 조건에 맞는 과목만 남긴 공고를 고른 순서로, 마감된 공고는 뒤로 돌려준다.
 * 관심 계열(interest)을 고르면 그 계열의 공고와 과목이 먼저 온다.
 * 추천순은 적합도가 높은 공고부터, 적합도가 같으면 마감 빠른 순이다. 공고 안의 과목은 추천을 보는 사람에게만 적합도순이고, 그 밖에는 공고에 적힌 순서다.
 * 분야를 직접 고르면 가리기는 적용하지 않는다.
 * since 를 주면 그 뒤에 마감된 공고는 있던 자리에 둔다
 */
export function search(list: Notice[], f: Filter, now: Date, since = now): Notice[] {
  const ranked = showsFit(f.interest) || f.view === 'fit' || f.sort === 'fit'
  const offArea = (c: Course) => Number(c.area !== f.interest)
  return list
    .filter((n) => !f.status || STATUSES[f.status](n, listedAt(n, now, since), f.submitted))
    .filter((n) => !f.region || n.region.split('·').includes(f.region))
    .map((n) => ({
      ...n,
      courses: n.courses
        .filter((c) =>
          inView(c, f.view) &&
          (f.field ? c.field === f.field : !f.hidden.includes(c.field)) &&
          matches(f.query, n.univ, [n.unit, n.region, c.name, c.area, c.field, c.note, ...(ranked ? tagsOf(c) : [])]))
        .sort((a, b) => offArea(a) - offArea(b) || (ranked ? rankOf(a) - rankOf(b) : 0)),
    }))
    .filter((n) => n.courses.length > 0)
    .sort((a, b) => closedLast(a, b, now, since) || interestFirst(a, b, f.interest) || (f.sort === 'fit' ? best(a) - best(b) : 0) || byEnd(a, b))
}

/** 결과가 0건일 때 전체 보기에서 조건을 하나씩 풀어 처음으로 결과가 나오는 조건과 공고. 지역은 접수 상태보다 나중에 풀고, 분야 가리기는 가린 채로 결과가 없을 때만 푼다 */
export function widen(list: Notice[], f: Filter, now: Date): { filter: Filter; found: Notice[] } | undefined {
  const base: Filter = { ...f, view: 'all', field: '' }
  return [base, { ...base, status: '' }, { ...base, region: '' }, { ...base, status: '', region: '' }]
    .flatMap((filter) => [filter, { ...filter, hidden: [] }])
    .map((filter) => ({ filter, found: search(list, filter, now) }))
    .find((r) => r.found.length > 0)
}
