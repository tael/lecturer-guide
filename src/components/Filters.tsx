import { useRef } from 'react'
import clsx from 'clsx'
import { Eye, EyeOff, Search, X } from 'lucide-react'
import { showsFit } from '@/fit'
import { HIDEABLE, REGIONS, STATUSES, coursesIn, fieldsIn, type Sort } from '@/notices'
import { useStore } from '@/store'
import type { View } from '@/types'

const VIEWS: { id: View; label: string }[] = [{ id: 'fit', label: '교육공학 추천' }, { id: 'all', label: '전체 보기' }]

interface ChipsProps { label: string; all: string; options: string[]; value: string; onChange: (v: string) => void; className?: string }

function Chips({ label, all, options, value, onChange, className }: ChipsProps) {
  return (
    <div role="group" aria-label={label} className={clsx('flex gap-1', className)}>
      {['', ...options].map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(value === o ? '' : o)}
          className={clsx('min-h-11 shrink-0 rounded-lg border px-2 text-[13px] font-medium whitespace-nowrap transition-colors lg:min-h-9',
            value !== o ? 'border-line bg-white text-ink-soft hover:text-ink' : o ? 'border-primary bg-primary text-white' : 'border-ink bg-white text-ink')}>
          {o || all}
        </button>
      ))}
    </div>
  )
}

export function StatusChips({ value, onChange }: { value: string; onChange: (status: string) => void }) {
  return <Chips label="접수 상태" all="전체 상태" options={Object.keys(STATUSES)} value={value} onChange={onChange} />
}

const SORTS: { id: Sort; label: string }[] = [{ id: 'fit', label: '추천순' }, { id: 'deadline', label: '마감 빠른순' }]

export function SortSelect({ value, onChange }: { value: Sort; onChange: (sort: Sort) => void }) {
  return (
    <select aria-label="정렬" value={value} onChange={(e) => onChange(e.target.value as Sort)}
      className="min-h-11 rounded-lg border border-line bg-white px-2 text-base font-medium text-ink lg:min-h-9 lg:text-[13px]">
      {SORTS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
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

export interface FilterState { query: string; field: string; region: string; status: string }
interface Props { value: FilterState; view: View; onChange: (v: Partial<FilterState>) => void; onView: (v: View) => void }

/** 두 줄 필터. 좁은 화면은 분야와 지역이 한 줄로 이어지고, 넓은 화면은 지역이 검색창 옆으로 올라간다 */
export function Filters({ value, view, onChange, onView }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const fit = useStore((s) => showsFit(s.interest))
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
      <div className="flex min-h-11 min-w-0 flex-1 basis-full items-center rounded-lg border border-line bg-white pl-2.5 focus-within:outline-2 focus-within:outline-primary sm:basis-0">
        <Search size={16} aria-hidden className="mr-1.5 shrink-0 text-ink-soft" />
        <input ref={input} type="search" aria-label="검색" value={value.query} onChange={(e) => onChange({ query: e.target.value })} placeholder="예: 서울여대, 일본어, 인천"
          className="min-h-10 w-full min-w-0 outline-none placeholder:text-[13px] [&::-webkit-search-cancel-button]:hidden" />
        {value.query && (
          <button type="button" aria-label="검색어 지우기" onClick={() => { onChange({ query: '' }); input.current?.focus() }}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-soft hover:text-ink">
            <X size={16} aria-hidden />
          </button>
        )}
      </div>
      <div className="scroll-fade -mx-4 flex w-[calc(100%+2rem)] gap-4 lg:contents">
        <Chips label="분야" all="전체 분야" options={fieldsIn(view)} value={value.field} onChange={(field) => onChange({ field })}
          className="lg:scroll-fade lg:order-2 lg:-mx-4 lg:w-[calc(100%+2rem)]" />
        <Chips label="지역" all="전체 지역" options={REGIONS} value={value.region} onChange={(region) => onChange({ region })} className="lg:order-1" />
      </div>
    </div>
  )
}
