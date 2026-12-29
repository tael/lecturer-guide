import { useState } from 'react'
import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { eventsOf, isPast, notices } from '@/notices'
import { useStore } from '@/store'
import { Events } from './Events'
import { IcsOptionChecks, SavedIcsButton } from './IcsButton'
import { MonthCalendar } from './MonthCalendar'

const MODES = [{ id: 'list', label: '목록' }, { id: 'month', label: '달력' }] as const

export function Schedule({ now }: { now: Date }) {
  const saved = useStore((s) => s.saved)
  const [mode, setMode] = useState<(typeof MODES)[number]['id']>('list')
  const events = eventsOf(notices)
  const past = events.filter((e) => isPast(e, now))
  const next = events.filter((e) => !isPast(e, now))
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="일정 보기" className="flex rounded-lg bg-line p-0.5">
          {MODES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
              className={clsx('min-h-11 rounded-md px-3 text-sm font-semibold whitespace-nowrap transition-colors', mode === id ? 'bg-white text-ink shadow-sm' : 'text-ink-soft')}>
              {label}
            </button>
          ))}
        </div>
        <IcsOptionChecks />
        <SavedIcsButton list={notices.filter((n) => saved.includes(n.id))} now={now} />
      </div>
      {mode === 'month' ? <MonthCalendar events={events} now={now} /> : (
        <>
          {next.length > 0 ? <Events list={next} now={now} /> : <p className="surface p-10 text-center text-ink-soft">남은 일정이 없습니다.</p>}
          {past.length > 0 && (
            <details className="group mt-4">
              <summary className="flex min-h-12 items-center gap-2 font-semibold text-ink-soft">
                지난 일정 {past.length}건
                <ChevronDown size={18} aria-hidden className="transition-transform group-open:rotate-180" />
              </summary>
              <Events list={past} now={now} />
            </details>
          )}
        </>
      )}
    </>
  )
}
