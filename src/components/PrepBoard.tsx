import { ChevronRight } from 'lucide-react'
import { formatKst, statusOf, timeLeft } from '@/notices'
import { requiredDocs } from '@/prep'
import { progressOf } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { DeadlineBadge } from './DeadlineBadge'
import { SavedIcsButton } from './IcsButton'
import { ProgressBadge } from './ProgressBadge'

function DocsLeft({ notice: n }: { notice: Notice }) {
  const done = useStore((s) => s.done)
  if (n.docs.length === 0) return <span className="text-ink-soft">서류는 공고 원문 확인</span>
  const { left } = requiredDocs(n, done)
  return left.length > 0 ? <b className="font-semibold">남은 서류 {left.length}개</b> : <span className="text-ink-soft">필수 서류 준비됨</span>
}

function Row({ notice: n, now, onPick }: { notice: Notice; now: Date; onPick: () => void }) {
  const progress = progressOf(n, useStore())
  const closed = statusOf(n, now) === 'closed'
  return (
    <li>
      <button type="button" onClick={onPick} className="flex min-h-11 w-full items-center gap-3 rounded-lg py-3 text-left hover:bg-canvas">
        <span className="grid min-w-0 flex-1 gap-x-4 gap-y-1 md:grid-cols-[11rem_1fr_auto] md:items-center">
          <span className="flex flex-wrap gap-1">
            <DeadlineBadge notice={n} now={now} />
            {progress ? <ProgressBadge notice={n} /> : !closed && <span className="tag border border-line text-ink-soft">시작 전</span>}
          </span>
          <span><span className="font-semibold">{n.univ}</span> <span className="text-sm text-ink-soft">{n.unit}</span></span>
          <span className="flex flex-wrap gap-x-3 text-sm md:justify-end">
            {!closed && progress !== 'submitted' && <DocsLeft notice={n} />}
            <span className="text-ink-soft">{closed ? `${formatKst(n.end)} 마감` : timeLeft(n, now)}</span>
          </span>
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-ink-soft" />
      </button>
    </li>
  )
}

/** 저장한 공고의 남은 서류, 진행 상태, 남은 시간을 한 줄씩 보인다. 누르면 그 공고 카드로 간다 */
export function PrepBoard({ list, now, onPick }: { list: Notice[]; now: Date; onPick: (n: Notice) => void }) {
  return (
    <section aria-label="지원 준비 현황" className="mb-6">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold">지원 준비 현황</h2>
        <SavedIcsButton list={list} now={now} />
      </div>
      <ul className="surface divide-y divide-line px-4">
        {list.map((n) => <Row key={n.id} notice={n} now={now} onPick={() => onPick(n)} />)}
      </ul>
    </section>
  )
}
