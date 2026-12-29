import clsx from 'clsx'
import { Eye, EyeOff, Search } from 'lucide-react'
import { HIDEABLE, coursesIn, fieldsIn, notices } from '@/notices'
import { useStore } from '@/store'
import type { View } from '@/types'

const VIEWS: { id: View; label: string }[] = [{ id: 'fit', label: '교육공학 추천' }, { id: 'all', label: '전체 보기' }]
const REGIONS = [...new Set(notices.flatMap((n) => n.region.split('·')))]

function Chips({ label, all, options, value, onChange }: { label: string; all: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label} className="scroll-row -mx-4 flex gap-1.5 px-4 py-0.5 md:mx-0 md:flex-wrap md:px-0">
      {['', ...options].map((o) => (
        <button key={o} type="button" aria-pressed={value === o} onClick={() => onChange(value === o ? '' : o)}
          className={clsx('min-h-10 shrink-0 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
            value !== o ? 'bg-white text-ink-soft hover:text-ink' : o ? 'bg-primary text-white' : 'bg-line text-ink')}>
          {o || all}
        </button>
      ))}
    </div>
  )
}

export interface FilterState { query: string; field: string; region: string }
interface Props { value: FilterState; onChange: (v: Partial<FilterState>) => void; onView: (v: View) => void }

export function Filters({ value, onChange, onView }: Props) {
  const { view, hidden, toggleHidden } = useStore()
  return (
    <div className="mt-6 space-y-2">
      <div className="flex flex-col gap-2 md:flex-row">
        <div role="group" aria-label="보기" className="flex rounded-2xl bg-line p-1">
          {VIEWS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)}
              className={clsx('min-h-10 flex-1 rounded-xl px-5 font-semibold whitespace-nowrap transition-colors', view === id ? 'bg-white text-primary shadow-sm' : 'text-ink-soft')}>
              {label} {coursesIn(id).length}
            </button>
          ))}
        </div>
        <label className="flex min-h-12 flex-1 items-center gap-2 rounded-2xl bg-white px-4 focus-within:outline-2 focus-within:outline-primary">
          <Search size={18} aria-hidden className="text-ink-soft" /><span className="sr-only">검색</span>
          <input type="search" value={value.query} onChange={(e) => onChange({ query: e.target.value })} placeholder="과목, 대학 검색" className="min-w-0 flex-1 outline-none" />
        </label>
      </div>
      <div className="space-y-1.5 md:flex md:flex-wrap md:gap-x-6 md:gap-y-1.5 md:space-y-0">
        <Chips label="분야" all="전체 분야" options={fieldsIn(view)} value={value.field} onChange={(field) => onChange({ field })} />
        <Chips label="지역" all="전체 지역" options={REGIONS} value={value.region} onChange={(region) => onChange({ region })} />
      </div>
      {view === 'all' && !value.field && (
        <div role="group" aria-label="분야 가리기" className="flex flex-wrap gap-x-4">
          {HIDEABLE.map((f) => {
            const on = hidden.includes(f)
            const Icon = on ? EyeOff : Eye
            return (
              <button key={f} type="button" aria-pressed={on} onClick={() => toggleHidden(f)} className={clsx('flex min-h-10 items-center gap-1.5 text-sm font-medium', on ? 'text-primary' : 'text-ink-soft')}>
                <Icon size={16} aria-hidden />{f} {on ? '가림' : '가리기'}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
