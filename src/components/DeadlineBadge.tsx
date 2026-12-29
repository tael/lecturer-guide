import clsx from 'clsx'
import { badge, isSoon, statusOf } from '@/notices'
import { submittedIds } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'

export function DeadlineBadge({ notice, now }: { notice: Notice; now: Date }) {
  const s = statusOf(notice, now)
  const submitted = submittedIds(useStore())
  return (
    <span className={clsx('tag',
      s === 'closed' ? 'bg-primary-soft text-ink-soft' : isSoon(notice, now, submitted) ? 'bg-accent-soft text-accent' : 'bg-primary-soft text-ink')}>
      {badge(notice, now)}
    </span>
  )
}
