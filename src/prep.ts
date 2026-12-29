import { isSoon, statusOf } from './notices'
import { isSubmitted, type Applied } from './progress'
import type { DocKind, Notice, SharedDoc } from './types'

export const docKey = (n: Notice, doc: string) => `${n.id}:${doc}`

/** 진행률에 넣는 필수 서류와 그중 남은 서류. 해당자만 내는 서류와 면제 사유를 체크한 서류는 뺀다 */
export function requiredDocs(n: Notice, done: string[]): { required: string[]; left: string[] } {
  const skipped = [
    ...(n.conditionalDocs ?? []).map((c) => c.doc),
    ...(n.waivers ?? []).filter((w) => done.includes(docKey(n, w.label))).map((w) => w.doc),
  ]
  const required = n.docs.filter((d) => !skipped.includes(d))
  return { required, left: required.filter((d) => !done.includes(docKey(n, d))) }
}

/** 남은 일 하나에 쓸 수 있는 시간. 서류를 다 준비해도 접수하는 일이 남아 하나를 더한다 */
function timePerTask(n: Notice, done: string[], now: Date): number {
  // 서류가 적히지 않은 공고는 원문을 확인해야 하므로 하나 남은 것으로 본다
  const left = n.docs.length === 0 ? 1 : requiredDocs(n, done).left.length
  return (Date.parse(n.end) - now.getTime()) / (left + 1)
}

/**
 * 급한 순서. 마감이 3일 이내인 공고를 마감 빠른 순으로 먼저 두고, 나머지는 남은 시간에 비해 남은 서류가 많은 순이다.
 * 제출을 마친 공고와 제출하지 못하고 마감된 공고는 차례로 뒤에 둔다
 */
export function byUrgency(list: Notice[], a: Applied & { done: string[] }, now: Date): Notice[] {
  const rank = (n: Notice) => {
    if (isSubmitted(n, a)) return 2
    if (statusOf(n, now) === 'closed') return 3
    return isSoon(n, now) ? 0 : 1
  }
  return [...list].sort((x, y) => {
    const r = rank(x)
    if (r !== rank(y)) return r - rank(y)
    return (r === 1 ? timePerTask(x, a.done, now) - timePerTask(y, a.done, now) : 0) || Date.parse(x.end) - Date.parse(y.end)
  })
}

/** 여러 대학이 함께 요구하는 서류. 화면에 이 순서로 보인다 */
const KINDS: { kind: DocKind; label: string }[] = [
  { kind: 'degree', label: '졸업·학위·성적증명서' },
  { kind: 'career', label: '경력·재직증명서' },
  { kind: 'plan', label: '강의계획서' },
  { kind: 'intro', label: '자기소개서' },
  { kind: 'foreign', label: '외국 박사학위 신고필증' },
]

export interface SharedEntry extends SharedDoc { n: Notice; key: string; on: boolean; note?: string }
export interface SharedGroup {
  kind: DocKind; label: string
  /** 모든 공고에서 해당자만 내는 서류인지 */
  conditional: boolean
  entries: SharedEntry[]; left: SharedEntry[]
  /** 같은 서류를 요구하는 공고끼리 묶은 entries. 요구가 다른 공고는 혼자 한 묶음이다 */
  bundles: SharedEntry[][]
  /** 아직 준비하지 않은 공고 가운데 발급 기한이 가장 짧은 것 */
  strictest?: SharedEntry
}

/** 종류가 같아도 최종학위기 사본과 전 과정 증명서처럼 요구가 다르면 한쪽을 준비해도 다른 쪽은 남으므로 나눈다 */
function bundlesOf(entries: SharedEntry[]): SharedEntry[][] {
  const bundles = new Map<string, SharedEntry[]>()
  for (const e of entries) {
    const id = e.same ?? e.key
    bundles.set(id, [...(bundles.get(id) ?? []), e])
  }
  return [...bundles.values()]
}

/** 아직 낼 수 있는 공고 두 건 이상이 함께 요구하는 서류를 종류별로 모은다. 마감됐거나 제출을 마친 공고는 뺀다 */
export function sharedGroups(list: Notice[], a: Applied & { done: string[] }, now: Date): SharedGroup[] {
  const entries = list
    .filter((n) => statusOf(n, now) !== 'closed' && !isSubmitted(n, a))
    .flatMap((n) => (n.sharedDocs ?? []).map((s): SharedEntry => {
      const key = docKey(n, s.doc)
      return { ...s, n, key, on: a.done.includes(key), note: n.conditionalDocs?.find((c) => c.doc === s.doc)?.note }
    }))
  return KINDS.map((k) => {
    const mine = entries.filter((e) => e.kind === k.kind)
    const left = mine.filter((e) => !e.on)
    return {
      ...k, entries: mine, left, bundles: bundlesOf(mine),
      conditional: mine.every((e) => e.n.conditionalDocs?.some((c) => c.doc === e.doc)),
      strictest: left.filter((e) => e.issuedWithin).sort((x, y) => x.issuedWithin! - y.issuedWithin!)[0],
    }
  }).filter((g) => g.entries.length > 1)
}
