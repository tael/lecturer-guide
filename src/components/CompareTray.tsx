import { MAX_COMPARE, MIN_COMPARE } from '@/address'
import type { Notice } from '@/types'

/** 더 담지 못한 공고. 같은 공고를 다시 눌러도 안내가 다시 읽히도록 누른 횟수를 함께 둔다 */
export interface Refused { univ: string; times: number }
interface Props { list: Notice[]; refused?: Refused; onOpen: () => void; onClear: () => void }

/** 비교하려고 고른 공고를 화면 아래에 모아 보이는 줄 */
export function CompareTray({ list, refused, onOpen, onClear }: Props) {
  if (list.length === 0) return null
  return (
    <section aria-label="비교할 공고" data-compare-tray className="fixed inset-x-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] z-10 border-t border-line bg-white px-4 py-2 text-sm md:inset-x-auto md:bottom-4 md:left-1/2 md:w-[40rem] md:-translate-x-1/2 md:rounded-xl md:border md:shadow-lg">
      {refused && (
        <p key={refused.times} role="alert" className="mb-2 rounded-lg bg-accent-soft px-3 py-2 font-semibold text-accent">
          공고는 {MAX_COMPARE}건까지 비교할 수 있어 {refused.univ} 공고를 담지 않았습니다. 고른 공고를 하나 빼고 다시 눌러 주세요.
        </p>
      )}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">비교할 공고 {list.length}/{MAX_COMPARE}</p>
          <p className="truncate text-ink-soft">{list.length < MIN_COMPARE ? '1건 더 고르면 비교할 수 있습니다' : list.map((n) => n.univ).join(', ')}</p>
        </div>
        <button type="button" onClick={onClear} className="min-h-11 shrink-0 rounded-lg px-3 font-semibold text-ink-soft hover:bg-canvas hover:text-ink">비우기</button>
        {list.length >= MIN_COMPARE && (
          <button type="button" id="open-compare" onClick={onOpen} className="min-h-11 shrink-0 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary/90">비교하기</button>
        )}
      </div>
    </section>
  )
}
