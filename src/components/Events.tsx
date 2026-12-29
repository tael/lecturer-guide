import clsx from 'clsx'
import { formatKst, formatStepDate, isPast, type ScheduleEvent } from '@/notices'
import { submittedIds } from '@/progress'
import { useStore } from '@/store'
import { IcsButton } from './IcsButton'
import { ProgressBadge } from './ProgressBadge'

const LABEL: Record<ScheduleEvent['kind'], string> = { start: '접수 시작', end: '접수 마감', step: '전형' }

/** 접수 시작과 마감, 전형을 날짜순으로 보이는 목록. 남은 마감은 캘린더 파일로 받을 수 있다 */
export function Events({ list, now }: { list: ScheduleEvent[]; now: Date }) {
  const submitted = submittedIds(useStore())
  return (
    <ol className="surface divide-y divide-line px-5">
      {list.map((e) => {
        const { n, kind, at, step } = e
        const past = isPast(e, now)
        const exportable = kind === 'end' && !past
        return (
          <li key={[n.id, kind, at, step?.step].join()} className={clsx('grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-4 md:grid-cols-[10rem_5rem_1fr_auto]', past && 'text-ink-soft')}>
            <time dateTime={step?.date ?? at} className="font-semibold">{step ? formatStepDate(step) : formatKst(at)}</time>
            <span className={clsx('justify-self-end text-sm font-bold md:justify-self-start', !past && (kind === 'end' && !submitted.includes(n.id) ? 'text-accent' : 'text-primary'))}>{LABEL[kind]}</span>
            <span className={clsx(!exportable && 'col-span-2')}>
              {n.univ} <span className="text-sm text-ink-soft">{n.unit}</span>{kind !== 'start' && <> <ProgressBadge notice={n} /></>}
              {step && <span className="block text-sm"><b className="font-semibold">{step.step}</b>{step.note && ` ${step.note}`}</span>}
            </span>
            {exportable && <IcsButton notice={n} className="-my-2.5 -mr-2" />}
          </li>
        )
      })}
    </ol>
  )
}
