import clsx from 'clsx'
import { CalendarPlus } from 'lucide-react'
import { deadlineIcs, icsItems } from '@/ics'
import { useStore } from '@/store'
import type { IcsOptions, Notice } from '@/types'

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

const OPTIONS: { key: keyof IcsOptions; label: string }[] = [
  { key: 'process', label: '전형 일정 포함' },
  { key: 'alarm', label: '마감 하루 전 알림' },
]

/** 캘린더 파일에 넣을 내용을 고르는 줄. 공고마다 있는 캘린더 버튼에도 같이 적용된다 */
export function IcsOptionChecks() {
  const { ics, setIcs } = useStore()
  return (
    <div role="group" aria-label="캘린더 파일에 넣을 내용" className="flex flex-wrap items-center gap-x-4 text-sm">
      {/* 일정 화면에서 목록을 거르는 조건으로 읽히지 않게 무엇에 적용되는지 보인다 */}
      <span className="font-semibold whitespace-nowrap">캘린더 파일</span>
      {OPTIONS.map(({ key, label }) => (
        <label key={key} className="flex min-h-11 items-center gap-2 whitespace-nowrap">
          <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={ics[key]} onChange={() => setIcs({ [key]: !ics[key] })} />
          {label}
        </label>
      ))}
    </div>
  )
}

/** 공고 하나의 마감을 캘린더 파일로 받는 버튼. 고른 내용에 따라 전형 일정도 담는다 */
export function IcsButton({ notice: n, className }: { notice: Notice; className?: string }) {
  const ics = useStore((s) => s.ics)
  return (
    <button type="button" aria-label={`${n.univ} ${n.unit} 마감 캘린더 파일 받기`} title="마감 캘린더 파일 받기"
      onClick={() => download(`강사노트-${n.id}.ics`, deadlineIcs([n], new Date(), ics))}
      className={clsx(BASE, 'px-2 text-ink-soft hover:bg-canvas hover:text-ink', className)}>
      <CalendarPlus size={18} aria-hidden />캘린더
    </button>
  )
}

/** 저장한 공고의 남은 마감과 고른 전형 일정을 파일 하나로 받는 버튼. 담을 일정이 없으면 보이지 않는다 */
export function SavedIcsButton({ list, now }: { list: Notice[]; now: Date }) {
  const ics = useStore((s) => s.ics)
  const { deadlines, steps } = icsItems(list, now, ics)
  const parts = [deadlines.length > 0 && `마감 ${deadlines.length}건`, steps.length > 0 && `전형 ${steps.length}건`].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <button type="button" onClick={() => download('강사노트-저장한-공고.ics', deadlineIcs(list, new Date(), ics))}
      className={clsx(BASE, 'ml-auto border border-line bg-white px-3 text-ink hover:bg-canvas')}>
      <CalendarPlus size={18} aria-hidden />{`저장한 ${parts.join(', ')} 캘린더 파일`}
    </button>
  )
}
