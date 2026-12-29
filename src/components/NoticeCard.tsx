import clsx from 'clsx'
import { Bookmark, ChevronDown, ClipboardList, Columns2, ExternalLink, GraduationCap, TriangleAlert } from 'lucide-react'
import { dayLabel } from '@/calendar'
import { thumbOf } from '@/images'
import { checkedAgo, formatKst, formatStepDate, needsRecheck, nextStep, notices, statusOf, stepBadge } from '@/notices'
import { docKey, requiredDocs } from '@/prep'
import { progressOf } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { CourseList } from './CourseList'
import { DeadlineBadge } from './DeadlineBadge'
import { Facts } from './Facts'
import { IcsButton } from './IcsButton'
import { LinkButton } from './LinkButton'
import { ProgressBadge } from './ProgressBadge'
import { ProgressControl } from './ProgressControl'

function Checklist({ notice, open }: { notice: Notice; open: boolean }) {
  const { done, toggleDone } = useStore()
  const conditional = notice.conditionalDocs ?? []
  const waivers = notice.waivers ?? []
  const { required, left } = requiredDocs(notice, done)
  const check = (doc: string, note?: string, strike = true) => {
    const key = docKey(notice, doc)
    const on = done.includes(key)
    return (
      <label key={doc} className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={on} onChange={() => toggleDone(key)} />
        <span>
          <span className={clsx(on && strike && 'text-ink-soft line-through')}>{doc}</span>
          {note && <span className="block text-ink-soft">{note}</span>}
        </span>
      </label>
    )
  }
  return (
    <details open={open} className={clsx('group/check rounded-lg border border-line bg-canvas px-3', open ? 'my-3' : 'mt-2 mb-3')}>
      <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <ClipboardList size={16} aria-hidden className="text-ink-soft" />
        지원 자격과 준비 서류
        {required.length > 0 && <span className="tag border border-line bg-white text-ink-soft">서류 {required.length - left.length}/{required.length}</span>}
        <ChevronDown size={18} aria-hidden className="ml-auto text-ink-soft transition-transform group-open/check:rotate-180" />
      </summary>
      <div className="grid gap-5 border-t border-line py-3 text-sm lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">접수 방법과 자격</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-soft">
            <li>접수 기간 {formatKst(notice.start)} ~ {formatKst(notice.end)}</li>
            <li>{notice.how}</li>
            {notice.requirements.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">준비 서류</h3>
          {required.map((d) => check(d))}
          {waivers.map((w) => check(w.label, undefined, false))}
          {conditional.length > 0 && (
            <div role="group" aria-label="해당하면 내는 서류" className="mt-2 border-t border-line pt-2">
              <p className="font-semibold">해당하면 내는 서류</p>
              {conditional.map((c) => check(c.doc, c.note))}
            </div>
          )}
          <p className="mt-1 text-ink-soft">전체 제출 서류는 공고 원문에서 확인하세요.</p>
        </div>
      </div>
    </details>
  )
}

function Cautions({ list }: { list: string[] }) {
  if (list.length === 0) return null
  return (
    <div className="mt-3 rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm">
      <h3 className="flex items-center gap-1.5 font-semibold"><TriangleAlert size={16} aria-hidden className="shrink-0 text-accent" />접수 주의사항</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">{list.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  )
}

const CTA = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold whitespace-nowrap'

/** 공고 원문 링크. 확인한 지 오래된 접수 중 공고면 다시 보라는 안내로 감싼다. 안내가 생기거나 없어져도 같은 링크 요소를 써서 키보드 초점이 남는다 */
function SourceLink({ notice, now, stale, className }: { notice: Notice; now: Date; stale: boolean; className: string }) {
  return (
    <div className={stale ? 'basis-full rounded-lg bg-accent-soft p-3 text-sm' : 'flex flex-1'}>
      {stale && (
        <div className="mb-2">
          <p className="font-semibold text-accent">원문을 확인한 지 {checkedAgo(notice, now)}일 지났습니다</p>
          <p className="mt-1">마감일이나 과목이 바뀌었을 수 있으니 지원 전에 다시 확인하세요.</p>
        </div>
      )}
      <a href={notice.sourceUrl} target="_blank" rel="noreferrer" className={clsx(CTA, stale ? 'border border-accent bg-white text-accent hover:bg-canvas' : className)}>
        {stale ? '공고 원문 다시 확인' : '공고 원문'} <ExternalLink size={15} aria-hidden />
      </a>
    </div>
  )
}

/** compared 는 비교하려고 고른 공고인지. onToggleSaved 를 주면 저장 버튼이 저장 값을 바로 바꾸는 대신 부른다 */
interface Props { notice: Notice; now: Date; compared: boolean; onCompare: (n: Notice) => void; openChecklist: boolean; onToggleSaved?: (id: string) => void }

export function NoticeCard({ notice, now, compared, onCompare, openChecklist, onToggleSaved }: Props) {
  const store = useStore()
  const { saved, toggleSaved } = store
  const thumb = thumbOf(notice.id)
  const isSaved = saved.includes(notice.id)
  const isOpen = statusOf(notice, now) === 'open'
  const isUpcoming = statusOf(notice, now) === 'upcoming'
  // 지원 전에 다시 보라는 안내라 제출을 마친 공고에는 띄우지 않는다
  const stale = needsRecheck(notice, now) && progressOf(notice, store) !== 'submitted'
  const others = notices.find((n) => n.id === notice.id)!.courses.filter((c) => !notice.courses.includes(c))
  const next = nextStep(notice, now)
  const strong = 'bg-primary text-white hover:bg-primary/90'
  const quiet = 'border border-line bg-white text-ink hover:bg-canvas'
  const apply = <a key="apply" href={notice.applyUrl} target="_blank" rel="noreferrer" className={clsx(CTA, isOpen ? strong : quiet)}>접수 사이트 <ExternalLink size={15} aria-hidden /></a>
  const source = <SourceLink key="source" notice={notice} now={now} stale={stale} className={isOpen ? quiet : strong} />
  // 주의사항과 원문 재확인 안내는 어느 폭에서든 접수 버튼 바로 위에 둔다. CSS 로 순서를 바꾸지 않아 화면과 키보드·화면 낭독기의 순서가 같다
  return (
    <article id={`notice-${notice.id}`} tabIndex={-1} aria-label={`${notice.univ} ${notice.unit}`} className="surface scroll-mt-4 md:grid md:grid-cols-[17rem_1fr]">
      <div className="p-4 md:sticky md:top-0 md:self-start md:p-5">
        <div>
          <div className="-my-2.5 flex items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1"><DeadlineBadge notice={notice} now={now} /><ProgressBadge notice={notice} /></div>
            <div className="-mr-2 flex shrink-0">
              <button type="button" aria-pressed={compared} onClick={() => onCompare(notice)}
                className={clsx('flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold', compared ? 'bg-primary-soft text-primary' : 'text-ink-soft hover:bg-canvas')}>
                <Columns2 size={18} aria-hidden />비교
              </button>
              <button type="button" aria-pressed={isSaved} onClick={() => (onToggleSaved ?? toggleSaved)(notice.id)}
                className={clsx('flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-canvas', isSaved ? 'text-primary' : 'text-ink-soft')}>
                <Bookmark size={18} aria-hidden fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? '저장됨' : '저장'}
              </button>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3">
            {thumb ? <img src={thumb} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover" /> : (
              <div aria-hidden className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-ink-soft"><GraduationCap size={24} /></div>
            )}
            <div className="min-w-0">
              <h2 className="text-lg font-bold">{notice.univ}</h2>
              <p className="text-sm text-ink-soft">{notice.unit} · {notice.region}</p>
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between gap-1">
            <p className="text-sm font-semibold">
              {isUpcoming && <span className="block">{formatKst(notice.start)} 접수 시작</span>}
              <span className="block">{formatKst(notice.end)} 마감</span>
              {next && <span className="block">다음 전형 {formatStepDate(next)} {next.step} <span className="whitespace-nowrap">{stepBadge(next, now)}</span></span>}
              <span className="block font-normal text-ink-soft">{dayLabel(notice.checkedAt)} 원문 확인</span>
            </p>
            <div className="-my-2 -mr-2 flex shrink-0 flex-col items-start">
              {(isOpen || isUpcoming) && <IcsButton notice={notice} />}
              <LinkButton notice={notice} />
            </div>
          </div>
        </div>
        <Cautions list={notice.cautions} />
        <div className={clsx('mt-3 flex flex-wrap', stale ? 'gap-3' : 'gap-2')}>{isOpen && !stale ? [apply, source] : [source, apply]}</div>
      </div>
      <div className="min-w-0 border-t border-line px-4 md:border-t-0 md:border-l md:px-5">
        <Facts notice={notice} now={now} filtered={others.length > 0} />
        <ProgressControl notice={notice} />
        {openChecklist && <Checklist notice={notice} open />}
        <CourseList list={notice.courses} others={others} />
        {!openChecklist && <Checklist notice={notice} open={false} />}
      </div>
    </article>
  )
}
