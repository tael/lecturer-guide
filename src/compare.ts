import { DEGREES, degreesOf } from './degree'
import { statusOf } from './notices'
import { requiredDocs } from './prep'
import { progressOf, PROGRESS, type Applied } from './progress'
import type { Notice } from './types'

/** 과목들의 학위·경력 조건. 일부 과목에만 해당하는 조건에는 과목 수를 붙인다 */
export function degreeLines(n: Notice): string[] {
  const all = n.courses.map((c) => degreesOf(n, c))
  return DEGREES.flatMap((d) => {
    const count = all.filter((degrees) => degrees.includes(d)).length
    if (count === 0) return []
    return count === all.length ? d : `${d} (과목 ${count}개)`
  })
}

/** 준비 서류 수와 남은 서류. 제출했거나 마감된 공고에는 남은 서류를 적지 않는다 */
export function docLines(n: Notice, a: Applied & { done: string[] }, now: Date): string[] {
  if (n.docs.length === 0) return ['서류는 공고 원문 확인']
  const { required, left } = requiredDocs(n, a.done)
  const conditional = n.conditionalDocs?.length ?? 0
  const lines: string[] = []
  if (required.length > 0) lines.push(`필수 서류 ${required.length}개`)
  if (progressOf(n, a) === 'submitted') lines.push(PROGRESS.submitted)
  else if (required.length > 0 && statusOf(n, now) !== 'closed') lines.push(left.length > 0 ? `남은 서류 ${left.length}개` : '필수 서류 준비됨')
  if (conditional > 0) lines.push(`해당하면 내는 서류 ${conditional}개`)
  return lines
}
