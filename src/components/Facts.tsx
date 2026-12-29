import type { ReactNode } from 'react'
import clsx from 'clsx'
import { hoursOf, lacksDate, NOT_IN_NOTICE } from '@/facts'
import { formatStepDate, isDated, isStepOver } from '@/notices'
import type { Notice, ProcessStep } from '@/types'

export const None = () => <span className="text-ink-soft">{NOT_IN_NOTICE}</span>

export function Hours({ notice, filtered }: { notice: Notice; filtered: boolean }) {
  const hours = hoursOf(notice.courses)
  if (!hours) return <None />
  return (
    <>
      <span className="font-semibold">{hours.text}</span>
      {filtered && <span className="text-ink-soft"> (조건에 맞는 과목)</span>}
      {hours.missing > 0 && <span className="block text-ink-soft">과목 {hours.missing}개는 {NOT_IN_NOTICE}</span>}
    </>
  )
}

export function Pay({ notice: { pay, benefits = [] } }: { notice: Notice }) {
  if (!pay && benefits.length === 0) return <None />
  return (
    <>
      {pay ?? <span className="text-ink-soft">보수는 {NOT_IN_NOTICE}</span>}
      {benefits.length > 0 && <span className="block text-ink-soft">{benefits.join(', ')}</span>}
    </>
  )
}

function Step({ step, now }: { step: ProcessStep; now: Date }) {
  const dated = isDated(step) ? step : undefined
  const over = dated !== undefined && isStepOver(dated, now)
  const detail = [over && '지남', lacksDate(step) && `날짜는 ${NOT_IN_NOTICE}`, step.note].filter(Boolean).join(', ')
  return (
    <li className={clsx(over && 'text-ink-soft')}>
      {step.step}{dated && <> <time dateTime={dated.date} className="font-semibold">{formatStepDate(dated)}</time></>}
      {detail && <span className="block text-ink-soft">{detail}</span>}
    </li>
  )
}

export function Steps({ notice: { process = [] }, now }: { notice: Notice; now: Date }) {
  if (process.length === 0) return <None />
  return <ol className="space-y-1">{process.map((p) => <Step key={p.step} step={p} now={now} />)}</ol>
}

/** 지원할지 정할 때 보는 순서로 늘어놓은 정보 칸. 공고끼리 견주기 쉽게 없는 값도 자리를 지킨다. filtered 는 조건에 맞는 과목만 남은 공고인지 */
export function Facts({ notice, now, filtered }: { notice: Notice; now: Date; filtered: boolean }) {
  const rows: { name: string; value: ReactNode }[] = [
    { name: '주당 시수', value: <Hours notice={notice} filtered={filtered} /> },
    { name: '보수·처우', value: <Pay notice={notice} /> },
    { name: '모집 유형', value: notice.jobType },
    { name: '임용 기간', value: notice.term ?? <None /> },
    { name: '전형 일정', value: <Steps notice={notice} now={now} /> },
  ]
  return (
    <dl aria-label="모집 조건" className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-2 border-b border-line py-4 text-sm">
      {rows.map(({ name, value }) => <div key={name} className="contents"><dt className="text-ink-soft">{name}</dt><dd>{value}</dd></div>)}
    </dl>
  )
}
