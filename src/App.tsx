import { useEffect, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { Bookmark, CalendarDays, ChevronDown, List } from 'lucide-react'
import { Filters, HideToggles, SortSelect, StatusChips, type FilterState } from './components/Filters'
import { NoResult } from './components/NoResult'
import { NoticeCard } from './components/NoticeCard'
import { Overview } from './components/Overview'
import { PrepBoard } from './components/PrepBoard'
import { Schedule } from './components/Schedule'
import { SharedDocs } from './components/SharedDocs'
import hero from './assets/hero.webp'
import { byDeadline, checkedAt, excluded, notices, search, semester, SOON, statusOf, type Filter, type Sort } from './notices'
import { submittedIds } from './progress'
import { useStore } from './store'
import type { Notice, View } from './types'

const TABS = [
  { id: 'list', label: '공고', Icon: List },
  { id: 'schedule', label: '일정', Icon: CalendarDays },
  { id: 'saved', label: '저장', Icon: Bookmark },
] as const
type Tab = (typeof TABS)[number]['id']
const NO_FILTER: FilterState = { query: '', field: '', region: '', status: '' }

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    // 접수 시작과 마감이 제때 반영되도록 페이지를 연 시각이 아니라 매 분 0초에 맞춘다
    let t: ReturnType<typeof setTimeout>
    const schedule = () => { t = setTimeout(() => { setNow(new Date()); schedule() }, 60_000 - (Date.now() % 60_000)) }
    schedule()
    return () => clearTimeout(t)
  }, [])
  return now
}

function Cards({ list, now, empty, openChecklist = false }: { list: Notice[]; now: Date; empty?: string; openChecklist?: boolean }) {
  if (list.length === 0) return <p className="surface p-10 text-center text-ink-soft">{empty}</p>
  return <div className="space-y-3">{list.map((n) => <NoticeCard key={n.id} notice={n} now={now} openChecklist={openChecklist} />)}</div>
}

/** 목록 아래에 접어 두는 묶음 */
function Fold({ title, className, children }: { title: string; className: string; children: ReactNode }) {
  return (
    <details className={clsx('group/fold', className)}>
      <summary className="flex min-h-12 items-center gap-2 font-semibold text-ink-soft">
        {title}
        <ChevronDown size={18} aria-hidden className="transition-transform group-open/fold:rotate-180" />
      </summary>
      {children}
    </details>
  )
}

export default function App() {
  const now = useNow()
  const [tab, setTab] = useState<Tab>('list')
  const [filter, setFilter] = useState(NO_FILTER)
  const [sort, setSort] = useState<Sort>('fit')
  const store = useStore()
  const { saved, view, hidden, setView, setHidden } = store
  const conditions = { ...filter, view, hidden, sort, submitted: submittedIds(store) }
  const list = search(notices, conditions, now)
  const active = list.filter((n) => statusOf(n, now) !== 'closed')
  const closed = list.filter((n) => statusOf(n, now) === 'closed')
  const savedList = byDeadline(notices.filter((n) => saved.includes(n.id)), now)
  const changeView = (v: View) => { setView(v); setFilter((f) => ({ ...f, field: '' })) }
  const showWide = ({ query, field, region, status, view, hidden }: Filter) => { setView(view); setHidden(hidden); setFilter({ query, field, region, status }) }
  const go = (t: Tab) => { setTab(t); window.scrollTo(0, 0) }
  const pick = (n: Notice) => {
    setFilter(NO_FILTER)
    requestAnimationFrame(() => document.getElementById(`notice-${n.id}`)?.scrollIntoView({ block: 'start' }))
  }
  const focusCard = (n: Notice) => {
    const card = document.getElementById(`notice-${n.id}`)
    card?.scrollIntoView({ block: 'start' })
    card?.focus({ preventScroll: true })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 md:px-6 md:pb-16">
      <header className="surface relative my-3 flex min-h-24 items-center justify-between gap-4 overflow-hidden px-4 md:my-4 md:min-h-36 md:px-6">
        <img src={hero} alt="" className="absolute inset-y-0 right-0 h-full w-1/2 object-cover object-[50%_60%] mask-l-from-40% lg:w-3/5" />
        <div className="relative max-w-52 md:max-w-none">
          <h1 className="text-xl font-extrabold md:text-3xl">강사 노트</h1>
          <p className="text-sm text-ink-soft md:mt-1 md:text-base">교육학 박사를 위한 {semester} 대학 강사 공고</p>
        </div>
        <nav aria-label="메뉴" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:relative md:gap-1 md:self-start md:rounded-xl md:border md:p-1 md:mt-4">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}
              className={clsx('flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm whitespace-nowrap md:min-h-11 md:flex-row md:gap-2 md:rounded-lg md:px-4 md:text-base',
                tab === id ? 'font-bold text-primary md:bg-primary-soft' : 'text-ink-soft hover:text-ink')}>
              <Icon size={20} aria-hidden />{label}{id === 'saved' && saved.length > 0 && ` ${saved.length}`}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'list' && (
          <>
            <Overview now={now} onView={changeView} onSoon={() => setFilter({ ...NO_FILTER, status: SOON })} onPick={pick} />
            <Filters value={filter} onChange={(v) => setFilter((f) => ({ ...f, ...v }))} onView={changeView} />
            <div className="my-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
              <StatusChips value={filter.status} onChange={(status) => setFilter((f) => ({ ...f, status }))} />
              <p role="status">공고 {active.length}건, 과목 {active.flatMap((n) => n.courses).length}개</p>
              {view === 'all' && !filter.field && <HideToggles />}
              <div className="ml-auto flex items-center gap-1">
                {Object.values(filter).some(Boolean) && (
                  <button type="button" onClick={() => setFilter(NO_FILTER)} className="min-h-11 rounded-lg px-2 font-semibold whitespace-nowrap text-ink hover:bg-primary-soft lg:min-h-9">필터 초기화</button>
                )}
                <SortSelect value={sort} onChange={setSort} />
              </div>
            </div>
            <div>
              {list.length > 0 ? <Cards list={active} now={now} empty="조건에 맞는 공고가 모두 마감되었습니다." /> : <NoResult filter={conditions} now={now} onWiden={showWide} />}
            </div>
            {closed.length > 0 && <Fold title={`마감된 공고 ${closed.length}건`} className="mt-6"><Cards list={closed} now={now} /></Fold>}
            <Fold title={`확인했지만 제외한 대학 ${excluded.length}곳`} className={closed.length > 0 ? 'mt-1' : 'mt-6'}>
              <ul className="space-y-2 text-sm text-ink-soft">{excluded.map((x) => <li key={x.univ}><b className="font-semibold text-ink">{x.univ}</b> {x.reason}</li>)}</ul>
            </Fold>
          </>
        )}
        {tab === 'schedule' && <Schedule now={now} />}
        {tab === 'saved' && (
          <>
            {savedList.length > 0 && <PrepBoard list={savedList} now={now} onPick={focusCard} />}
            <SharedDocs list={savedList} now={now} />
            <Cards openChecklist list={savedList} now={now} empty="저장한 공고가 없습니다." />
          </>
        )}
      </main>
      <footer className="mt-8 text-sm text-ink-soft">공고 목록은 {checkedAt} 확인 기준. 접수 일정과 과목은 바뀔 수 있으니 지원 전 공고 원문을 확인하세요.</footer>
    </div>
  )
}
