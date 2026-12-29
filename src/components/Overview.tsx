import clsx from 'clsx'
import { showsFit } from '@/fit'
import { coursesIn, formatKst, interestFirst, inView, NO_FILTER, notices, search, SOON, statusOf } from '@/notices'
import { submittedIds } from '@/progress'
import { useStore } from '@/store'
import type { Notice, View } from '@/types'
import { DeadlineBadge } from './DeadlineBadge'

const UNIVS = new Set(notices.map((n) => n.univ)).size
const ITEM = 'min-h-11 items-center gap-2 rounded-lg px-2.5 whitespace-nowrap hover:bg-canvas'

interface Props { now: Date; view: View; hidden: string[]; onView: (v: View) => void; onSoon: () => void; onPick: (n: Notice) => void }

/** 한 줄 요약. 좁은 화면에는 가장 먼저 마감되는 공고(관심 계열이 있으면 그 계열에서)와 마감 임박 건수만 남긴다. 제출 완료한 공고는 둘 다에서 뺀다. 마감 임박은 누르면 나오는 목록과 건수가 같도록 지금 보기에서 센다 */
export function Overview({ now, view, hidden, onView, onSoon, onPick }: Props) {
  const store = useStore()
  const { interest } = store
  const submitted = submittedIds(store)
  const soon = search(notices, { ...NO_FILTER, status: [SOON], view, hidden, sort: 'deadline', submitted }, now)
  const urgent = notices
    .filter((n) => statusOf(n, now) === 'open' && !submitted.includes(n.id) && n.courses.some((c) => inView(c, view)))
    .sort((a, b) => interestFirst(a, b, interest) || Date.parse(a.end) - Date.parse(b.end)).slice(0, 2)
  const stats = [
    { label: SOON, value: `${soon.length}건`, go: onSoon, always: true },
    showsFit(interest)
      ? { label: '추천 과목', value: `${coursesIn('fit').length}개`, go: () => onView('fit') }
      : { label: '전체 과목', value: `${coursesIn('all').length}개`, go: () => onView('all') },
    { label: '전체 대학', value: `${UNIVS}곳`, go: () => onView('all') },
  ]
  return (
    <section aria-label="요약" className="surface flex flex-wrap items-center p-0.5 text-sm">
      {urgent.map((n, i) => (
        <button key={n.id} type="button" onClick={() => onPick(n)} className={clsx(ITEM, i === 0 ? 'flex' : 'hidden xl:flex')}>
          <DeadlineBadge notice={n} now={now} />
          <span className="font-semibold">{n.univ}</span>
          <span className="hidden text-ink-soft md:inline">{formatKst(n.end)}</span>
        </button>
      ))}
      <div className="ml-auto flex flex-wrap">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={s.go} className={clsx(ITEM, s.always ? 'flex' : 'hidden md:flex')}>
            <span className="text-ink-soft">{s.label}</span><b className="font-semibold">{s.value}</b>
          </button>
        ))}
      </div>
    </section>
  )
}
