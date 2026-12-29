import { statusOf } from './notices'
import { progressOf, type Applied } from './progress'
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
    .filter((n) => statusOf(n, now) !== 'closed' && progressOf(n, a) !== 'submitted')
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
