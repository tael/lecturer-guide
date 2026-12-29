import { useRef, useState } from 'react'
import clsx from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { dayLabel, shiftMonth, weeksOf } from '@/calendar'
import { isPast, kstIso, type ScheduleEvent } from '@/notices'
import { submittedIds } from '@/progress'
import { useStore } from '@/store'
import { Events } from './Events'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const dateOf = (e: ScheduleEvent) => kstIso(new Date(e.at)).slice(0, 10)
const univsOf = (list: ScheduleEvent[]) => [...new Set(list.map((e) => e.n.univ))]

interface DayProps { date: string; events: ScheduleEvent[]; now: Date; selected: boolean; onSelect: () => void }

/** 날짜 한 칸. 좁은 화면에는 건수만, 넓은 화면에는 대학 이름까지 보인다 */
function Day({ date, events, now, selected, onSelect }: DayProps) {
  const submitted = submittedIds(useStore())
  const today = date === kstIso(now).slice(0, 10)
  const kinds = [
    { kind: '마감', name: '접수 마감', list: events.filter((e) => e.kind === 'end') },
    { kind: '시작', name: '접수 시작', list: events.filter((e) => e.kind === 'start') },
    { kind: '전형', name: '전형', list: events.filter((e) => e.kind === 'step') },
  ].filter((k) => k.list.length > 0)
  const number = (
    <span aria-current={today ? 'date' : undefined}
      className={clsx('flex size-6 items-center justify-center rounded-full text-sm', today ? 'bg-primary font-bold text-white' : events.length > 0 ? 'font-semibold' : 'text-ink-soft')}>
      {Number(date.slice(8))}
    </span>
  )
  const box = 'flex min-h-20 w-full flex-col items-center gap-1 px-0.5 py-1 md:min-h-24 md:items-start md:px-1.5'
  if (kinds.length === 0) return <div className={box}>{number}</div>
  const label = [`${dayLabel(date)}${today ? ' 오늘' : ''}`, ...kinds.map((k) => `${k.name} ${k.list.length}건 ${univsOf(k.list).join(', ')}`)].join(', ')
  return (
    <button type="button" aria-label={label} aria-pressed={selected} onClick={onSelect}
      className={clsx(box, 'rounded-lg text-left hover:bg-canvas', selected && 'bg-canvas ring-2 ring-primary ring-inset')}>
      {number}
      {kinds.map(({ kind, list }) => {
        const left = list.filter((e) => !isPast(e, now))
        const urgent = kind === '마감' && left.some((e) => !submitted.includes(e.n.id))
        return (
          <span key={kind} className={clsx('max-w-full text-xs', left.length === 0 && 'text-ink-soft')}>
            <span className={clsx('inline-block rounded px-1 py-0.5 font-semibold whitespace-nowrap', urgent ? 'bg-accent-soft text-accent' : 'bg-primary-soft')}>{kind} {list.length}</span>
            {univsOf(list).map((u) => <span key={u} className="mt-0.5 hidden truncate md:block">{u}</span>)}
          </span>
        )
      })}
    </button>
  )
}

/** 월 달력과 그 아래 일정 목록. 날짜를 누르면 그날 일정만 남는다 */
export function MonthCalendar({ events, now }: { events: ScheduleEvent[]; now: Date }) {
  const current = kstIso(now).slice(0, 7)
  const [month, setMonth] = useState(current)
  const [picked, setPicked] = useState('')
  const months = [current, ...events.map((e) => dateOf(e).slice(0, 7))].sort()
  const inMonth = events.filter((e) => dateOf(e).startsWith(month))
  const shown = picked ? inMonth.filter((e) => dateOf(e) === picked) : inMonth
  const move = (by: number) => { setMonth(shiftMonth(month, by)); setPicked('') }
  const heading = useRef<HTMLHeadingElement>(null)
  // 누른 버튼이 사라지므로 초점을 바로 옆 일정 제목으로 옮겨 목록으로 이어지게 한다
  const showMonth = () => { setPicked(''); heading.current?.focus() }
  const arrow ='flex size-11 items-center justify-center rounded-lg text-ink hover:bg-canvas disabled:cursor-default disabled:text-line disabled:hover:bg-transparent'
  const monthName = `${Number(month.slice(5))}월`
  const title = `${month.slice(0, 4)}년 ${monthName}`
  return (
    <>
      <section aria-label="접수와 전형 일정 달력" className="surface p-1 md:p-4">
        <div className="flex items-center justify-center gap-2">
          <button type="button" aria-label="이전 달" disabled={month <= months[0]} onClick={() => move(-1)} className={arrow}><ChevronLeft size={20} aria-hidden /></button>
          <h2 aria-live="polite" className="min-w-32 text-center text-lg font-bold">{title}</h2>
          <button type="button" aria-label="다음 달" disabled={month >= months.at(-1)!} onClick={() => move(1)} className={arrow}><ChevronRight size={20} aria-hidden /></button>
        </div>
        <table aria-label={title} className="mt-1 w-full table-fixed border-collapse">
          <thead>
            <tr>{WEEKDAYS.map((d) => <th key={d} scope="col" className="py-2 text-center text-sm font-medium text-ink-soft md:px-3.5 md:text-left">{d}</th>)}</tr>
          </thead>
          <tbody>
            {weeksOf(month).map((week, i) => (
              <tr key={i} className="border-t border-line">
                {week.map((date, d) => (
                  <td key={d} className="p-0 align-top">
                    {date && <Day date={date} events={inMonth.filter((e) => dateOf(e) === date)} now={now} selected={picked === date} onSelect={() => setPicked(picked === date ? '' : date)} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="my-1 flex min-h-11 items-center justify-between gap-3">
        <div role="status"><h3 ref={heading} tabIndex={-1} className="font-semibold">{picked ? dayLabel(picked) : monthName} 일정 {shown.length}건</h3></div>
        {picked && <button type="button" onClick={showMonth} className="min-h-11 rounded-lg px-2 text-sm font-semibold hover:bg-primary-soft">이 달 일정 모두 보기</button>}
      </div>
      {shown.length > 0 ? <Events list={shown} now={now} /> : <p className="surface p-10 text-center text-ink-soft">이 달에는 일정이 없습니다.</p>}
    </>
  )
}
