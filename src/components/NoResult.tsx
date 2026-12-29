import { matches } from '@/match'
import { excluded, FACETS, notices, widen, type Filter } from '@/notices'

/** "지역과", "접수 상태와" 처럼 받침에 맞춰 붙인다 */
const withParticle = (s: string) => `${s}${(s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '과' : '와'}`

interface Props { filter: Filter; now: Date; onWiden: (f: Filter) => void }

/** 0건일 때 전체 공고의 결과로 바로 넘어가는 버튼이나, 제외한 대학이면 그 이유를 보인다 */
export function NoResult({ filter, now, onWiden }: Props) {
  const wide = widen(notices, filter, now)
  const skipped = filter.query.trim() ? excluded.filter((x) => matches(filter.query, x.univ)) : []
  return (
    <div className="surface flex flex-col items-center gap-3 px-4 py-8 text-center">
      {wide ? (
        <>
          <div>
            <p className="font-semibold">{wide.released.length > 0 && `${withParticle(wide.released.map((k) => FACETS[k]).join(', '))} 관계없이 `}전체 공고에서 {wide.found.length}건 찾았어요</p>
            <p className="mt-1 text-sm text-ink-soft">{[...new Set(wide.found.map((n) => n.univ))].join(', ')}</p>
          </div>
          <button type="button" onClick={() => onWiden(wide.filter)} className="min-h-11 rounded-lg bg-primary px-5 font-semibold text-white">전체에서 보기</button>
        </>
      ) : skipped.length === 0 && <p className="text-ink-soft">조건에 맞는 공고가 없습니다.</p>}
      {skipped.map((x) => (
        <p key={x.univ} className="text-sm text-ink-soft"><b className="font-semibold text-ink">{x.univ}</b> 확인했지만 제외했습니다. {x.reason}</p>
      ))}
    </div>
  )
}
