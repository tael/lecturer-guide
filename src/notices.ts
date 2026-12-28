import raw from './data/notices.json'
import type { Notice, Status } from './types'

export const { checkedAt, semester, excluded } = raw
export const notices: Notice[] = raw.notices
export const fields = [...new Set(notices.flatMap((n) => n.courses.map((c) => c.field)))].sort()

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

export interface Filter { query: string; field: string; region: string }

/** 조건에 맞는 과목만 남긴 공고를 마감 빠른 순으로, 마감된 공고는 뒤로 돌려준다 */
export function search(list: Notice[], f: Filter, now: Date): Notice[] {
  const q = f.query.trim().toLowerCase()
  return list
    .filter((n) => !f.region || n.region.split('·').includes(f.region))
    .map((n) => {
      const whole = `${n.univ} ${n.unit} ${n.region}`.toLowerCase().includes(q)
      return {
        ...n,
        courses: n.courses.filter(
          (c) => (!f.field || c.field === f.field) && (whole || `${c.name} ${c.field} ${c.note}`.toLowerCase().includes(q)),
        ),
      }
    })
    .filter((n) => n.courses.length > 0)
    .sort((a, b) =>
      Number(statusOf(a, now) === 'closed') - Number(statusOf(b, now) === 'closed') || Date.parse(a.end) - Date.parse(b.end))
}
