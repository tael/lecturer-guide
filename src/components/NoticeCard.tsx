import clsx from 'clsx'
import { Bookmark, ChevronDown, ClipboardList, ExternalLink, TriangleAlert } from 'lucide-react'
import { thumbOf } from '@/images'
import { formatKst, notices, statusOf } from '@/notices'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { CourseItem } from './CourseItem'
import { DeadlineBadge } from './DeadlineBadge'

function Checklist({ notice, open }: { notice: Notice; open: boolean }) {
  const { done, toggleDone } = useStore()
  const conditional = notice.conditionalDocs ?? []
  const required = notice.docs.filter((d) => !conditional.some((c) => c.doc === d))
  const count = required.filter((d) => done.includes(`${notice.id}:${d}`)).length
  const check = (doc: string, note?: string) => {
    const key = `${notice.id}:${doc}`
    const on = done.includes(key)
    return (
      <label key={doc} className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={on} onChange={() => toggleDone(key)} />
        <span>
          <span className={clsx(on && 'text-ink-soft line-through')}>{doc}</span>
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
        {required.length > 0 && <span className="tag border border-line bg-white text-ink-soft">서류 {count}/{required.length}</span>}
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
    <div className="order-1 mx-4 mt-3 rounded-lg border border-line bg-canvas px-3 py-2.5 text-sm md:mx-0 md:mb-1">
      <h3 className="flex items-center gap-1.5 font-semibold"><TriangleAlert size={16} aria-hidden className="shrink-0 text-accent" />접수 주의사항</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5">{list.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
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
  // 주의사항은 모바일에서 접수 버튼 바로 위, 데스크톱에서 오른쪽 열 맨 위에 온다. 모바일은 두 열을 contents 로 풀고 order 로 순서를 맞춘다
  return (
    <article id={`notice-${notice.id}`} aria-label={`${notice.univ} ${notice.unit}`} className="surface flex scroll-mt-4 flex-col md:grid md:grid-cols-[17rem_1fr]">
      <div className="contents md:sticky md:top-0 md:block md:self-start md:p-5">
        <div className="px-4 pt-4 md:p-0">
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
        </div>
        <div className="order-2 mt-3 flex gap-2 px-4 pb-4 md:p-0">{isOpen ? [apply, source] : [source, apply]}</div>
      </div>
      <div className="contents md:block md:min-w-0 md:border-l md:border-line md:px-5 md:pt-2">
        <Cautions list={notice.cautions} />
        <div className="order-3 border-t border-line px-4 pt-1 md:border-t-0 md:p-0">
          {openChecklist && <Checklist notice={notice} open />}
          <ul className="divide-y divide-line">{notice.courses.map((c) => <CourseItem key={c.name} course={c} />)}</ul>
          {rest > 0 && <p className="mt-1 mb-3 text-sm text-ink-soft">필터로 가린 과목 {rest}개</p>}
          {!openChecklist && <Checklist notice={notice} open={false} />}
        </div>
      </div>
    </article>
  )
}
