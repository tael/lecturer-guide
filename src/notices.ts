import raw from './data/notices.json'
import { rankOf, tagsOf } from './fit'
import type { Course, Notice, Status, View } from './types'

export const { checkedAt, semester, excluded } = raw
export const notices = raw.notices as Notice[]
/** 전체 보기에서 한 번에 가릴 수 있는 분야 */
export const HIDEABLE = ['유아·보육', '교과교육']

export const inView = (c: Course, view: View) => view === 'all' || c.fit !== undefined
export const coursesIn = (view: View) => notices.flatMap((n) => n.courses.filter((c) => inView(c, view)))
export const fieldsIn = (view: View) => [...new Set(coursesIn(view).map((c) => c.field))].sort()

export function statusOf(n: Notice, now: Date): Status {
  if (now < new Date(n.start)) return 'upcoming'
  return now < new Date(n.end) ? 'open' : 'closed'
}

const DAY = 86_400_000
/** 한국 날짜 번호. 보는 기기의 시간대와 무관하게 센다 */
const kstDay = (d: Date) => Math.floor((d.getTime() + 9 * 3_600_000) / DAY)

export function badge(n: Notice, now: Date): string {
  const s = statusOf(n, now)
  if (s === 'closed') return '마감'
  const left = kstDay(new Date(s === 'open' ? n.end : n.start)) - kstDay(now)
  if (s === 'upcoming') return left === 0 ? '오늘 접수 시작' : `접수 ${left}일 전`
  return left === 0 ? '오늘 마감' : `마감 D-${left}`
}

export const formatKst = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso))

export interface Filter { query: string; field: string; region: string; view: View; hidden: string[] }

const best = (n: Notice) => Math.min(...n.courses.map(rankOf))

/**
 * 조건에 맞는 과목만 남긴 공고를 마감 빠른 순으로, 마감된 공고는 뒤로 돌려준다.
 * 추천 보기에서는 적합도가 높은 공고와 과목이 먼저 온다. 분야를 직접 고르면 가리기는 적용하지 않는다
 */
export function search(list: Notice[], f: Filter, now: Date): Notice[] {
  const q = f.query.trim().toLowerCase()
  return list
    .filter((n) => !f.region || n.region.split('·').includes(f.region))
    .map((n) => {
      const whole = `${n.univ} ${n.unit} ${n.region}`.toLowerCase().includes(q)
      return {
        ...n,
        courses: n.courses
          .filter((c) =>
            inView(c, f.view) &&
            (f.field ? c.field === f.field : !f.hidden.includes(c.field)) &&
            (whole || `${c.name} ${c.field} ${c.note} ${tagsOf(c).join(' ')}`.toLowerCase().includes(q)))
          .sort((a, b) => (f.view === 'fit' ? rankOf(a) - rankOf(b) : 0)),
      }
    })
    .filter((n) => n.courses.length > 0)
    .sort((a, b) =>
      Number(statusOf(a, now) === 'closed') - Number(statusOf(b, now) === 'closed') ||
      (f.view === 'fit' ? best(a) - best(b) : 0) || Date.parse(a.end) - Date.parse(b.end))
}
