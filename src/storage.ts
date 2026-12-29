import { create } from 'zustand'
import type { PersistStorage } from 'zustand/middleware'
import { isObject, isProgress, isString } from './transfer'
import { AREAS, type IcsOptions, type Interest, type Progress, type View } from './types'

/** 브라우저에 저장하는 값 */
export interface Stored {
  saved: string[]; done: string[]; view: View; hidden: string[]; interest: Interest
  progress: Partial<Record<string, Progress>>; steps: string[]
  /** 공고 id 마다 적은 메모 */
  memos: Partial<Record<string, string>>
  ics: IcsOptions
}

/** 깨진 저장 값의 원본을 사용자가 지울 때까지 두는 자리 */
export const BROKEN_KEY = 'lecturer-guide-broken'

/** parts 는 읽지 못한 부분의 이름. all 이면 하나도 읽지 못한 것이다 */
export interface Broken { raw: string; parts: string[]; all: boolean }
interface Health {
  /** 저장하지 못하는 까닭. blocked 는 브라우저가 막은 것, full 은 공간이 모자란 것 */
  failure?: 'blocked' | 'full'
  /** 저장소를 읽지도 못했다. 전에 저장한 기록이 있을 수 있어 그냥 덮어쓰면 안 된다 */
  unread: boolean
  retries: number
  /** 안내를 닫았는지 */
  hidden: boolean
  broken?: Broken
}
/** 저장소의 상태. 화면이 읽어 원인과 할 일을 알린다 */
export const useHealth = create<Health>(() => ({ unread: false, retries: 0, hidden: false }))

/** value 가 없으면 기본값을 쓴다 */
interface Read<T> { value?: T; broken: boolean }
const readList = (v: unknown): Read<string[]> => {
  if (!Array.isArray(v)) return { broken: true }
  const value = v.filter(isString)
  return { value, broken: value.length < v.length }
}
const readMap = <T>(valid: (x: unknown) => x is T) => (v: unknown): Read<Record<string, T>> => {
  if (!isObject(v)) return { broken: true }
  const kept = Object.entries(v).filter((e): e is [string, T] => valid(e[1]))
  return { value: Object.fromEntries(kept), broken: kept.length < Object.keys(v).length }
}
const readOne = <T>(valid: (x: unknown) => x is T) => (v: unknown): Read<T> => (valid(v) ? { value: v, broken: false } : { broken: true })

const isView = (v: unknown): v is View => v === 'fit' || v === 'all'
const isInterest = (v: unknown): v is Interest => v === null || v === '' || AREAS.some((a) => a === v)
const isIcs = (v: unknown): v is IcsOptions => isObject(v) && typeof v.process === 'boolean' && typeof v.alarm === 'boolean'

const FIELDS: { [K in keyof Stored]: { label: string; read: (v: unknown) => Read<Stored[K]> } } = {
  saved: { label: '저장한 공고', read: readList },
  progress: { label: '지원 상태', read: readMap(isProgress) },
  done: { label: '서류 체크', read: readList },
  steps: { label: '접수 단계', read: readList },
  memos: { label: '메모', read: readMap(isString) },
  interest: { label: '관심 계열', read: readOne(isInterest) },
  view: { label: '보기 설정', read: readOne(isView) },
  hidden: { label: '보기 설정', read: readList },
  ics: { label: '캘린더 파일 설정', read: readOne(isIcs) },
}

const parseState = (raw: string) => {
  try {
    const data: unknown = JSON.parse(raw)
    return isObject(data) && isObject(data.state) ? data.state : undefined
  } catch {
    return undefined
  }
}

/** 저장 값에서 읽을 수 있는 것만 고른다. 예전 버전에 없던 항목은 깨진 것으로 보지 않는다 */
export function inspect(raw: string): { state: Partial<Stored>; parts: string[]; all: boolean } {
  const data = parseState(raw)
  if (!data) return { state: {}, parts: [], all: true }
  const found = (Object.keys(FIELDS) as (keyof Stored)[]).filter((k) => data[k] !== undefined).map((k) => ({ key: k, ...FIELDS[k].read(data[k]) }))
  return {
    state: Object.fromEntries(found.filter((f) => f.value !== undefined).map((f) => [f.key, f.value])),
    parts: [...new Set(found.filter((f) => f.broken).map((f) => FIELDS[f.key].label))],
    all: false,
  }
}

/** 다음 저장이 깨진 값을 덮어쓰기 전에 원본을 옮겨 둔다. 옮기지 못하면 이 화면에서만 받을 수 있다 */
function setAside(name: string, raw: string, state: Partial<Stored>) {
  try {
    localStorage.setItem(BROKEN_KEY, raw)
    localStorage.setItem(name, JSON.stringify({ state, version: 0 }))
  } catch { /* 저장이 안 되는 까닭은 다음 저장 때 알린다 */ }
}

const fail = (failure: 'blocked' | 'full') => {
  if (useHealth.getState().failure !== failure) useHealth.setState({ failure, retries: 0, hidden: false })
}
const isFull = (e: unknown) => e instanceof DOMException && /quota/i.test(e.name)

/** localStorage 가 막히거나 값이 깨져도 화면이 멈추지 않게 읽고 쓰며, 문제는 useHealth 에 남긴다 */
export const storage: PersistStorage<Stored> = {
  getItem(name) {
    let raw: string | null
    let aside: string | null
    try {
      raw = localStorage.getItem(name)
      aside = localStorage.getItem(BROKEN_KEY)
    } catch {
      useHealth.setState({ unread: true })
      fail('blocked')
      return null
    }
    useHealth.setState({ unread: false })
    const found = raw === null ? undefined : inspect(raw)
    if (raw !== null && found && (found.all || found.parts.length > 0)) {
      setAside(name, raw, found.state)
      useHealth.setState({ broken: { raw, parts: found.parts, all: found.all } })
    } else if (aside !== null) {
      const { parts, all } = inspect(aside)
      useHealth.setState({ broken: { raw: aside, parts, all } })
    }
    // 없는 항목은 스토어의 기본값으로 채워진다
    return found ? { state: found.state as Stored, version: 0 } : null
  },
  setItem(name, value) {
    if (useHealth.getState().unread) return fail('blocked')
    try {
      localStorage.setItem(name, JSON.stringify(value))
      if (useHealth.getState().failure) useHealth.setState({ failure: undefined, retries: 0, hidden: false })
    } catch (e) {
      fail(isFull(e) ? 'full' : 'blocked')
    }
  },
  removeItem: (name) => localStorage.removeItem(name),
}

/** 깨진 저장 값의 원본을 지우고 안내를 닫는다 */
export function discardBroken() {
  try { localStorage.removeItem(BROKEN_KEY) } catch { /* 막힌 저장소에는 지울 것도 없다 */ }
  useHealth.setState({ broken: undefined })
}
