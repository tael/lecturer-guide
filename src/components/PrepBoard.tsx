import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import clsx from 'clsx'
import { ChevronDown, ChevronRight, NotebookPen } from 'lucide-react'
import { icsItems } from '@/ics'
import { formatKst, formatStepDate, nextStep, statusOf, stepBadge, timeLeft } from '@/notices'
import { byUrgency, requiredDocs } from '@/prep'
import { isSubmitted, STAGES, stageOf, stagesFor, type Stage } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { DeadlineBadge } from './DeadlineBadge'
import { IcsOptionChecks, SavedIcsButton } from './IcsButton'
import { StepChecks } from './StepChecks'

const STAGE_KEYS = Object.keys(STAGES) as Stage[]
/** 이름까지 보일 남은 서류 수 */
const NAMED_DOCS = 3

function DocsLeft({ notice: n }: { notice: Notice }) {
  const done = useStore((s) => s.done)
  if (n.docs.length === 0) return <span className="text-ink-soft">서류는 공고 원문 확인</span>
  const { left } = requiredDocs(n, done)
  if (left.length === 0) return <span className="text-ink-soft">필수 서류 준비됨</span>
  const rest = left.length - NAMED_DOCS
  return (
    <span>
      <b className="font-semibold">남은 서류 {left.length}개</b>{' '}
      <span className="text-ink-soft">{left.slice(0, NAMED_DOCS).join(', ')}{rest > 0 && ` 외 ${rest}개`}</span>
    </span>
  )
}

function Memo({ notice: n }: { notice: Notice }) {
  const memo = useStore((s) => s.memos[n.id]) ?? ''
  const setMemo = useStore((s) => s.setMemo)
  return (
    <details className="group/memo min-w-0 text-sm">
      <summary className="flex min-h-11 items-center gap-2 font-semibold">
        <NotebookPen size={16} aria-hidden className="shrink-0 text-ink-soft" />메모
        <span className="min-w-0 flex-1 truncate font-normal text-ink-soft group-open/memo:invisible">{memo}</span>
        <ChevronDown size={18} aria-hidden className="shrink-0 text-ink-soft transition-transform group-open/memo:rotate-180" />
      </summary>
      <textarea aria-label={`${n.univ} ${n.unit} 메모`} rows={3} value={memo} onChange={(e) => setMemo(n.id, e.target.value)}
        className="mb-2 block w-full rounded-lg border border-line bg-white p-3 text-base md:text-sm" />
    </details>
  )
}

/** onMove 는 지원 상태를 바꾸는 일을 받아 실행하고, 줄이 옮겨 가도 초점을 잇는다 */
interface RowProps { notice: Notice; now: Date; onPick: () => void; onMove: (apply: () => void) => void }

function Row({ notice: n, now, onPick, onMove }: RowProps) {
  const store = useStore()
  const allowed = stagesFor(n, store)
  const submitted = isSubmitted(n, store)
  const closed = statusOf(n, now) === 'closed'
  const next = submitted ? nextStep(n, now) : undefined
  const moveTo = (to: Stage) => onMove(() => store.setProgress(n.id, to === 'none' ? undefined : to))
  return (
    <li className="py-1">
      <button type="button" onClick={onPick} className="flex min-h-11 w-full items-center gap-3 rounded-lg py-2 text-left hover:bg-canvas">
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <DeadlineBadge notice={n} now={now} />
            <span className="text-sm text-ink-soft">{closed ? `${formatKst(n.end)} 마감` : timeLeft(n, now)}</span>
          </span>
          <span className="block"><span className="font-semibold">{n.univ}</span> <span className="text-sm text-ink-soft">{n.unit}</span></span>
          {!closed && !submitted && <span className="block text-sm"><DocsLeft notice={n} /></span>}
          {next && <span className="block text-sm">다음 전형 {formatStepDate(next)} {next.step} <span className="whitespace-nowrap">{stepBadge(next, now)}</span></span>}
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-soft" />
      </button>
      <div className="grid grid-cols-1 gap-x-6 md:grid-cols-[auto_1fr] md:items-start">
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          지원 상태
          <select aria-label={`${n.univ} ${n.unit} 지원 상태`} value={stageOf(n, store)} onChange={(e) => moveTo(e.target.value as Stage)}
            className="min-h-11 rounded-lg border border-line bg-white px-3 text-base font-semibold md:text-sm">
            {STAGE_KEYS.map((s) => <option key={s} value={s} disabled={!allowed.includes(s)}>{STAGES[s]}</option>)}
          </select>
        </label>
        <Memo notice={n} />
      </div>
      <StepChecks notice={n} onToggle={(key) => onMove(() => store.toggleStep(n.id, key))} />
    </li>
  )
}

/** 저장한 공고를 지원 상태로 나누고 급한 것부터 보인다. 공고 이름을 누르면 그 공고 카드로 간다 */
export function PrepBoard({ list, now, onPick }: { list: Notice[]; now: Date; onPick: (n: Notice) => void }) {
  const store = useStore()
  const [picked, setPicked] = useState<Stage | 'all'>('all')
  const [moved, setMoved] = useState('')
  const pressed = useRef<HTMLButtonElement>(null)
  const sorted = byUrgency(list, store, now)
  const inStage = (s: Stage | 'all') => (s === 'all' ? sorted : sorted.filter((n) => stageOf(n, store) === s))
  const shown = inStage(picked)
  const { deadlines, steps } = icsItems(list, now, { process: true })
  const move = (n: Notice, apply: () => void) => {
    const before = stageOf(n, useStore.getState())
    const from = document.activeElement as HTMLElement | null
    flushSync(apply)
    const after = stageOf(n, useStore.getState())
    if (after === before) return
    setMoved(`${n.univ} ${n.unit} 지원 상태 : ${STAGES[after]}`)
    // 고른 상태에서 빠져 줄이 사라지면 초점을 누른 상태 버튼으로 옮긴다
    const target = from?.isConnected ? from : pressed.current
    target?.focus()
  }
  return (
    <section aria-label="지원 준비 현황" className="mb-6">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="text-lg font-bold">지원 준비 현황</h2>
        {deadlines.length + steps.length > 0 && <IcsOptionChecks />}
        <SavedIcsButton list={list} now={now} />
      </div>
      <div role="group" aria-label="지원 상태로 나눠 보기" className="mb-2 flex flex-wrap gap-1">
        {(['all', ...STAGE_KEYS] as const).map((s) => (
          <button key={s} ref={picked === s ? pressed : undefined} type="button" aria-pressed={picked === s} onClick={() => { setPicked(s); setMoved('') }}
            className={clsx('min-h-11 rounded-lg border px-3 text-sm font-medium whitespace-nowrap transition-colors',
              picked === s ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-ink')}>
            {`${s === 'all' ? '전체' : STAGES[s]} ${inStage(s).length}`}
          </button>
        ))}
      </div>
      <p className="mb-2 text-sm text-ink-soft">마감 3일 이내를 먼저, 그다음은 남은 시간에 비해 남은 서류가 많은 순으로 보입니다.</p>
      <p role="status" className="text-sm font-semibold not-empty:mb-2">{moved}</p>
      {shown.length === 0 ? <p className="surface p-6 text-center text-ink-soft">이 상태의 공고가 없습니다.</p> : (
        <ul className="surface divide-y divide-line px-4">
          {shown.map((n) => <Row key={n.id} notice={n} now={now} onPick={() => onPick(n)} onMove={(apply) => move(n, apply)} />)}
        </ul>
      )}
    </section>
  )
}
