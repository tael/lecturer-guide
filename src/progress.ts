import { notices } from './notices'
import type { Notice, Progress } from './types'

/** 브라우저에 저장하는 지원 기록. steps 는 `공고 id:단계 이름` 으로 적는다 */
export interface Applied { progress: Partial<Record<string, Progress>>; steps: string[] }

export const PROGRESS: Record<Progress, string> = { preparing: '준비 중', submitted: '제출 완료', waiting: '결과 대기' }
/** 저장 탭에서 공고를 나누는 네 단계. none 은 저장 값이 없는 공고다 */
export type Stage = Progress | 'none'
export const STAGES: Record<Stage, string> = { none: '준비 전', ...PROGRESS }

export const stepKey = (n: Notice, step: string) => `${n.id}:${step}`
export const stepsDone = (n: Notice, a: Applied) => (n.steps ?? []).filter((s) => a.steps.includes(stepKey(n, s))).length

/** 접수 단계가 나뉜 공고는 모든 단계를 체크해야 제출 완료다 */
export function progressOf(n: Notice, a: Applied): Progress | undefined {
  if (!n.steps) return a.progress[n.id]
  const count = stepsDone(n, a)
  if (count === n.steps.length) return a.progress[n.id] === 'waiting' ? 'waiting' : 'submitted'
  return count > 0 ? 'preparing' : a.progress[n.id]
}
export const stageOf = (n: Notice, a: Applied): Stage => progressOf(n, a) ?? 'none'

/** 제출을 마친 공고. 결과 대기도 들어간다 */
export function isSubmitted(n: Notice, a: Applied): boolean {
  const p = progressOf(n, a)
  return p === 'submitted' || p === 'waiting'
}

/** 지금 옮길 수 있는 단계. 접수 단계가 나뉜 공고는 체크한 단계가 상태를 정하므로, 모두 체크하기 전에는 제출 완료로 옮기지 못한다 */
export function stagesFor(n: Notice, a: Applied): Stage[] {
  if (!n.steps) return ['none', 'preparing', 'submitted', 'waiting']
  const count = stepsDone(n, a)
  const before: Stage[] = count === 0 ? ['none', 'preparing'] : count < n.steps.length ? ['preparing'] : []
  return isSubmitted(n, a) ? [...before, 'submitted', 'waiting'] : before
}

export const submittedIds = (a: Applied) => notices.filter((n) => isSubmitted(n, a)).map((n) => n.id)
