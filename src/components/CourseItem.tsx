import clsx from 'clsx'
import { ChevronDown } from 'lucide-react'
import { courseHours } from '@/facts'
import { showsFit, TIERS, tagsOf } from '@/fit'
import { splitNote } from '@/notices'
import { useStore } from '@/store'
import type { Course, Tier } from '@/types'

const TIER_STYLE: Record<Tier, string> = {
  best: 'border border-ink text-ink', strong: 'border border-line bg-primary-soft text-ink', related: 'border border-line text-ink-soft',
}

export function CourseItem({ course: c }: { course: Course }) {
  const { code, rest } = splitNote(c.note)
  const showFit = useStore((s) => showsFit(s.interest))
  const fit = showFit ? c.fit : undefined
  const hours = courseHours(c)
  const rows = [
    ['추천 근거', fit?.why],
    ['분야', [...new Set([c.area, c.field, ...(showFit ? tagsOf(c) : [])])].join(', ')],
    ['조건·참고', rest.join(', ')],
    ['공고 번호', code],
  ].filter(([, v]) => v)
  return (
    <li>
      <details className="group">
        <summary className="-mx-3 flex items-start gap-3 rounded-lg px-3 py-3 hover:bg-canvas">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {fit && <span className={clsx('tag', TIER_STYLE[fit.tier])}>{TIERS[fit.tier].label}</span>}
              <span className="font-semibold">{c.name}{c.count > 1 && ` (${c.count}명)`}</span>
            </span>
            <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft">
              <span>{c.when}</span>{hours && <span>{hours}</span>}<span>학위 {c.degree}</span>
            </span>
          </span>
          <ChevronDown size={18} aria-hidden className="mt-0.5 shrink-0 text-ink-soft transition-transform group-open:rotate-180" />
        </summary>
        <dl className="mb-3 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 rounded-lg bg-canvas p-4 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-ink-soft">{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </details>
    </li>
  )
}
