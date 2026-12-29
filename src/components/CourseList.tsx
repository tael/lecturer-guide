import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { splitCourses } from '@/facts'
import type { Course } from '@/types'
import { CourseItem } from './CourseItem'

const Items = ({ list }: { list: Course[] }) => <ul className="divide-y divide-line">{list.map((c) => <CourseItem key={c.name} course={c} />)}</ul>

function More({ title, onToggle, children }: { title: string; onToggle?: (open: boolean) => void; children: ReactNode }) {
  return (
    <details className="group/more border-t border-line" onToggle={(e) => { if (e.target === e.currentTarget) onToggle?.(e.currentTarget.open) }}>
      <summary className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink">
        {title}
        <ChevronDown size={18} aria-hidden className="transition-transform group-open/more:rotate-180" />
      </summary>
      {children}
    </details>
  )
}

/** 조건에 맞는 과목(list)을 먼저 보이고, 많으면 뒤쪽을 접는다. 조건에 맞지 않는 과목(others)은 펼 때만 그린다 */
export function CourseList({ list, others }: { list: Course[]; others: Course[] }) {
  const [open, setOpen] = useState(false)
  const { first, more } = splitCourses(list)
  return (
    <>
      <Items list={first} />
      {more.length > 0 && <More title={`${others.length > 0 ? '조건에 맞는 ' : ''}과목 ${more.length}개 더 보기`}><Items list={more} /></More>}
      {others.length > 0 && <More title={`조건에 맞지 않는 과목 ${others.length}개`} onToggle={setOpen}>{open && <Items list={others} />}</More>}
    </>
  )
}
