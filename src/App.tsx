import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { Bookmark, CalendarDays, ExternalLink, List, Search } from 'lucide-react'
import { TIERS, tagsOf } from './fit'
import { HIDEABLE, badge, checkedAt, coursesIn, excluded, fieldsIn, formatKst, notices, search, semester, statusOf } from './notices'
import { useStore } from './store'
import type { Course, Notice, Tier, View } from './types'

const TABS = [
  { id: 'list', label: '공고', Icon: List },
  { id: 'schedule', label: '일정', Icon: CalendarDays },
  { id: 'saved', label: '저장', Icon: Bookmark },
] as const
type Tab = (typeof TABS)[number]['id']
const VIEWS: { id: View; label: string }[] = [{ id: 'fit', label: '교육공학 추천' }, { id: 'all', label: '전체 보기' }]
const TIER_STYLE: Record<Tier, string> = {
  best: 'bg-primary text-white', strong: 'bg-primary-soft text-primary', related: 'border border-line text-ink-soft',
}
const REGIONS = [...new Set(notices.flatMap((n) => n.region.split('·')))]

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

function Badge({ notice, now }: { notice: Notice; now: Date }) {
  const s = statusOf(notice, now)
  return (
    <span className={clsx('shrink-0 rounded-full px-3 py-1 text-sm font-bold',
      s === 'open' && 'bg-danger text-white', s === 'upcoming' && 'bg-primary-soft text-primary', s === 'closed' && 'bg-line text-ink-soft')}>
      {badge(notice, now)}
    </span>
  )
}

function CourseItem({ course: c }: { course: Course }) {
  const tags = tagsOf(c)
  return (
    <li className="py-3">
      {(c.fit || tags.length > 0) && (
        <p className="mb-1 flex flex-wrap gap-1 text-xs font-semibold">
          {c.fit && <span className={clsx('rounded-md px-2 py-0.5', TIER_STYLE[c.fit.tier])}>{TIERS[c.fit.tier].label}</span>}
          {tags.map((t) => <span key={t} className="rounded-md bg-canvas px-2 py-0.5 text-ink-soft">{t}</span>)}
        </p>
      )}
      <p className="font-semibold">{c.name}{c.count > 1 && ` (${c.count}명)`}</p>
      {c.fit && <p className="text-sm text-primary">{c.fit.why}</p>}
      <p className="text-sm text-ink-soft">{c.field} · 학위: {c.degree} · {c.when}</p>
      {c.note && <p className="text-sm text-ink-soft">{c.note}</p>}
    </li>
  )
}

function NoticeCard({ notice, now }: { notice: Notice; now: Date }) {
  const { saved, done, toggleSaved, toggleDone } = useStore()
  const isSaved = saved.includes(notice.id)
  const rest = notices.find((n) => n.id === notice.id)!.courses.length - notice.courses.length
  return (
    <article aria-label={`${notice.univ} ${notice.unit}`} className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{notice.univ}</h2>
          <p className="text-ink-soft">{notice.unit} · {notice.region}</p>
        </div>
        <Badge notice={notice} now={now} />
      </div>
      <p className="mt-3 font-semibold">{formatKst(notice.start)} ~ {formatKst(notice.end)}</p>
      <p className="text-sm text-ink-soft">{notice.how}</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {notice.courses.map((c) => <CourseItem key={c.name} course={c} />)}
      </ul>
      {rest > 0 && <p className="mt-2 text-sm text-ink-soft">필터로 가린 과목 {rest}개</p>}
      <details className="mt-3">
        <summary className="cursor-pointer py-2 font-semibold">지원 자격과 준비 서류</summary>
        <ul className="list-disc pl-5 text-ink-soft">{notice.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
        {notice.docs.map((d) => {
          const key = `${notice.id}:${d}`
          return (
            <label key={d} className="flex items-center gap-3 py-2">
              <input type="checkbox" className="size-5 accent-primary" checked={done.includes(key)} onChange={() => toggleDone(key)} />
              {d}
            </label>
          )
        })}
        <p className="text-sm text-ink-soft">전체 제출 서류는 공고 원문에서 확인하세요.</p>
      </details>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={notice.sourceUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white">공고 원문 <ExternalLink size={16} /></a>
        <a href={notice.applyUrl} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 font-semibold">접수 사이트 <ExternalLink size={16} /></a>
        <button type="button" aria-pressed={isSaved} onClick={() => toggleSaved(notice.id)} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 font-semibold">
          <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? '저장됨' : '저장'}
        </button>
      </div>
    </article>
  )
}

function Cards({ list, now, empty }: { list: Notice[]; now: Date; empty: string }) {
  if (list.length === 0) return <p className="rounded-2xl border border-line bg-white p-8 text-center text-ink-soft">{empty}</p>
  return <div className="grid items-start gap-4 md:grid-cols-2">{list.map((n) => <NoticeCard key={n.id} notice={n} now={now} />)}</div>
}

function Schedule({ now }: { now: Date }) {
  const events = notices
    .flatMap((n) => [{ n, at: n.start, label: '접수 시작' }, { n, at: n.end, label: '접수 마감' }])
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  return (
    <ol className="divide-y divide-line rounded-2xl border border-line bg-white px-5">
      {events.map(({ n, at, label }) => (
        <li key={n.id + label} className={clsx('flex flex-wrap gap-x-4 py-4', new Date(at) < now && 'text-ink-soft line-through')}>
          <time dateTime={at} className="w-44 font-semibold">{formatKst(at)}</time>
          <span>{n.univ} {n.unit} {label}</span>
        </li>
      ))}
    </ol>
  )
}

export default function App() {
  const now = useNow()
  const [tab, setTab] = useState<Tab>('list')
  const [query, setQuery] = useState('')
  const [field, setField] = useState('')
  const [region, setRegion] = useState('')
  const { saved, view, hidden, setView, toggleHidden } = useStore()
  const list = search(notices, { query, field, region, view, hidden }, now)
  const changeView = (v: View) => { setView(v); setField('') }
  const chip = (on: boolean) => clsx('min-h-11 rounded-full border px-4 font-semibold', on ? 'border-primary bg-primary text-white' : 'border-line bg-white')
  const select = 'min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3'

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 md:pb-12">
      <header className="flex flex-wrap items-end justify-between gap-4 py-6">
        <div>
          <h1 className="text-2xl font-extrabold text-primary">강사 노트</h1>
          <p className="text-ink-soft">교육학 박사를 위한 {semester} 대학 강사 공고</p>
        </div>
        <nav aria-label="메뉴" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:static md:gap-2 md:border-0 md:bg-transparent">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}
              className={clsx('flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm md:min-h-11 md:flex-row md:rounded-xl md:px-4',
                tab === id ? 'font-bold text-primary md:bg-primary-soft' : 'text-ink-soft')}>
              <Icon size={20} />{label}{id === 'saved' && saved.length > 0 && ` ${saved.length}`}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'list' && (
          <>
            <label className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-4">
              <Search size={18} /><span className="sr-only">검색</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="과목, 대학 검색" className="min-w-0 flex-1 outline-none" />
            </label>
            <div role="group" aria-label="보기" className="mt-3 flex flex-wrap gap-2">
              {VIEWS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={view === id} onClick={() => changeView(id)} className={chip(view === id)}>
                  {label} {coursesIn(id).length}
                </button>
              ))}
            </div>
            {view === 'all' && !field && (
              <div role="group" aria-label="분야 가리기" className="mt-2 flex flex-wrap gap-2">
                {HIDEABLE.map((f) => (
                  <button key={f} type="button" aria-pressed={hidden.includes(f)} onClick={() => toggleHidden(f)} className={chip(hidden.includes(f))}>
                    {f} 가리기
                  </button>
                ))}
              </div>
            )}
            <div className="my-3 flex gap-2">
              <select aria-label="분야" value={field} onChange={(e) => setField(e.target.value)} className={select}>
                <option value="">전체 분야</option>{fieldsIn(view).map((f) => <option key={f}>{f}</option>)}
              </select>
              <select aria-label="지역" value={region} onChange={(e) => setRegion(e.target.value)} className={select}>
                <option value="">전체 지역</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <Cards list={list} now={now} empty={view === 'fit' ? '추천 과목 중에는 없습니다. 전체 보기에서 찾아보세요.' : '조건에 맞는 공고가 없습니다.'} />
            <section className="mt-8">
              <h2 className="font-bold">확인했지만 제외한 대학</h2>
              <ul className="mt-2 text-sm text-ink-soft">{excluded.map((x) => <li key={x.univ} className="py-1">{x.univ}: {x.reason}</li>)}</ul>
            </section>
          </>
        )}
        {tab === 'schedule' && <Schedule now={now} />}
        {tab === 'saved' && <Cards list={notices.filter((n) => saved.includes(n.id))} now={now} empty="저장한 공고가 없습니다." />}
      </main>
      <footer className="mt-8 text-sm text-ink-soft">{checkedAt} 확인 기준. 접수 일정과 과목은 바뀔 수 있으니 지원 전 공고 원문을 확인하세요.</footer>
    </div>
  )
}
