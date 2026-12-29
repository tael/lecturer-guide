import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import clsx from 'clsx'
import { Eye, EyeOff, Search, SlidersHorizontal, X } from 'lucide-react'
import { showsFit } from '@/fit'
import { coursesIn, FACET_KEYS, FACETS, HIDEABLE, optionsOf, setFacet, SORTS, type FacetKey, type Facets, type FilterState, type Sort } from '@/notices'
import { useStore } from '@/store'
import type { View } from '@/types'

const VIEWS: { id: View; label: string }[] = [{ id: 'fit', label: '교육공학 추천' }, { id: 'all', label: '전체 보기' }]
/** 접수 상태는 목록 바로 위에 늘 보이므로 묶음에서 뺀다 */
const PANEL = FACET_KEYS.filter((k) => k !== 'status')
const CHIP = 'min-h-11 shrink-0 rounded-lg border px-2 text-[13px] font-medium whitespace-nowrap transition-colors lg:min-h-9'

type Counts = Record<string, number>
interface ChipsProps { label: string; all?: string; options: string[]; counts: Counts; value: string[]; onChange: (v: string[]) => void; className?: string }

/** 여러 개 고르는 칩. 건수는 이름이 아니라 설명으로 읽혀, 건수가 바뀌어도 버튼 이름은 그대로다 */
function Chips({ label, all, options, counts, value, onChange, className }: ChipsProps) {
  return (
    <div role="group" aria-label={label} className={clsx('flex gap-1', className)}>
      {all && (
        <button type="button" aria-pressed={value.length === 0} onClick={() => onChange([])}
          className={clsx(CHIP, 'bg-white', value.length === 0 ? 'border-ink text-ink' : 'border-line text-ink-soft hover:text-ink')}>
          {all}
        </button>
      )}
      {options.map((o) => {
        const on = value.includes(o)
        return (
          <button key={o} type="button" aria-pressed={on} aria-description={`${counts[o] ?? 0}건`}
            onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
            className={clsx(CHIP, on ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:text-ink')}>
            {o} <span aria-hidden className="font-normal">{counts[o] ?? 0}</span>
          </button>
        )
      })}
    </div>
  )
}

export function StatusChips({ value, counts, onChange }: { value: string[]; counts: Counts; onChange: (status: string[]) => void }) {
  return <Chips label={FACETS.status} all="전체 상태" options={optionsOf('status', 'all')} counts={counts} value={value} onChange={onChange} className="flex-wrap" />
}

/** 고른 조건을 하나씩 지우는 칩 */
export function PickedChips({ value, onRemove }: { value: Facets; onRemove: (patch: Partial<Facets>) => void }) {
  const picked = FACET_KEYS.flatMap((key) => value[key].map((v) => ({ key, v })))
  if (picked.length === 0) return null
  return (
    <ul aria-label="고른 조건" className="mb-2 flex flex-wrap gap-1">
      {picked.map(({ key, v }) => (
        <li key={`${key}:${v}`}>
          <button type="button" aria-label={`${FACETS[key]} ${v} 지우기`} onClick={() => onRemove(setFacet(value, key, value[key].filter((x) => x !== v)))}
            className={clsx(CHIP, 'flex items-center gap-1 border-line bg-primary-soft text-ink hover:border-ink')}>
            {v}<X size={14} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  )
}

export function SortSelect({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  const fit = useStore((s) => showsFit(s.interest))
  return (
    <select aria-label="정렬" value={value} onChange={(e) => onChange(e.target.value as Sort)}
      className="min-h-11 rounded-lg border border-line bg-white px-2 text-base font-medium text-ink lg:min-h-9 lg:text-[13px]">
      {(Object.keys(SORTS) as Sort[]).filter((id) => fit || id !== 'fit').map((id) => <option key={id} value={id}>{SORTS[id]}</option>)}
    </select>
  )
}

/** 전체 보기에서 관심 없는 분야를 가리는 버튼 */
export function HideToggles({ hidden, onChange }: { hidden: string[]; onChange: (hidden: string[]) => void }) {
  return (
    <div role="group" aria-label="분야 가리기" className="flex gap-x-3">
      {HIDEABLE.map((f) => {
        const on = hidden.includes(f)
        const Icon = on ? EyeOff : Eye
        return (
          <button key={f} type="button" aria-pressed={on} onClick={() => onChange(on ? hidden.filter((h) => h !== f) : [...hidden, f])} className={clsx('flex min-h-11 items-center gap-1 text-[13px] font-medium', on ? 'text-ink' : 'text-ink-soft hover:text-ink')}>
            <Icon size={15} aria-hidden />{f} {on ? '가림' : '가리기'}
          </button>
        )
      })}
    </div>
  )
}

interface Props {
  value: FilterState; view: View; counts: Record<FacetKey, Counts>; found: number
  onChange: (v: Partial<FilterState>) => void; onView: (v: View) => void; onDone: () => void
}

/** 검색창과 조건 묶음. 넓은 화면은 조건을 펴 두고, 좁은 화면은 접어 두었다가 필터 버튼을 누르면 목록 위에 편다 */
export function Filters({ value, view, counts, found, onChange, onView, onDone }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const fit = useStore((s) => showsFit(s.interest))
  const picked = PANEL.flatMap((key) => value[key]).length
  // 분야는 수가 많아, 계열을 고르면 그 계열의 것만 보인다
  const fields = new Set(coursesIn(view).filter((c) => value.area.length === 0 || value.area.includes(c.area)).map((c) => c.field))
  const optionsFor = (key: FacetKey) => optionsOf(key, view).filter((o) => key !== 'field' || fields.has(o) || value.field.includes(o))
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {fit && (
        <div role="group" aria-label="보기" className="flex rounded-lg bg-line p-0.5">
          {VIEWS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)}
              className={clsx('min-h-11 rounded-md px-2 text-[13px] font-semibold whitespace-nowrap transition-colors md:px-3', view === id ? 'bg-white text-ink shadow-sm' : 'text-ink-soft')}>
              {label} {coursesIn(id).length}
            </button>
          ))}
        </div>
      )}
      <div className="flex min-w-0 flex-1 basis-full gap-2 sm:basis-0">
        <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-lg border border-line bg-white pl-2.5 focus-within:outline-2 focus-within:outline-primary">
          <Search size={16} aria-hidden className="mr-1.5 shrink-0 text-ink-soft" />
          <input ref={input} type="search" aria-label="검색" value={value.query} onChange={(e) => onChange({ query: e.target.value })} placeholder="예: 서울여대, 일본어, 인천"
            className="min-h-10 w-full min-w-0 outline-none placeholder:text-[13px] placeholder:text-ink-soft [&::-webkit-search-cancel-button]:hidden" />
          {value.query && (
            <button type="button" aria-label="검색어 지우기" onClick={() => { onChange({ query: '' }); input.current?.focus() }}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:text-ink">
              <X size={16} aria-hidden />
            </button>
          )}
        </div>
        <button type="button" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen(!open)}
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold whitespace-nowrap lg:hidden">
          <SlidersHorizontal size={16} aria-hidden />필터{picked > 0 && ` ${picked}`}
        </button>
      </div>
      <div id="filter-panel" className={clsx('surface w-full min-w-0 grid-cols-1 gap-x-6 gap-y-3 p-4 lg:grid lg:grid-cols-2 lg:gap-y-2 lg:py-3', open ? 'grid' : 'hidden')}>
        {PANEL.map((key) => (
          <div key={key} className={clsx('min-w-0 lg:flex lg:items-start lg:gap-2', key === 'field' && 'lg:col-span-2')}>
            <p aria-hidden className="mb-1 text-[13px] font-semibold lg:mb-0 lg:w-16 lg:shrink-0 lg:leading-9">{FACETS[key]}</p>
            <Chips label={FACETS[key]} options={optionsFor(key)} counts={counts[key]} value={value[key]} onChange={(v) => onChange(setFacet(value, key, v))}
              className={key === 'field' ? 'max-lg:scroll-fade max-lg:-mx-4 lg:min-w-0 lg:flex-1 lg:flex-wrap' : 'flex-wrap'} />
          </div>
        ))}
        {/* 묶음을 먼저 접어야 접힌 뒤의 자리로 화면과 초점이 간다 */}
        <button type="button" onClick={() => { flushSync(() => setOpen(false)); onDone() }}className="min-h-11 rounded-lg bg-primary px-5 font-semibold text-white lg:hidden">결과 {found}건 보기</button>
      </div>
    </div>
  )
}
