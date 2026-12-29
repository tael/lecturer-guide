import clsx from 'clsx'
import { Bookmark, ChevronDown, ExternalLink } from 'lucide-react'
import { formatKst, notices, statusOf } from '@/notices'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { CourseItem } from './CourseItem'
import { DeadlineBadge } from './DeadlineBadge'

function Checklist({ notice, open }: { notice: Notice; open: boolean }) {
  const { done, toggleDone } = useStore()
  const count = notice.docs.filter((d) => done.includes(`${notice.id}:${d}`)).length
  return (
    <details open={open} className={clsx('group/check border-line', open ? 'mb-2 border-b pb-3' : 'mt-3 border-t pt-1')}>
      <summary className="flex min-h-12 items-center gap-2 font-semibold">
        지원 자격과 준비 서류
        {notice.docs.length > 0 && <span className="text-sm font-medium text-ink-soft">{count}/{notice.docs.length} 준비</span>}
        <ChevronDown size={18} aria-hidden className="ml-auto text-ink-soft transition-transform group-open/check:rotate-180" />
      </summary>
      <div className="grid gap-5 pb-2 text-sm lg:grid-cols-2">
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
          {notice.docs.map((d) => {
            const key = `${notice.id}:${d}`
            const on = done.includes(key)
            return (
              <label key={d} className={clsx('flex min-h-10 items-center gap-3', on && 'text-ink-soft line-through')}>
                <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={on} onChange={() => toggleDone(key)} />
                {d}
              </label>
            )
          })}
          <p className="mt-1 text-ink-soft">전체 제출 서류는 공고 원문에서 확인하세요.</p>
        </div>
      </div>
    </details>
  )
}

export function NoticeCard({ notice, now, openChecklist }: { notice: Notice; now: Date; openChecklist: boolean }) {
  const { saved, toggleSaved } = useStore()
  const isSaved = saved.includes(notice.id)
  const isOpen = statusOf(notice, now) === 'open'
  const isUpcoming = statusOf(notice, now) === 'upcoming'
  const rest = notices.find((n) => n.id === notice.id)!.courses.length - notice.courses.length
  const strong = 'bg-primary text-white hover:bg-primary/90'
  const quiet = 'bg-primary-soft text-primary hover:bg-primary-soft/70'
  const cta = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 font-semibold whitespace-nowrap'
  const apply = <a key="apply" href={notice.applyUrl} target="_blank" rel="noreferrer" className={clsx(cta, isOpen ? strong : quiet)}>접수 사이트 <ExternalLink size={15} aria-hidden /></a>
  const source = <a key="source" href={notice.sourceUrl} target="_blank" rel="noreferrer" className={clsx(cta, isOpen ? quiet : strong)}>공고 원문 <ExternalLink size={15} aria-hidden /></a>
  return (
    <article id={`notice-${notice.id}`} aria-label={`${notice.univ} ${notice.unit}`} className="scroll-mt-4 rounded-3xl bg-white p-5 shadow-card md:grid md:grid-cols-[16.5rem_1fr] md:gap-8 md:p-6">
      <div className="md:sticky md:top-6 md:self-start">
        <div className="-mt-2 flex items-center justify-between gap-3">
          <DeadlineBadge notice={notice} now={now} />
          <button type="button" aria-pressed={isSaved} onClick={() => toggleSaved(notice.id)}
            className={clsx('-mr-2 flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold hover:bg-canvas', isSaved ? 'text-primary' : 'text-ink-soft')}>
            <Bookmark size={18} aria-hidden fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? '저장됨' : '저장'}
          </button>
        </div>
        <h2 className="mt-1 text-xl font-bold">{notice.univ}</h2>
        <p className="text-sm text-ink-soft">{notice.unit} · {notice.region}</p>
        <p className="mt-2 text-sm font-semibold">
          {isUpcoming && <span className="block">{formatKst(notice.start)} 접수 시작</span>}
          <span className="block">{formatKst(notice.end)} 마감</span>
        </p>
        <div className="mt-4 flex gap-2">{isOpen ? [apply, source] : [source, apply]}</div>
      </div>
      <div className="mt-4 min-w-0 border-t border-line pt-2 md:mt-0 md:border-0 md:pt-0">
        {openChecklist && <Checklist notice={notice} open />}
        <ul className="divide-y divide-line">{notice.courses.map((c) => <CourseItem key={c.name} course={c} />)}</ul>
        {rest > 0 && <p className="mt-1 text-sm text-ink-soft">필터로 가린 과목 {rest}개</p>}
        {!openChecklist && <Checklist notice={notice} open={false} />}
      </div>
    </article>
  )
}
