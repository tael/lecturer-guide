import { useRef, type ReactNode, type Ref } from 'react'
import { useStore } from '@/store'
import type { Notice } from '@/types'

/** list 는 링크에 담긴 공고, missing 은 링크에 있지만 지금 공고 목록에 없는 공고 수, children 은 공고 카드 */
interface Props { list: Notice[]; missing: number; titleRef: Ref<HTMLHeadingElement>; onLeave: (tab: 'list' | 'saved') => void; children: ReactNode }

/** 링크로 받은 저장 목록을 미리 본다. 저장을 누르기 전에는 받은 사람의 저장 목록을 바꾸지 않는다 */
export function SharedPreview({ list, missing, titleRef, onLeave, children }: Props) {
  const { saved, addSaved } = useStore()
  const status = useRef<HTMLParagraphElement>(null)
  const fresh = list.filter((n) => !saved.includes(n.id))
  const summary = () => {
    if (list.length === 0) return '링크에 담긴 공고가 지금 공고 목록에 없습니다.'
    if (fresh.length === 0) return `공고 ${list.length}건이 모두 내 저장 목록에 있습니다.`
    const already = list.length - fresh.length
    return already > 0 ? `공고 ${list.length}건 중 ${already}건은 이미 저장했습니다.` : `공고 ${list.length}건이 담겨 있습니다. 아직 내 저장 목록에는 넣지 않았습니다.`
  }
  // 모두 담으면 버튼이 사라지므로 초점을 결과 문장으로 옮긴다
  const addAll = () => { addSaved(fresh.map((n) => n.id)); status.current?.focus() }
  return (
    <section aria-labelledby="shared-title">
      <div className="surface mb-3 p-4">
        <h2 ref={titleRef} id="shared-title" tabIndex={-1} className="text-lg font-bold">공유받은 공고 목록</h2>
        <p ref={status} role="status" tabIndex={-1} className="mt-1 text-sm">{summary()}</p>
        {list.length > 0 && missing > 0 && <p className="mt-1 text-sm text-ink-soft">링크에 있던 {missing}건은 지금 공고 목록에 없어 뺐습니다.</p>}
        {fresh.length > 0 && <p className="mt-1 text-sm text-ink-soft">한꺼번에 저장하거나, 아래 공고에서 저장을 눌러 골라 담을 수 있습니다.</p>}
        <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
          {fresh.length > 0 && <button type="button" onClick={addAll} className="min-h-11 rounded-lg bg-primary px-4 text-white hover:bg-primary/90">{fresh.length}건 모두 저장</button>}
          {saved.length > 0 && <button type="button" onClick={() => onLeave('saved')} className="min-h-11 rounded-lg border border-line bg-white px-3 hover:bg-canvas">내 저장 목록 보기</button>}
          <button type="button" onClick={() => onLeave('list')} className="min-h-11 rounded-lg px-3 text-ink-soft hover:text-ink">전체 공고 보기</button>
        </div>
      </div>
      {children}
    </section>
  )
}
