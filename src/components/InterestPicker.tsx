import { AREAS, type Interest } from '@/types'

interface Props { onChange: (interest: Interest) => void }

const CHIP = 'min-h-11 rounded-lg border border-line px-3 text-sm font-medium whitespace-nowrap hover:bg-canvas'

/** 처음 온 사람에게 관심 계열을 묻는다. 고르거나 건너뛰면 다시 묻지 않는다 */
export function InterestPrompt({ onChange }: Props) {
  return (
    <section aria-labelledby="interest-title" className="surface mb-2 p-4">
      <h2 id="interest-title" className="font-semibold">어떤 계열의 강의를 찾으세요?</h2>
      <p className="mt-1 text-sm text-ink-soft">고른 계열의 공고부터 보여 드립니다. 나중에 목록 위에서 바꿀 수 있습니다.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {AREAS.map((a) => <button key={a} type="button" onClick={() => onChange(a)} className={CHIP}>{a}</button>)}
        <button type="button" onClick={() => onChange('')} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:text-ink">건너뛰기</button>
      </div>
    </section>
  )
}

/** 고른 관심 계열을 바꾼다 */
export function InterestSelect({ value, onChange }: Props & { value: Interest }) {
  return (
    <label className="flex items-center gap-1.5 whitespace-nowrap">
      관심 계열
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value as Interest)}
        className="min-h-11 rounded-lg border border-line bg-white px-2 text-base font-medium text-ink lg:text-[13px]">
        <option value="">전체</option>
        {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
  )
}
