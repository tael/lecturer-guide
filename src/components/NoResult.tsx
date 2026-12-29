import { matches } from '@/match'
import { countActive, dropOne, excluded, FACETS, NO_FILTER, notices, widen, type Drop, type Filter } from '@/notices'

/** "지역과", "접수 상태와" 처럼 받침에 맞춰 붙인다 */
const withParticle = (s: string) => `${s}${(s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '과' : '와'}`

/** 뺄 조건의 이름과 고른 값 */
function nameOf(key: Drop['key'], f: Filter): string {
  switch (key) {
    case 'query': return `검색어 "${f.query.trim()}"`
    case 'view': return '교육공학 추천 보기'
    case 'hidden': return `분야 가리기(${f.hidden.join(', ')})`
    default: return `${FACETS[key]}(${f[key].join(', ')})`
  }
}

const DROP = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:bg-canvas'

/** allClosed 는 조건에 맞는 공고가 있지만 모두 마감된 것인지. onDrop 은 조건을 뺀다 */
interface Props { filter: Filter; now: Date; allClosed: boolean; onWiden: (f: Filter) => void; onDrop: (patch: Partial<Filter>) => void }

/** 0건일 때 어떤 조건을 빼면 몇 건이 나오는지와 전체 공고의 결과로 바로 넘어가는 버튼, 제외한 대학이면 그 이유를 보인다 */
export function NoResult({ filter, now, allClosed, onWiden, onDrop }: Props) {
  const wide = allClosed ? undefined : widen(notices, filter, now)
  const drops = dropOne(notices, filter, now)
  const skipped = filter.query.trim() ? excluded.filter((x) => matches(filter.query, x.univ)) : []
  // 하나만 빼서는 나오지 않을 때 쓴다
  const total = !wide && drops.length === 0 ? countActive(notices, { ...filter, ...NO_FILTER }, now) : 0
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
      ) : <p className="font-semibold">{allClosed ? '조건에 맞는 공고가 모두 마감되었습니다.' : '조건에 맞는 공고가 없습니다.'}</p>}
      {skipped.map((x) => (
        <p key={x.univ} className="text-sm text-ink-soft"><b className="font-semibold text-ink">{x.univ}</b> 확인했지만 제외했습니다. {x.reason}</p>
      ))}
      {drops.length > 0 && (
        <div className="w-full max-w-md">
          <p id="drop-title" className="text-sm text-ink-soft">조건을 하나만 빼면 나오는 공고</p>
          <ul aria-labelledby="drop-title" className="mt-2 space-y-1.5">
            {drops.map((d) => (
              <li key={d.key}><button type="button" onClick={() => onDrop(d.patch)} className={DROP}>{nameOf(d.key, filter)} 빼면 <b className="font-semibold whitespace-nowrap">{d.count}건</b></button></li>
            ))}
          </ul>
        </div>
      )}
      {total > 0 && <button type="button" onClick={() => onDrop(NO_FILTER)} className="min-h-11 rounded-lg bg-primary px-5 font-semibold text-white">조건을 모두 빼고 {total}건 보기</button>}
    </div>
  )
}
