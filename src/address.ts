import { useEffect, useRef, useState } from 'react'
import { fieldsIn, HIDEABLE, notices, REGIONS, STATUSES, type Sort } from './notices'
import { useStore } from './store'
import type { View } from './types'

export type Tab = 'list' | 'schedule' | 'saved'
/** 주소 쿼리에 담는 화면 상태. notice 는 링크로 바로 연 공고의 id */
export interface Address {
  tab: Tab; query: string; field: string; region: string; status: string; sort: Sort; view: View; hidden: string[]; notice: string
}
type Prefs = Pick<Address, 'view' | 'hidden'>

const known = <T extends string>(value: string | null, options: readonly T[]) => options.find((o) => o === value)

/**
 * 주소 쿼리를 화면 상태로 읽는다. 모르는 값은 없는 것으로 본다.
 * 보기 방식이 주소에 없을 때만 브라우저에 저장된 보기와 분야 가리기(prefs)를 쓴다.
 * 공고 링크는 받는 사람의 설정에 가려지지 않게 전체 보기로 연다
 */
function readAddress(search: string, prefs: Prefs): Address {
  const q = new URLSearchParams(search)
  const base: Address = { tab: 'list', query: '', field: '', region: '', status: '', sort: 'fit', view: 'all', hidden: [], notice: '' }
  const notice = known(q.get('notice'), notices.map((n) => n.id))
  if (notice) return { ...base, notice }
  const linkedView = known(q.get('view'), ['fit', 'all'] as const)
  const linkedHidden = HIDEABLE.filter((h) => q.getAll('hide').includes(h))
  const view = linkedView ?? prefs.view
  return {
    ...base,
    view,
    hidden: linkedView || linkedHidden.length > 0 ? linkedHidden : prefs.hidden,
    tab: known(q.get('tab'), ['list', 'schedule', 'saved'] as const) ?? base.tab,
    query: q.get('q') ?? '',
    field: known(q.get('field'), fieldsIn(view)) ?? '',
    region: known(q.get('region'), REGIONS) ?? '',
    status: known(q.get('status'), Object.keys(STATUSES)) ?? '',
    sort: known(q.get('sort'), ['fit', 'deadline'] as const) ?? base.sort,
  }
}

/** 화면 상태를 주소 쿼리로 적는다. 보기 방식은 받는 사람의 저장 값과 섞이지 않게 기본값이어도 적는다 */
function writeAddress(a: Address): string {
  if (a.notice) return `?${new URLSearchParams({ notice: a.notice })}`
  const q = new URLSearchParams()
  if (a.tab !== 'list') q.set('tab', a.tab)
  q.set('view', a.view)
  for (const h of a.hidden) q.append('hide', h)
  if (a.query) q.set('q', a.query)
  if (a.field) q.set('field', a.field)
  if (a.region) q.set('region', a.region)
  if (a.status) q.set('status', a.status)
  if (a.sort !== 'fit') q.set('sort', a.sort)
  return `?${q}`
}

/** 공고 하나로 바로 가는 전체 주소 */
export const noticeUrl = (id: string) => `${location.origin}${location.pathname}?${new URLSearchParams({ notice: id })}`

const readCurrent = () => readAddress(location.search, useStore.getState())

/** 주소와 맞물린 화면 상태. 링크로 받은 보기 방식은 저장하지 않고, 화면에서 직접 바꾼 것만 저장한다 */
export function useAddress() {
  const [address, setAddress] = useState(readCurrent)
  const typing = useRef(false)
  useEffect(() => {
    history.replaceState(history.state, '', writeAddress(readCurrent()))
    const onPop = () => { typing.current = false; setAddress(readCurrent()) }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const change = (patch: Partial<Address>) => {
    const next = { ...address, notice: '', ...patch }
    setAddress(next)
    const { setView, setHidden } = useStore.getState()
    if (patch.view) setView(patch.view)
    if (next.hidden.join() !== address.hidden.join()) setHidden(next.hidden)
    // 이어서 입력하는 검색어는 한 기록으로 묶어, 뒤로 가기가 글자마다 멈추지 않게 한다
    const isTyping = Object.keys(patch).join() === 'query'
    const search = writeAddress(next)
    if (search !== location.search) {
      if (isTyping && typing.current) history.replaceState(null, '', search)
      else history.pushState(null, '', search)
    }
    typing.current = isTyping
  }
  return { address, change }
}
