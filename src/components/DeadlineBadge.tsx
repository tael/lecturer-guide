import clsx from 'clsx'
import { badge, isSoon, statusOf } from '@/notices'
import type { Notice } from '@/types'

export function DeadlineBadge({ notice, now }: { notice: Notice; now: Date }) {
  const s = statusOf(notice, now)
  return (
    <span className={clsx('inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-sm font-bold whitespace-nowrap',
      s === 'closed' ? 'bg-line text-ink-soft' : isSoon(notice, now) ? 'bg-accent-soft text-accent' : 'bg-primary-soft text-primary')}>
      {badge(notice, now)}
    </span>
  )
}
