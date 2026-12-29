import clsx from 'clsx'
import { PROGRESS, progressOf, stepsDone } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'

export function ProgressBadge({ notice }: { notice: Notice }) {
  const store = useStore()
  const current = progressOf(notice, store)
  if (!current) return null
  const count = stepsDone(notice, store)
  return (
    <span className={clsx('tag border', current === 'preparing' ? 'border-line text-ink-soft' : 'border-ink text-ink')}>
      {current === 'preparing' && count > 0 ? `접수 ${count}/${notice.steps!.length}단계` : PROGRESS[current]}
    </span>
  )
}
