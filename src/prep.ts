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

/** 여러 대학이 함께 요구하는 서류. 화면에 이 순서로 보인다. reusable 은 한 번 발급해 여러 곳에 낼 수 있는 서류 */
const KINDS: { kind: DocKind; label: string; reusable: boolean }[] = [
  { kind: 'degree', label: '졸업·학위·성적증명서', reusable: true },
  { kind: 'career', label: '경력·재직증명서', reusable: true },
  { kind: 'plan', label: '강의계획서', reusable: false },
  { kind: 'intro', label: '자기소개서', reusable: false },
  { kind: 'foreign', label: '외국 박사학위 신고필증', reusable: true },
]

export interface SharedEntry extends SharedDoc { n: Notice; key: string; on: boolean; note?: string }
export interface SharedGroup {
  kind: DocKind; label: string; reusable: boolean
  /** 모든 공고에서 해당자만 내는 서류인지 */
  conditional: boolean
  entries: SharedEntry[]; left: SharedEntry[]
  /** 아직 준비하지 않은 공고 가운데 발급 기한이 가장 짧은 것 */
  strictest?: SharedEntry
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
      ...k, entries: mine, left,
      conditional: mine.every((e) => e.n.conditionalDocs?.some((c) => c.doc === e.doc)),
      strictest: left.filter((e) => e.issuedWithin).sort((x, y) => x.issuedWithin! - y.issuedWithin!)[0],
    }
  }).filter((g) => g.entries.length > 1)
}
