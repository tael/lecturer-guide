import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { formatKst, notices } from '@/notices'
import { submittedIds } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { ProgressBadge } from './ProgressBadge'

interface Event { n: Notice; at: string; end: boolean }

function Events({ list, past = false }: { list: Event[]; past?: boolean }) {
  const submitted = submittedIds(useStore())
  return (
    <ol className="surface divide-y divide-line px-5">
      {list.map(({ n, at, end }) => (
        <li key={n.id + at} className={clsx('grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-4 md:grid-cols-[10rem_5rem_1fr] md:items-center', past && 'text-ink-soft')}>
          <time dateTime={at} className="font-semibold">{formatKst(at)}</time>
          <span className={clsx('text-sm font-bold', !past && (end && !submitted.includes(n.id) ? 'text-accent' : 'text-primary'))}>{end ? '접수 마감' : '접수 시작'}</span>
          <span className="col-span-2 md:col-span-1">{n.univ} <span className="text-sm text-ink-soft">{n.unit}</span>{end && <> <ProgressBadge notice={n} /></>}</span>
        </li>
      ))}
    </ol>
  )
}

export function Schedule({ now }: { now: Date }) {
  const events = notices
    .flatMap((n) => [{ n, at: n.start, end: false }, { n, at: n.end, end: true }])
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const past = events.filter((e) => new Date(e.at) <= now)
  const next = events.filter((e) => new Date(e.at) > now)
  return (
    <>
      {next.length > 0 ? <Events list={next} /> : <p className="surface p-10 text-center text-ink-soft">남은 접수 일정이 없습니다.</p>}
      {past.length > 0 && (
        <details className="group mt-4">
          <summary className="flex min-h-12 items-center gap-2 font-semibold text-ink-soft">
            지난 일정 {past.length}건
            <ChevronDown size={18} aria-hidden className="transition-transform group-open:rotate-180" />
          </summary>
          <Events list={past} past />
        </details>
      )}
    </>
  )
}
