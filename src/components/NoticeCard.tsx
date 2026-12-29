import clsx from 'clsx'
import { Bookmark, ChevronDown, ClipboardList, ExternalLink } from 'lucide-react'
import { thumbOf } from '@/images'
import { formatKst, notices, statusOf } from '@/notices'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { CourseItem } from './CourseItem'
import { DeadlineBadge } from './DeadlineBadge'

function Checklist({ notice, open }: { notice: Notice; open: boolean }) {
  const { done, toggleDone } = useStore()
  const count = notice.docs.filter((d) => done.includes(`${notice.id}:${d}`)).length
  return (
    <details open={open} className={clsx('group/check rounded-lg border border-line bg-canvas px-3', open ? 'my-3' : 'mt-2 mb-3')}>
      <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <ClipboardList size={16} aria-hidden className="text-ink-soft" />
        지원 자격과 준비 서류
        {notice.docs.length > 0 && <span className="tag border border-line bg-white text-ink-soft">서류 {count}/{notice.docs.length}</span>}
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
  const thumb = thumbOf(notice.id)
  const isSaved = saved.includes(notice.id)
  const isOpen = statusOf(notice, now) === 'open'
  const isUpcoming = statusOf(notice, now) === 'upcoming'
  const rest = notices.find((n) => n.id === notice.id)!.courses.length - notice.courses.length
  const strong = 'bg-primary text-white hover:bg-primary/90'
  const quiet = 'border border-line bg-white text-ink hover:bg-canvas'
  const cta = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold whitespace-nowrap'
  const apply = <a key="apply" href={notice.applyUrl} target="_blank" rel="noreferrer" className={clsx(cta, isOpen ? strong : quiet)}>접수 사이트 <ExternalLink size={15} aria-hidden /></a>
  const source = <a key="source" href={notice.sourceUrl} target="_blank" rel="noreferrer" className={clsx(cta, isOpen ? quiet : strong)}>공고 원문 <ExternalLink size={15} aria-hidden /></a>
  return (
    <article id={`notice-${notice.id}`} aria-label={`${notice.univ} ${notice.unit}`} className="surface scroll-mt-4 md:grid md:grid-cols-[17rem_1fr]">
      <div className="p-4 md:sticky md:top-0 md:self-start md:p-5">
        <div className="-my-2.5 flex items-center justify-between gap-3">
          <DeadlineBadge notice={notice} now={now} />
          <button type="button" aria-pressed={isSaved} onClick={() => toggleSaved(notice.id)}
            className={clsx('-mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-canvas', isSaved ? 'text-primary' : 'text-ink-soft')}>
            <Bookmark size={18} aria-hidden fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? '저장됨' : '저장'}
          </button>
        </div>
        <div className="mt-2 flex items-center gap-3 md:block">
          {thumb && <img src={thumb} alt="" className="h-14 w-20 shrink-0 rounded-lg object-cover md:mb-3 md:h-24 md:w-full" />}
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{notice.univ}</h2>
            <p className="text-sm text-ink-soft">{notice.unit} · {notice.region}</p>
          </div>
        </div>
        <p className="mt-1 text-sm font-semibold">
          {isUpcoming && <span className="block">{formatKst(notice.start)} 접수 시작</span>}
          <span className="block">{formatKst(notice.end)} 마감</span>
        </p>
        <div className="mt-3 flex gap-2">{isOpen ? [apply, source] : [source, apply]}</div>
      </div>
      <div className="min-w-0 border-t border-line px-4 pt-1 md:border-t-0 md:border-l md:px-5 md:pt-2">
        {openChecklist && <Checklist notice={notice} open />}
        <ul className="divide-y divide-line">{notice.courses.map((c) => <CourseItem key={c.name} course={c} />)}</ul>
        {rest > 0 && <p className="mt-1 mb-3 text-sm text-ink-soft">필터로 가린 과목 {rest}개</p>}
        {!openChecklist && <Checklist notice={notice} open={false} />}
      </div>
    </article>
  )
}
