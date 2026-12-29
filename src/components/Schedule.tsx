import clsx from 'clsx'
import { formatKst, notices } from '@/notices'

export function Schedule({ now }: { now: Date }) {
  const events = notices
    .flatMap((n) => [{ n, at: n.start, label: '접수 시작' }, { n, at: n.end, label: '접수 마감' }])
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return (
    <ol className="divide-y divide-line rounded-3xl bg-white px-5 shadow-card md:px-7">
      {events.map(({ n, at, label }) => {
        const past = new Date(at) < now
        const end = label === '접수 마감'
        return (
          <li key={n.id + label} className={clsx('grid gap-x-6 gap-y-1 py-4 md:grid-cols-[11rem_5rem_1fr] md:items-center', past && 'text-ink-soft')}>
            <time dateTime={at} className="font-semibold">{formatKst(at)}</time>
            <span className={clsx('text-sm font-bold', !past && (end ? 'text-accent' : 'text-primary'))}>{label}{past && ' (지남)'}</span>
            <span>{n.univ} <span className="text-sm text-ink-soft">{n.unit}</span></span>
          </li>
        )
      })}
    </ol>
  )
}
