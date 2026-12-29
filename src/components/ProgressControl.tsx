import clsx from 'clsx'
import { isSubmitted, PROGRESS, progressOf, stepsDone } from '@/progress'
import { useStore } from '@/store'
import type { Notice, Progress } from '@/types'
import { ProgressBadge } from './ProgressBadge'
import { StepChecks } from './StepChecks'

/** 지원 상태를 고르는 줄. 접수 단계가 나뉜 공고는 제출 완료 버튼 대신 단계를 하나씩 체크해, 한 단계만 마치고 끝난 것으로 표시되지 않게 한다 */
export function ProgressControl({ notice }: { notice: Notice }) {
  const store = useStore()
  const current = progressOf(notice, store)
  const started = stepsDone(notice, store) > 0
  const optionsWithSteps = (): Progress[] => {
    if (isSubmitted(notice, store)) return ['waiting']
    return started ? [] : ['preparing']
  }
  const options: Progress[] = notice.steps ? optionsWithSteps() : ['preparing', 'submitted', 'waiting']
  return (
    <div role="group" aria-label="지원 상태" className="border-b border-line py-2 text-sm">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h3 className="font-semibold">지원 상태</h3>
        <div className="flex items-center gap-1">
          {started && current !== 'waiting' && <ProgressBadge notice={notice} />}
          {options.map((p) => (
            <button key={p} type="button" aria-pressed={current === p} onClick={() => store.setProgress(notice.id, current === p ? undefined : p)}
              className={clsx('min-h-11 rounded-lg border px-2.5 font-medium whitespace-nowrap transition-colors md:px-3',
                current === p ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-ink')}>
              {PROGRESS[p]}
            </button>
          ))}
        </div>
      </div>
      <StepChecks notice={notice} onToggle={(key) => store.toggleStep(notice.id, key)} />
    </div>
  )
}
