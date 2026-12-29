import raw from './data/notices.json'
import { DEGREES, degreesOf } from './degree'
import { rankOf, showsFit, tagsOf } from './fit'
import { matches } from './match'
import { AREAS, type Course, type Interest, type Notice, type ProcessStep, type Status, type View } from './types'

export const { checkedAt, semester, excluded } = raw
export const notices = raw.notices as Notice[]
/** 관심 계열이 교육인 사람이 전체 보기에서 한 번에 가릴 수 있는 분야 */
export const HIDEABLE = ['유아·보육', '교과교육']

const regionsOf = (n: Notice) => n.region.split('·')
/** 한 공고가 여러 직급을 함께 뽑으면 직급마다 나눈다 */
const jobTypesOf = (n: Notice) => n.jobType.split(/[·,]/).map((t) => t.trim()).filter(Boolean)
/** 검색에 쓰는 직급 이름. 대학마다 겸임교원과 겸임교수로 다르게 적어 어느 쪽으로 찾아도 나오게 한다 */
const jobTypeNames = (n: Notice) => [n.jobType, ...['교수', '교원'].map((t) => n.jobType.replace(/(겸임|초빙)교[수원]/g, `$1${t}`))]

export const inView = (c: Course, view: View) => view === 'all' || c.fit !== undefined
export const coursesIn = (view: View) => notices.flatMap((n) => n.courses.filter((c) => inView(c, view)))
export const fieldsIn = (view: View) => [...new Set(coursesIn(view).map((c) => c.field))].sort()

/** 관심 계열 과목이 있는 공고를 앞에 둔다. 관심 계열을 고르지 않았으면 순서를 바꾸지 않는다 */
export const interestFirst = (a: Notice, b: Notice, interest?: Interest) => {
  const off = (n: Notice) => Number(!n.courses.some((c) => c.area === interest))
  return off(a) - off(b)
}

const offArea = (c: Course, interest?: Interest) => Number(c.area !== interest)
/** 관심 계열 과목을 앞에 둔 공고. 저장한 공고처럼 조건으로 거르지 않은 카드에 쓴다 */
export const interestCourses = (n: Notice, interest?: Interest): Notice =>
  interest ? { ...n, courses: [...n.courses].sort((a, b) => offArea(a, interest) - offArea(b, interest)) } : n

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

/** 공고에 날짜가 적힌 전형 단계 */
export type DatedStep = ProcessStep & { date: string }
export const isDated = (p: ProcessStep): p is DatedStep => p.date !== undefined
const midnight = (date: string) => `${date}T00:00:00+09:00`
/** 전형에는 시각이 없으므로 마지막 날이 끝나야 지난 것으로 본다 */
const stepEnd = (p: DatedStep) => new Date(Date.parse(midnight(p.endDate ?? p.date)) + DAY).toISOString()

const formatDay = (date: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short' }).format(new Date(midnight(date)))
/** 전형 날짜. 기간이면 첫날과 마지막 날을 함께 적는다 */
export const formatStepDate = (p: DatedStep) => (p.endDate && p.endDate !== p.date ? `${formatDay(p.date)} ~ ${formatDay(p.endDate)}` : formatDay(p.date))

export const isStepOver = (p: DatedStep, now: Date) => new Date(stepEnd(p)) <= now
/** 날짜가 적힌 전형 단계 중 아직 끝나지 않은 가장 이른 것 */
export const nextStep = (n: Notice, now: Date): DatedStep | undefined =>
  (n.process ?? []).filter(isDated).filter((p) => !isStepOver(p, now)).sort((a, b) => a.date.localeCompare(b.date))[0]
/** 끝나지 않은 전형 단계까지 남은 날. 첫날이 지난 기간이면 진행 중이다 */
export function stepBadge(p: DatedStep, now: Date): string {
  const left = kstDay(new Date(midnight(p.date))) - kstDay(now)
  if (left > 0) return `D-${left}`
  return left === 0 ? '오늘' : '진행 중'
}

/** 일정 한 건. until 은 지난 일정으로 넘기는 시각이고, step 은 전형 일정에만 있다 */
export interface ScheduleEvent { n: Notice; kind: 'start' | 'end' | 'step'; at: string; until: string; step?: DatedStep }
/** 공고마다 접수 시작과 마감, 날짜가 적힌 전형 단계를 뽑아 이른 순으로 늘어놓는다 */
export const eventsOf = (list: Notice[]): ScheduleEvent[] =>
  list.flatMap((n): ScheduleEvent[] => [
    { n, kind: 'start', at: n.start, until: n.start },
    { n, kind: 'end', at: n.end, until: n.end },
    ...(n.process ?? []).filter(isDated).map((step): ScheduleEvent => ({ n, kind: 'step', at: midnight(step.date), until: stepEnd(step), step })),
  ]).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
export const isPast = (e: ScheduleEvent, now: Date) => new Date(e.until) <= now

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

/** 여러 개 고르는 조건. 순서는 화면의 순서이고, 열쇠는 주소 쿼리 이름이라 바꾸지 않는다 */
export const FACETS = { area: '계열', region: '지역', jobType: '모집 유형', degree: '학위·경력', field: '분야', status: '접수 상태' } as const
export type FacetKey = keyof typeof FACETS
export const FACET_KEYS = Object.keys(FACETS) as FacetKey[]
export type Facets = Record<FacetKey, string[]>
/** 검색어와 고른 조건. 빈 배열은 고르지 않은 것이다 */
export type FilterState = Facets & { query: string }
export const NO_FILTER: FilterState = { query: '', area: [], region: [], jobType: [], degree: [], field: [], status: [] }

/** 정렬 이름. 추천순은 관심 계열이 교육인 사람에게만 보인다 */
export const SORTS = { fit: '추천순', deadline: '마감 빠른순', checked: '최근 확인순', courses: '모집 과목 많은순' } as const
export type Sort = keyof typeof SORTS
export interface Filter extends FilterState { view: View; hidden: string[]; sort: Sort; interest?: Interest; submitted?: string[] }

/** 공고에 실제로 있는 선택지. 계열과 분야는 지금 보기에 있는 과목에서만 뽑는다 */
export function optionsOf(key: FacetKey, view: View): string[] {
  switch (key) {
    case 'area': return AREAS.filter((a) => coursesIn(view).some((c) => c.area === a))
    case 'region': return [...new Set(notices.flatMap(regionsOf))]
    case 'jobType': return [...new Set(notices.flatMap(jobTypesOf))]
    case 'degree': return DEGREES.filter((d) => notices.some((n) => n.courses.some((c) => degreesOf(n, c).includes(d))))
    case 'field': return fieldsIn(view)
    case 'status': return Object.keys(STATUSES)
  }
}

/** 조건 하나를 바꾼다. 계열을 고르면 그 계열에 없는 분야는 함께 풀어, 두 조건이 어긋나 0건이 되지 않게 한다 */
export function setFacet(f: Facets, key: FacetKey, values: string[]): Partial<Facets> {
  if (key !== 'area' || values.length === 0) return { [key]: values }
  const fields = new Set(coursesIn('all').filter((c) => values.includes(c.area)).map((c) => c.field))
  return { area: values, field: f.field.filter((x) => fields.has(x)) }
}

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

/** 정렬마다 두 공고의 앞뒤. 같으면 마감 빠른 순으로 정한다 */
const COMPARE: Record<Sort, (a: Notice, b: Notice) => number> = {
  fit: (a, b) => best(a) - best(b),
  deadline: byEnd,
  checked: (a, b) => b.checkedAt.localeCompare(a.checkedAt),
  courses: (a, b) => b.courses.length - a.courses.length,
}
/** 고른 값 중 하나라도 맞으면 된다. 고르지 않았으면 모두 맞는다 */
const hit = (picked: string[], values: string[]) => picked.length === 0 || values.some((v) => picked.includes(v))

/**
 * 조건에 맞는 과목만 남긴 공고를 고른 순서로, 마감된 공고는 뒤로 돌려준다.
 * 같은 조건에서 고른 값은 하나라도, 서로 다른 조건은 모두 맞아야 한다.
 * 모집 과목 많은순은 조건에 맞는 과목만 센다.
 * 관심 계열(interest)을 고르면 그 계열의 공고와 과목이 먼저 온다.
 * 추천순은 적합도가 높은 공고부터, 적합도가 같으면 마감 빠른 순이다. 공고 안의 과목은 추천을 보는 사람에게만 적합도순이고, 그 밖에는 공고에 적힌 순서다.
 * 분야를 직접 고르면 가리기는 적용하지 않는다.
 * since 를 주면 그 뒤에 마감된 공고는 있던 자리에 둔다
 */
export function search(list: Notice[], f: Filter, now: Date, since = now): Notice[] {
  const ranked = showsFit(f.interest) || f.view === 'fit' || f.sort === 'fit'
  return list
    .filter((n) => f.status.length === 0 || f.status.some((s) => STATUSES[s](n, listedAt(n, now, since), f.submitted)))
    .filter((n) => hit(f.region, regionsOf(n)) && hit(f.jobType, jobTypesOf(n)))
    .map((n) => ({
      ...n,
      courses: n.courses
        .filter((c) =>
          inView(c, f.view) &&
          (f.field.length > 0 ? f.field.includes(c.field) : !f.hidden.includes(c.field)) &&
          hit(f.area, [c.area]) &&
          (f.degree.length === 0 || hit(f.degree, degreesOf(n, c))) &&
          (!f.query.trim() || matches(f.query, n.univ, [n.unit, n.region, ...jobTypeNames(n), c.name, c.area, c.field, c.degree, c.note, ...(ranked ? tagsOf(c) : [])], c.field)))
        .sort((a, b) => offArea(a, f.interest) - offArea(b, f.interest) || (ranked ? rankOf(a) - rankOf(b) : 0)),
    }))
    .filter((n) => n.courses.length > 0)
    .sort((a, b) => closedLast(a, b, now, since) || interestFirst(a, b, f.interest) || COMPARE[f.sort](a, b) || byEnd(a, b))
}

/** 선택지마다 그 조건에서 그것만 골랐을 때 나오는 공고 수. 다른 조건은 그대로 두고, 목록의 건수처럼 마감된 공고는 세지 않는다 */
export function facetCounts(list: Notice[], f: Filter, now: Date, since = now): Record<FacetKey, Record<string, number>> {
  // 검색어는 한 번만 맞춰 보고, 남은 공고에서 선택지를 하나씩 센다
  const found = search(list, { ...f, ...NO_FILTER, query: f.query, hidden: [] }, now, since)
  const count = (key: FacetKey, option: string) =>
    search(found, { ...f, query: '', ...setFacet(f, key, [option]) }, now, since).filter((n) => statusOf(n, now) !== 'closed').length
  const counts = (key: FacetKey) => Object.fromEntries(optionsOf(key, f.view).map((o) => [o, count(key, o)]))
  return Object.fromEntries(FACET_KEYS.map((key) => [key, counts(key)])) as Record<FacetKey, Record<string, number>>
}

/** 마감되지 않은 공고 수. 목록 위에 보이는 건수와 같다 */
export const countActive = (list: Notice[], f: Filter, now: Date) => search(list, f, now).filter((n) => statusOf(n, now) !== 'closed').length

/** 조건 하나를 뺀 결과. patch 는 그 조건을 빼는 값이고, count 는 그때 나오는 공고 수다 */
export interface Drop { key: FacetKey | 'query' | 'view' | 'hidden'; patch: Partial<Filter>; count: number }

/** 고른 조건을 하나씩만 빼 보고, 공고가 나오는 것만 돌려준다 */
export function dropOne(list: Notice[], f: Filter, now: Date): Drop[] {
  const patches: Omit<Drop, 'count'>[] = FACET_KEYS.filter((k) => f[k].length > 0).map((k) => ({ key: k, patch: { [k]: [] } }))
  if (f.query.trim()) patches.unshift({ key: 'query', patch: { query: '' } })
  if (f.view === 'fit') patches.push({ key: 'view', patch: { view: 'all' } })
  if (f.hidden.length > 0 && f.field.length === 0) patches.push({ key: 'hidden', patch: { hidden: [] } })
  return patches.map((p) => ({ ...p, count: countActive(list, { ...f, ...p.patch }, now) })).filter((d) => d.count > 0)
}

/** 0건일 때 먼저 풀어 볼 순서. 지원할 수 있는지를 가르는 학위와 계열은 나중에 푼다 */
const RELEASE: FacetKey[] = ['field', 'status', 'jobType', 'region', 'degree', 'area']
/** 적게 푸는 조합부터 늘어놓는다 */
const subsets = (keys: FacetKey[]) =>
  keys.reduce<FacetKey[][]>((sets, k) => [...sets, ...sets.map((s) => [...s, k])], [[]]).sort((a, b) => a.length - b.length)

/** 결과가 0건일 때 전체 보기에서 고른 조건을 되도록 적게 풀어 처음으로 결과가 나오는 조건, 공고, 푼 조건(released). 분야 가리기는 가린 채로 결과가 없을 때만 푼다 */
export function widen(list: Notice[], f: Filter, now: Date): { filter: Filter; found: Notice[]; released: FacetKey[] } | undefined {
  for (const released of subsets(RELEASE.filter((k) => f[k].length > 0))) {
    const base: Filter = { ...f, view: 'all', ...Object.fromEntries(released.map((k) => [k, []])) }
    for (const filter of [base, { ...base, hidden: [] }]) {
      const found = search(list, filter, now)
      if (found.length > 0) return { filter, found, released }
    }
  }
}
