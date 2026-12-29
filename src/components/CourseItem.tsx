import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { TIERS, tagsOf } from '@/fit'
import { splitNote } from '@/notices'
import type { Course, Tier } from '@/types'

const TIER_STYLE: Record<Tier, string> = {
  best: 'bg-primary text-white', strong: 'bg-primary-soft text-primary', related: 'bg-canvas text-ink-soft',
}

export function CourseItem({ course: c }: { course: Course }) {
  const { code, rest } = splitNote(c.note)
  const rows = [
    ['추천 근거', c.fit?.why],
    ['분야', [c.field, ...tagsOf(c)].join(', ')],
    ['조건·참고', rest.join(', ')],
    ['공고 번호', code],
  ].filter(([, v]) => v)
  return (
    <li>
      <details className="group">
        <summary className="-mx-3 flex items-start gap-3 rounded-xl px-3 py-3 hover:bg-canvas">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {c.fit && <span className={clsx('rounded-md px-2 py-0.5 text-xs font-bold', TIER_STYLE[c.fit.tier])}>{TIERS[c.fit.tier].label}</span>}
              <span className="font-semibold">{c.name}{c.count > 1 && ` (${c.count}명)`}</span>
            </span>
            <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft">
              <span>{c.when}</span><span>학위 {c.degree}</span>
            </span>
          </span>
          <ChevronDown size={18} aria-hidden className="mt-1 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <dl className="mb-3 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 rounded-xl bg-canvas p-4 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-ink-soft">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </details>
    </li>
  )
}
