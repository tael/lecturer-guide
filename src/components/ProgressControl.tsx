import clsx from 'clsx'
import { PROGRESS, progressOf, stepKey, stepsDone } from '@/progress'
import { useStore } from '@/store'
import type { Notice, Progress } from '@/types'
import { ProgressBadge } from './ProgressBadge'

/** 지원 상태를 고르는 줄. 접수 단계가 나뉜 공고는 제출 완료 버튼 대신 단계를 하나씩 체크해, 한 단계만 마치고 끝난 것으로 표시되지 않게 한다 */
export function ProgressControl({ notice }: { notice: Notice }) {
  const store = useStore()
  const current = progressOf(notice, store)
  const started = stepsDone(notice, store) > 0
  const options: Progress[] = notice.steps ? ['preparing'] : ['preparing', 'submitted']
  return (
    <div role="group" aria-label="지원 상태" className="border-b border-line py-2 text-sm">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="font-semibold">지원 상태</h3>
        {started ? <ProgressBadge notice={notice} /> : (
          <div className="flex gap-1">
            {options.map((p) => (
              <button key={p} type="button" aria-pressed={current === p} onClick={() => store.setProgress(notice.id, current === p ? undefined : p)}
                className={clsx('min-h-11 rounded-lg border px-3 font-medium whitespace-nowrap transition-colors',
                  current === p ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-ink')}>
                {PROGRESS[p]}
              </button>
            ))}
          </div>
        )}
      </div>
      {notice.steps && (
        <>
          <p className="text-ink-soft">{notice.steps.length}단계를 모두 체크하면 제출 완료로 표시됩니다.</p>
          <div className="flex flex-wrap gap-x-6">
            {notice.steps.map((s) => {
              const key = stepKey(notice, s)
              return (
                <label key={s} className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={store.steps.includes(key)} onChange={() => store.toggleStep(notice.id, key)} />
                  {s}
                </label>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
