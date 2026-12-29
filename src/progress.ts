import { notices } from './notices'
import type { Notice, Progress } from './types'

/** 브라우저에 저장하는 지원 기록. steps 는 `공고 id:단계 이름` 으로 적는다 */
export interface Applied { progress: Partial<Record<string, Progress>>; steps: string[] }

export const PROGRESS: Record<Progress, string> = { preparing: '준비 중', submitted: '제출 완료' }

export const stepKey = (n: Notice, step: string) => `${n.id}:${step}`
export const stepsDone = (n: Notice, a: Applied) => (n.steps ?? []).filter((s) => a.steps.includes(stepKey(n, s))).length

/** 접수 단계가 나뉜 공고는 모든 단계를 체크해야 제출 완료다 */
export function progressOf(n: Notice, a: Applied): Progress | undefined {
  if (!n.steps) return a.progress[n.id]
  const count = stepsDone(n, a)
  if (count === n.steps.length) return 'submitted'
  return count > 0 ? 'preparing' : a.progress[n.id]
}

export const submittedIds = (a: Applied) => notices.filter((n) => progressOf(n, a) === 'submitted').map((n) => n.id)
