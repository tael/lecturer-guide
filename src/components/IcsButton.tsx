import clsx from 'clsx'
import { CalendarPlus } from 'lucide-react'
import { deadlineIcs } from '@/ics'
import { statusOf } from '@/notices'
import type { Notice } from '@/types'

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // 바로 해제하면 내려받기가 취소되는 브라우저가 있어 잠시 뒤에 해제한다
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const BASE = 'flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg text-sm font-semibold whitespace-nowrap'

/** 공고 하나의 마감을 캘린더 파일로 받는 버튼 */
export function IcsButton({ notice: n, className }: { notice: Notice; className?: string }) {
  return (
    <button type="button" aria-label={`${n.univ} ${n.unit} 마감 캘린더 파일 받기`} title="마감 캘린더 파일 받기"
      onClick={() => download(`강사노트-${n.id}.ics`, deadlineIcs([n], new Date()))}
      className={clsx(BASE, 'px-2 text-ink-soft hover:bg-canvas hover:text-ink', className)}>
      <CalendarPlus size={18} aria-hidden />캘린더
    </button>
  )
}

/** 저장한 공고의 남은 마감을 파일 하나로 받는 버튼. 남은 마감이 없으면 보이지 않는다 */
export function SavedIcsButton({ list: saved, now }: { list: Notice[]; now: Date }) {
  const list = saved.filter((n) => statusOf(n, now) !== 'closed')
  if (list.length === 0) return null
  return (
    <button type="button" onClick={() => download('강사노트-저장한-공고.ics', deadlineIcs(list, new Date()))}
      className={clsx(BASE, 'ml-auto border border-line bg-white px-3 text-ink hover:bg-canvas')}>
      <CalendarPlus size={18} aria-hidden />저장한 마감 {list.length}건 캘린더 파일
    </button>
  )
}
