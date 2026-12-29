import clsx from 'clsx'
import { ChevronRight } from 'lucide-react'
import { coursesIn, formatKst, inView, isSoon, notices, statusOf } from '@/notices'
import { useStore } from '@/store'
import type { Notice, View } from '@/types'
import { DeadlineBadge } from './DeadlineBadge'

const UNIVS = new Set(notices.map((n) => n.univ)).size

interface Props { now: Date; onView: (v: View) => void; onSchedule: () => void; onSaved: () => void; onPick: (n: Notice) => void }

/** 첫 화면 요약. 먼저 마감되는 공고 두 건과 주요 수치 */
export function Overview({ now, onView, onSchedule, onSaved, onPick }: Props) {
  const { saved, done, view } = useStore()
  const urgent = notices
    .filter((n) => statusOf(n, now) === 'open' && n.courses.some((c) => inView(c, view)))
    .sort((a, b) => Date.parse(a.end) - Date.parse(b.end)).slice(0, 2)
  const stats = [
    { label: '마감 임박', value: notices.filter((n) => isSoon(n, now)).length, unit: '건', go: onSchedule, hot: true },
    { label: '추천 과목', value: coursesIn('fit').length, unit: '개', go: () => onView('fit') },
    { label: '전체 대학', value: UNIVS, unit: '곳', go: () => onView('all') },
    { label: '저장됨', value: saved.length, unit: '건', go: onSaved },
  ]
  return (
    <section aria-label="요약" className="grid gap-3 md:grid-cols-[1fr_24rem]">
      {urgent.length > 0 && (
        <div className="rounded-3xl bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-ink-soft">{view === 'fit' ? '추천 과목이 있는 곳 중 먼저 마감' : '먼저 마감되는 곳'}</h2>
          <ul className="mt-1">
            {urgent.map((n) => {
              const count = n.docs.filter((d) => done.includes(`${n.id}:${d}`)).length
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => onPick(n)} className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 text-left hover:bg-canvas">
                    <DeadlineBadge notice={n} now={now} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{n.univ}</span>
                      <span className="block text-sm text-ink-soft">{formatKst(n.end)}{n.docs.length > 0 && `, 서류 ${count}/${n.docs.length} 준비`}</span>
                    </span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-soft" />
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <div className="grid grid-cols-4 rounded-3xl bg-white p-2 shadow-card md:grid-cols-2">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={s.go} className="rounded-2xl px-1 py-2.5 text-center hover:bg-canvas md:px-4 md:text-left">
            <span className="block text-xs text-ink-soft md:text-sm">{s.label}</span>
            <span className={clsx('text-xl font-bold md:text-2xl', s.hot && s.value > 0 && 'text-accent')}>{s.value}<span className="ml-0.5 text-sm font-medium">{s.unit}</span></span>
          </button>
        ))}
      </div>
    </section>
  )
}
