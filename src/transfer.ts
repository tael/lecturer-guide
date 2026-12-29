import { PROGRESS, type Applied } from './progress'
import type { Progress } from './types'

/** 다른 기기로 옮기는 지원 기록. 관심 계열과 보기 설정은 기기마다 다를 수 있어 옮기지 않는다 */
export interface Records extends Applied { saved: string[]; done: string[]; memos: Partial<Record<string, string>> }
export type ImportMode = 'merge' | 'replace'

export const NO_RECORDS: Records = { saved: [], done: [], progress: {}, steps: [], memos: {} }

const APP = 'lecturer-guide'
const VERSION = 1
/** 파일 크기 한도. 브라우저 저장 공간을 넘겨 저장이 실패하지 않게 한다 */
const MAX_BYTES = 1_000_000

/** 저장소의 다른 값은 빼고 옮기는 기록만 고른다 */
export const recordsOf = ({ saved, done, progress, steps, memos }: Records): Records => ({ saved, done, progress, steps, memos })

export const recordsFile = (r: Records, exportedAt: Date) =>
  JSON.stringify({ app: APP, version: VERSION, exportedAt: exportedAt.toISOString(), ...recordsOf(r) }, null, 2)

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export const isString = (v: unknown): v is string => typeof v === 'string'
export const isProgress = (v: unknown): v is Progress => isString(v) && Object.keys(PROGRESS).includes(v)
const isList = (v: unknown) => Array.isArray(v) && v.every(isString)
const isMap = (v: unknown, valid: (x: unknown) => boolean) => isObject(v) && Object.values(v).every(valid)

const PARTS: { key: keyof Records; label: string; valid: (v: unknown) => boolean }[] = [
  { key: 'saved', label: '저장한 공고', valid: isList },
  { key: 'done', label: '서류 체크', valid: isList },
  { key: 'progress', label: '지원 상태', valid: (v) => isMap(v, isProgress) },
  { key: 'steps', label: '접수 단계', valid: isList },
  { key: 'memos', label: '메모', valid: (v) => isMap(v, isString) },
]

export type Parsed = { records: Records; error?: undefined } | { records?: undefined; error: string }

/** 내보낸 파일의 내용을 읽는다. 한 곳이라도 형식이 어긋나면 일부만 읽지 않고 이유를 돌려준다 */
export function parseRecords(text: string): Parsed {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { error: '파일이 깨졌거나 강사 노트에서 내보낸 형식이 아닙니다.' }
  }
  if (!isObject(data) || data.app !== APP) return { error: '강사 노트에서 내보낸 파일이 아닙니다.' }
  if (typeof data.version !== 'number') return { error: '파일의 버전 정보가 깨져 있습니다.' }
  if (data.version > VERSION) return { error: '더 새로운 버전에서 내보낸 파일입니다. 이 페이지를 새로고침한 뒤 다시 불러와 주세요.' }
  const content = data
  const broken = PARTS.filter((p) => !p.valid(content[p.key])).map((p) => p.label)
  if (broken.length > 0) return { error: `파일에서 읽을 수 없는 부분이 있습니다(${broken.join(', ')}).` }
  const r = content as unknown as Records
  return { records: { ...recordsOf(r), saved: union(r.saved), done: union(r.done), steps: union(r.steps) } }
}

export async function readRecords(file: File): Promise<Parsed> {
  if (file.size > MAX_BYTES) return { error: '파일이 너무 큽니다. 강사 노트에서 내보낸 파일인지 확인해 주세요.' }
  try {
    return parseRecords(await file.text())
  } catch {
    return { error: '파일을 열지 못했습니다. 기기에 내려받은 파일인지 확인해 주세요.' }
  }
}

const union = (...lists: string[][]) => [...new Set(lists.flat())]
const ORDER = Object.keys(PROGRESS)
const further = (a?: Progress, b?: Progress) => (ORDER.indexOf(a ?? '') >= ORDER.indexOf(b ?? '') ? a : b)

/** 같은 파일을 다시 합쳐도 메모가 되풀이되지 않게, 한쪽이 다른 쪽을 담고 있으면 긴 쪽만 둔다 */
function joinMemo(mine = '', theirs = '') {
  if (mine.includes(theirs)) return mine
  return theirs.includes(mine) ? theirs : `${mine}\n${theirs}`
}

function mergeMap<T>(a: Partial<Record<string, T>>, b: Partial<Record<string, T>>, pick: (x?: T, y?: T) => T | undefined) {
  return Object.fromEntries(union(Object.keys(a), Object.keys(b)).map((id) => [id, pick(a[id], b[id])]))
}

/** 두 기록을 합친다. 체크는 어느 한쪽에만 있어도 남기고, 지원 상태는 더 나아간 쪽을, 다른 메모는 둘 다 남긴다 */
export const mergeRecords = (mine: Records, theirs: Records): Records => ({
  saved: union(mine.saved, theirs.saved),
  done: union(mine.done, theirs.done),
  steps: union(mine.steps, theirs.steps),
  progress: mergeMap(mine.progress, theirs.progress, further),
  memos: mergeMap(mine.memos, theirs.memos, joinMemo),
})

/** 기록에 담긴 양. "공고 3건, 서류 체크 5개" 꼴이고, 담긴 것이 없으면 빈 문자열이다 */
export function describeRecords(r: Records): string {
  const filled = (map: object) => Object.values(map).filter(Boolean).length
  const parts = [
    { n: r.saved.length, name: '공고', unit: '건' },
    { n: filled(r.progress), name: '지원 상태', unit: '건' },
    { n: r.done.length, name: '서류 체크', unit: '개' },
    { n: r.steps.length, name: '접수 단계', unit: '개' },
    { n: filled(r.memos), name: '메모', unit: '건' },
  ]
  return parts.filter((p) => p.n > 0).map((p) => `${p.name} ${p.n}${p.unit}`).join(', ')
}
