import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import clsx from 'clsx'
import { Bookmark, CalendarDays, ChevronDown, List } from 'lucide-react'
import { MAX_COMPARE, sortFor, useAddress, type Address, type Tab } from './address'
import { CompareBoard } from './components/CompareBoard'
import { CompareTray, type Refused } from './components/CompareTray'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Filters, HideToggles, PickedChips, SortSelect, StatusChips } from './components/Filters'
import { InterestPrompt, InterestSelect } from './components/InterestPicker'
import { NoResult } from './components/NoResult'
import { NoticeCard } from './components/NoticeCard'
import { Overview } from './components/Overview'
import { PrepBoard } from './components/PrepBoard'
import { Schedule } from './components/Schedule'
import { SharedDocs } from './components/SharedDocs'
import { SharedPreview } from './components/SharedPreview'
import { StorageNotice } from './components/StorageNotice'
import { TransferPanel } from './components/TransferPanel'
import hero from './assets/hero.webp'
import { showsFit } from './fit'
import { byDeadline, checkedAt, excluded, facetCounts, interestCourses, NO_FILTER, notices, search, semester, SOON, statusOf, type FilterState } from './notices'
import { submittedIds } from './progress'
import { useStore } from './store'
import type { Interest, Notice, View } from './types'

const TABS = [
  { id: 'list', label: '공고', Icon: List },
  { id: 'schedule', label: '일정', Icon: CalendarDays },
  { id: 'saved', label: '저장', Icon: Bookmark },
] as const

/** 공고 탭의 제목. index.html 의 title 과 같다 */
const TITLE = '강사 노트 | 모든 전공의 대학 강사 공고'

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

/** 공고 카드로 화면과 초점을 옮긴다. 마감된 공고처럼 접힌 묶음 안에 있으면 먼저 편다 */
function focusCard(id: string) {
  const card = document.getElementById(`notice-${id}`)
  const fold = card?.closest('details')
  if (fold) fold.open = true
  card?.scrollIntoView({ block: 'start' })
  card?.focus({ preventScroll: true })
}

interface CardsProps { list: Notice[]; now: Date; compare: string[]; onCompare: (n: Notice) => void; openChecklist?: boolean; onToggleSaved?: (id: string) => void }

function Cards({ list, now, compare, onCompare, openChecklist = false, onToggleSaved }: CardsProps) {
  return <div className="space-y-3">{list.map((n) => <NoticeCard key={n.id} notice={n} now={now} compared={compare.includes(n.id)} onCompare={onCompare} openChecklist={openChecklist} onToggleSaved={onToggleSaved} />)}</div>
}

const conditionsOf = (a: Address) => JSON.stringify({ ...a, notice: '', compare: [], board: false })
/** 비교할 공고나 비교 창만 바뀐 것인지. 탭이나 조건이 함께 바뀌었으면 아니다 */
const isCompareChange = (a: Address, b: Address) =>
  (a.board !== b.board || a.compare.join() !== b.compare.join()) && conditionsOf(a) === conditionsOf(b)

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
  const { address, change, changeInterest } = useAddress()
  const { tab, query, area, region, jobType, degree, field, status, sort, view, hidden, notice, compare, board, shared } = address
  const filter: FilterState = { query, area, region, jobType, degree, field, status }
  const store = useStore()
  const { saved, interest } = store
  const fit = showsFit(interest)
  // 보는 동안 마감되거나 제출 완료로 바꾼 공고는 그 자리에 두고, 탭이나 조건을 바꿀 때 옮기거나 뺀다
  const [listed, setListed] = useState(() => ({ address, since: now, submitted: submittedIds(store) }))
  if (listed.address !== address) setListed(isCompareChange(listed.address, address) ? { ...listed, address } : { address, since: now, submitted: submittedIds(store) })
  const { since, submitted } = listed
  const conditions = { ...filter, view, hidden, sort, interest, submitted }
  const list = search(notices, conditions, now, since)
  const counts = facetCounts(notices, conditions, now, since)
  const shown = list.filter((n) => statusOf(n, since) !== 'closed')
  const closed = list.filter((n) => statusOf(n, since) === 'closed')
  const active = shown.filter((n) => statusOf(n, now) !== 'closed')
  const cardsOf = (ids: string[]) => byDeadline(notices.filter((n) => ids.includes(n.id)).map((n) => interestCourses(n, interest)), now, since)
  const savedList = cardsOf(saved)
  useEffect(() => { if (notice) focusCard(notice) }, [notice])
  const noInterest = interest && !notices.some((n) => statusOf(n, now) !== 'closed' && n.courses.some((c) => c.area === interest))
  const changeView = (v: View) => change({ view: v, area: [], field: [], sort: sortFor(v, sort) })
  // 저장 목록 링크로 열면 탭 대신 받은 목록을 보인다. 탭을 누르면 받은 목록을 떠난다
  const previewing = shared.length > 0
  const sharedList = cardsOf(shared)
  const sharedTitle = useRef<HTMLHeadingElement>(null)
  const go = (t: Tab) => { change({ tab: t, shared: [] }); window.scrollTo(0, 0) }
  // 화면 낭독기와 방문 기록에서 어느 화면인지 알 수 있게 제목에 탭 이름을 붙인다
  const place = previewing ? '공유받은 공고 목록' : tab === 'list' ? '' : TABS.find((t) => t.id === tab)!.label
  useEffect(() => { document.title = place ? `${place} | 강사 노트` : TITLE }, [place])
  const main = useRef<HTMLElement>(null)
  // 받은 목록이나 안내의 버튼은 떠나면 사라지므로 초점을 옮겨 간 탭 버튼으로 옮긴다
  const tabs = useRef<HTMLElement>(null)
  const leave = (t: Tab) => {
    flushSync(() => go(t))
    tabs.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true })
  }
  const pick = (n: Notice) => {
    change(NO_FILTER)
    requestAnimationFrame(() => focusCard(n.id))
  }
  // 누르면 사라지는 버튼은 초점을 결과 건수로 옮겨 목록으로 이어지게 한다
  const count = useRef<HTMLParagraphElement>(null)
  const relax = (patch: Partial<Address>) => { change(patch); count.current?.focus() }
  const answer = (i: Interest) => { changeInterest(i); count.current?.focus({ preventScroll: true }) }
  // 저장 탭에서 저장을 풀면 카드가 사라지므로 초점을 이웃한 카드로, 남은 카드가 없으면 빈 목록 안내로 옮긴다
  const savedCards = useRef<HTMLDivElement>(null)
  const unsave = (id: string) => {
    const i = savedList.findIndex((n) => n.id === id)
    const next = savedList[i + 1] ?? savedList[i - 1]
    flushSync(() => store.toggleSaved(id))
    const target = next ? document.getElementById(`notice-${next.id}`) : savedCards.current
    target?.focus({ preventScroll: true })
  }
  const compared = compare.flatMap((id) => notices.find((n) => n.id === id) ?? [])
  const [refused, setRefused] = useState<Refused>()
  const setCompare = (ids: string[]) => { setRefused(undefined); change({ compare: ids }) }
  const toggleCompare = (n: Notice) => {
    if (compare.includes(n.id)) setCompare(compare.filter((id) => id !== n.id))
    else if (compare.length < MAX_COMPARE) setCompare([...compare, n.id])
    else setRefused((r) => ({ univ: n.univ, times: (r?.times ?? 0) + 1 }))
  }
  const focusList = () => {
    const tabList = tab === 'saved' ? savedCards : count
    const target = previewing ? sharedTitle : tabList
    target.current?.focus({ preventScroll: true })
  }
  const clearCompare = () => { flushSync(() => setCompare([])); focusList() }
  const openBoard = () => { setRefused(undefined); change({ board: true }) }
  // 창을 닫으면 비교하기 버튼으로, 남은 공고가 적어 버튼이 없으면 목록으로 초점을 돌려준다
  const closeBoard = (patch: Partial<Address> = {}) => {
    flushSync(() => change({ ...patch, board: false }))
    const opener = document.getElementById('open-compare')
    if (opener) opener.focus()
    else focusList()
  }
  const removeCompared = (id: string) => {
    const rest = compare.filter((x) => x !== id)
    if (rest.length > 0) setCompare(rest)
    else closeBoard({ compare: [] })
  }
  const cards = { now, compare, onCompare: toggleCompare }
  const tray = tab !== 'schedule' && compared.length > 0

  return (
    <div className={clsx('mx-auto max-w-6xl px-4 md:px-6', tray ? 'pb-56 md:pb-40' : 'pb-28 md:pb-16')}>
      <header className="surface relative my-3 flex min-h-24 items-center justify-between gap-4 overflow-hidden px-4 md:my-4 md:min-h-36 md:px-6">
        <img src={hero} alt="" className="absolute inset-y-0 right-0 h-full w-1/2 object-cover object-[50%_60%] mask-l-from-40% lg:w-3/5" />
        <div className="relative max-w-44 md:max-w-none">
          <h1 className="text-xl font-extrabold md:text-3xl">강사 노트</h1>
          <p className="text-sm text-ink-soft md:mt-1 md:text-base">모든 전공을 위한 {semester} 대학 강사 공고</p>
        </div>
        <nav ref={tabs} aria-label="메뉴" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:relative md:gap-1 md:self-start md:rounded-xl md:border md:p-1 md:mt-4">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-current={!previewing && tab === id ? 'page' : undefined} onClick={() => go(id)}
              className={clsx('flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-sm whitespace-nowrap md:min-h-11 md:flex-row md:gap-2 md:rounded-lg md:px-4 md:text-base',
                !previewing && tab === id ? 'font-bold text-primary md:bg-primary-soft' : 'text-ink-soft hover:text-ink')}>
              <Icon size={20} aria-hidden />{label}{id === 'saved' && saved.length > 0 && ` ${saved.length}`}
            </button>
          ))}
        </nav>
      </header>
      <main ref={main} tabIndex={-1} className="outline-none">
        <StorageNotice onDone={() => main.current?.focus({ preventScroll: true })} onOpenSaved={() => leave('saved')} />
        <p role="status" className="sr-only">{compared.length > 0 && `비교 목록에 공고 ${compared.length}건`}</p>
        {/* 한 탭에서 오류가 나도 다른 탭은 이어서 쓴다 */}
        <ErrorBoundary key={previewing ? 'shared' : tab}>
        {previewing && (
          <SharedPreview list={sharedList} missing={shared.length - sharedList.length} titleRef={sharedTitle} onLeave={leave}>
            {sharedList.length > 0 && <Cards {...cards} list={sharedList} />}
          </SharedPreview>
        )}
        {!previewing && tab === 'list' && (
          <>
            {interest === null && <InterestPrompt onChange={answer} />}
            <Overview now={now} view={view} hidden={hidden} onView={changeView} onSoon={() => change({ ...NO_FILTER, status: [SOON] })} onPick={pick} />
            <Filters value={filter} view={view} counts={counts} found={active.length} onChange={change} onView={changeView} onDone={() => count.current?.focus()} />
            <div className="my-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
              <StatusChips value={status} counts={counts.status} onChange={(v) => change({ status: v })} />
              <p ref={count} tabIndex={-1} role="status">공고 {active.length}건, 과목 {active.flatMap((n) => n.courses).length}개</p>
              {interest !== null && <InterestSelect value={interest} onChange={changeInterest} />}
              {fit && view === 'all' && field.length === 0 && <HideToggles hidden={hidden} onChange={(v) => change({ hidden: v })} />}
              <div className="ml-auto flex items-center gap-1">
                {Object.values(filter).some((v) => v.length > 0) && (
                  <button type="button" onClick={() => relax(NO_FILTER)} className="min-h-11 rounded-lg px-2 font-semibold whitespace-nowrap text-ink hover:bg-primary-soft lg:min-h-9">필터 초기화</button>
                )}
                <SortSelect value={sort} onChange={(v) => change({ sort: v })} />
              </div>
            </div>
            <PickedChips value={filter} onRemove={relax} />
            {noInterest && active.length > 0 && <p className="mb-2 text-sm text-ink-soft">지금은 {interest} 계열 공고가 없어 다른 계열 공고를 보여 드립니다.</p>}
            <div>
              {shown.length > 0 ? <Cards {...cards} list={shown} /> : (
                <NoResult filter={conditions} now={now} allClosed={list.length > 0} onDrop={relax} onWiden={({ area, region, jobType, degree, field, status, view, hidden }) => relax({ area, region, jobType, degree, field, status, view, hidden })} />
              )}
            </div>
            {closed.length > 0 && <Fold title={`마감된 공고 ${closed.length}건`} className="mt-6"><Cards {...cards} list={closed} /></Fold>}
            <Fold title={`확인했지만 제외한 대학 ${excluded.length}곳`} className={closed.length > 0 ? 'mt-1' : 'mt-6'}>
              <ul className="space-y-2 text-sm text-ink-soft">{excluded.map((x) => <li key={x.univ}><b className="font-semibold text-ink">{x.univ}</b> {x.reason}</li>)}</ul>
            </Fold>
          </>
        )}
        {!previewing && tab === 'schedule' && <Schedule now={now} />}
        {!previewing && tab === 'saved' && (
          <>
            <TransferPanel list={savedList} />
            {savedList.length > 0 && <PrepBoard list={savedList} now={now} onPick={(n) => focusCard(n.id)} />}
            <SharedDocs list={savedList} now={now} />
            <div ref={savedCards} tabIndex={-1} className={clsx(savedList.length === 0 && 'surface px-4 py-8 text-center')}>
              {savedList.length > 0 ? <Cards {...cards} openChecklist list={savedList} onToggleSaved={unsave} /> : (
                <>
                  <p className="font-semibold">저장한 공고가 없습니다.</p>
                  <p className="mt-1 text-sm text-ink-soft">공고에서 저장을 누르면 마감과 준비 서류를 여기에서 이어서 볼 수 있습니다.</p>
                  <button type="button" onClick={() => leave('list')} className="mt-3 min-h-11 rounded-lg bg-primary px-5 font-semibold text-white">공고 보러 가기</button>
                </>
              )}
            </div>
          </>
        )}
        </ErrorBoundary>
      </main>
      {tray && <CompareTray list={compared} refused={refused} onOpen={openBoard} onClear={clearCompare} />}
      {board && <CompareBoard list={compared} now={now} onRemove={removeCompared} onClose={() => closeBoard()} />}
      <footer className="mt-8 text-sm text-ink-soft">공고 목록은 {checkedAt} 확인 기준. 접수 일정과 과목은 바뀔 수 있으니 지원 전 공고 원문을 확인하세요.</footer>
    </div>
  )
}
