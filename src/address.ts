import { useEffect, useMemo, useRef, useState } from 'react'
import { showsFit } from './fit'
import { FACET_KEYS, HIDEABLE, NO_FILTER, notices, optionsOf, SORTS, type Facets, type FilterState, type Sort } from './notices'
import { useStore } from './store'
import type { Interest, View } from './types'

export type Tab = 'list' | 'schedule' | 'saved'
/** 나란히 비교할 수 있는 공고 수 */
export const MIN_COMPARE = 2
export const MAX_COMPARE = 4
/** 주소 쿼리에 담는 화면 상태. notice 는 링크로 바로 연 공고의 id, compare 는 비교하려고 고른 순서대로의 공고 id, board 는 비교 창이 열려 있는지, shared 는 링크로 받은 저장 목록의 공고 id */
export interface Address extends FilterState { tab: Tab; sort: Sort; view: View; hidden: string[]; notice: string; compare: string[]; board: boolean; shared: string[] }
type Prefs = Pick<Address, 'view' | 'hidden'>

const known = <T extends string>(value: string | null, options: readonly T[]) => options.find((o) => o === value)

/** 정렬을 고르지 않았을 때의 순서. 주소에는 이와 다를 때만 적는다 */
export const defaultSort = (view: View): Sort => (view === 'fit' ? 'fit' : 'deadline')
/** 보기를 바꿀 때의 순서. 최근 확인순과 모집 과목 많은순은 어느 보기에나 있으므로 고른 대로 둔다 */
export const sortFor = (view: View, sort: Sort): Sort => (sort === 'fit' || sort === 'deadline' ? defaultSort(view) : sort)

/** 추천 보기, 추천순, 분야 가리기는 관심 계열이 교육인 사람에게만 적용한다. 예전 저장 값이나 링크에 남아 있어도 다른 사람에게는 전체 공고를 연다 */
const forInterest = (a: Address, interest: Interest): Address =>
  showsFit(interest) ? a : { ...a, view: 'all', hidden: [], sort: sortFor('all', a.sort) }

/**
 * 주소 쿼리를 화면 상태로 읽는다. 모르는 값은 없는 것으로 본다.
 * 보기 방식이 주소에 없을 때만 브라우저에 저장된 보기와 분야 가리기(prefs)를 쓴다.
 * 공고 링크와 저장 목록 링크는 받는 사람의 설정에 가려지지 않게 전체 보기로 연다.
 * 저장 목록 링크는 빠진 공고가 있음을 알릴 수 있게 지금 목록에 없는 id 도 그대로 둔다
 */
function readAddress(search: string, prefs: Prefs): Address {
  const q = new URLSearchParams(search)
  const base: Address = { ...NO_FILTER, tab: 'list', sort: 'deadline', view: 'all', hidden: [], notice: '', compare: [], board: false, shared: [] }
  const notice = known(q.get('notice'), notices.map((n) => n.id))
  if (notice) return { ...base, notice }
  const compare = [...new Set(q.getAll('compare'))].filter((id) => notices.some((n) => n.id === id)).slice(0, MAX_COMPARE)
  const board = compare.length > 0 && q.get('board') === 'open'
  const shared = [...new Set(q.getAll('share'))].filter(Boolean)
  if (shared.length > 0) return { ...base, shared, compare, board }
  const linkedView = known(q.get('view'), ['fit', 'all'] as const)
  const linkedHidden = HIDEABLE.filter((h) => q.getAll('hide').includes(h))
  const view = linkedView ?? prefs.view
  return {
    ...base,
    view,
    hidden: linkedView || linkedHidden.length > 0 ? linkedHidden : prefs.hidden,
    tab: known(q.get('tab'), ['list', 'schedule', 'saved'] as const) ?? base.tab,
    query: q.get('q') ?? '',
    // 하나만 고르던 때의 링크는 같은 이름의 값이 하나인 것으로 읽힌다
    ...(Object.fromEntries(FACET_KEYS.map((k) => [k, optionsOf(k, view).filter((o) => q.getAll(k).includes(o))])) as Facets),
    sort: known(q.get('sort'), Object.keys(SORTS) as Sort[]) ?? defaultSort(view),
    compare,
    board,
  }
}

/** 화면 상태를 주소 쿼리로 적는다. 받은 저장 목록을 보는 동안에는 탭과 조건이 쓰이지 않아 적지 않는다 */
function writeAddress(a: Address): string {
  if (a.notice) return `?${new URLSearchParams({ notice: a.notice })}`
  const q = new URLSearchParams(a.shared.map((id) => ['share', id]))
  if (a.shared.length === 0) writeConditions(q, a)
  for (const id of a.compare) q.append('compare', id)
  if (a.board) q.set('board', 'open')
  return `?${q}`
}

/** 탭, 보기, 조건을 적는다. 보기 방식은 받는 사람의 저장 값과 섞이지 않게 기본값이어도 적는다 */
function writeConditions(q: URLSearchParams, a: Address) {
  if (a.tab !== 'list') q.set('tab', a.tab)
  q.set('view', a.view)
  for (const h of a.hidden) q.append('hide', h)
  if (a.query) q.set('q', a.query)
  for (const k of FACET_KEYS) for (const v of a[k]) q.append(k, v)
  if (a.sort !== defaultSort(a.view)) q.set('sort', a.sort)
}

/** 공고 하나로 바로 가는 전체 주소 */
export const noticeUrl = (id: string) => `${location.origin}${location.pathname}?${new URLSearchParams({ notice: id })}`

/** 고른 공고의 비교 창을 바로 여는 전체 주소. 보던 조건은 담지 않는다 */
export const compareUrl = (ids: string[]) =>
  `${location.origin}${location.pathname}?${new URLSearchParams([...ids.map((id) => ['compare', id]), ['board', 'open']])}`

/** 저장한 공고 목록을 미리 보는 전체 주소. 공고 id 만 담고 메모, 지원 상태, 서류 체크는 담지 않는다 */
export const sharedUrl = (ids: string[]) => `${location.origin}${location.pathname}?${new URLSearchParams(ids.map((id) => ['share', id]))}`

const readCurrent = () => {
  const { view, hidden, interest } = useStore.getState()
  // 분야 조건은 보기에 있는 것만 읽으므로, 추천을 보지 않는 사람은 예전에 저장된 추천 보기가 아니라 전체 보기로 읽는다
  return forInterest(readAddress(location.search, { view: showsFit(interest) ? view : 'all', hidden }), interest)
}

/** 주소와 맞물린 화면 상태. 링크로 받은 보기 방식은 저장하지 않고, 화면에서 직접 바꾼 것만 저장한다 */
export function useAddress() {
  const [current, setAddress] = useState(readCurrent)
  // 다른 탭에서 관심 계열을 바꿔도 이 탭에 추천 보기가 남지 않게 한다
  const interest = useStore((s) => s.interest)
  const address = useMemo(() => forInterest(current, interest), [current, interest])
  const typing = useRef(false)
  // 기록에는 그때 고른 공고가 적혀 있으므로, 뒤로 가거나 앞으로 가도 지금 고른 공고를 잇는다
  const picked = useRef(current.compare)
  useEffect(() => {
    history.replaceState(history.state, '', writeAddress(readCurrent()))
    const onPop = () => {
      typing.current = false
      const popped = readCurrent()
      const next = { ...popped, compare: picked.current, board: popped.board && picked.current.length > 0 }
      history.replaceState(history.state, '', writeAddress(next))
      setAddress(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const change = (patch: Partial<Address>) => {
    const { interest, setView, setHidden } = useStore.getState()
    const next = forInterest({ ...address, notice: '', ...patch }, interest)
    setAddress(next)
    picked.current = next.compare
    if (patch.view) setView(patch.view)
    if (showsFit(interest) && next.hidden.join() !== address.hidden.join()) setHidden(next.hidden)
    // 이어서 입력하는 검색어는 한 기록으로 묶어, 뒤로 가기가 글자마다 멈추지 않게 한다
    const isTyping = Object.keys(patch).join() === 'query'
    // 비교할 공고를 담고 빼거나 비교 창을 닫는 것은 기록을 늘리지 않는다. 여는 것만 남겨 뒤로 가기로 닫을 수 있다
    const isPicking = Object.keys(patch).join() === 'compare' || patch.board === false
    const search = writeAddress(next)
    if (search !== location.search) {
      if (isPicking || (isTyping && typing.current)) history.replaceState(null, '', search)
      else history.pushState(null, '', search)
    }
    typing.current = isTyping
  }
  /** 관심 계열을 저장하고 전체 보기로 연다. 교육을 고르면 전에 가려 둔 분야를 다시 적용하고, 다른 계열로 바꿔도 가린 설정은 지우지 않는다 */
  const changeInterest = (next: Interest) => {
    const { hidden, setInterest } = useStore.getState()
    setInterest(next)
    change({ view: 'all', sort: sortFor('all', address.sort), ...(showsFit(next) && { hidden }) })
  }
  return { address, change, changeInterest }
}
