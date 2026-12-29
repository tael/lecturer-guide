import { stepKey } from '@/progress'
import { useStore } from '@/store'
import type { Notice } from '@/types'

/** 접수 단계가 나뉜 공고의 단계별 체크. 한 번에 끝나는 공고에는 보이지 않는다 */
export function StepChecks({ notice, onToggle }: { notice: Notice; onToggle: (key: string) => void }) {
  const steps = useStore((s) => s.steps)
  if (!notice.steps) return null
  return (
    <div role="group" aria-label={`${notice.univ} ${notice.unit} 접수 단계`} className="text-sm">
      <p className="text-ink-soft">{notice.steps.length}단계를 모두 체크하면 제출 완료로 표시됩니다.</p>
      <div className="flex flex-wrap gap-x-6">
        {notice.steps.map((s) => {
          const key = stepKey(notice, s)
          return (
            <label key={s} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={steps.includes(key)} onChange={() => onToggle(key)} />
              {s}
            </label>
          )
        })}
      </div>
    </div>
  )
}
