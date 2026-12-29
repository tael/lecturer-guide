import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { compareUrl, MIN_COMPARE } from '@/address'
import { degreeLines, docLines } from '@/compare'
import { hoursOf } from '@/facts'
import { badge,formatKst, statusOf } from '@/notices'
import { useStore } from '@/store'
import type { Notice } from '@/types'
import { DeadlineBadge } from './DeadlineBadge'
import { Hours, None, Pay, Steps } from './Facts'
import { CopyLink } from './LinkButton'

/** 비교 항목 한 줄. key 가 모두 같으면 값이 같은 줄이다 */
interface Row { name: string; key: (n: Notice) => unknown; value: (n: Notice) => ReactNode }

const Lines = ({ list }: { list: string[] }) => <>{list.map((l) => <span key={l} className="block">{l}</span>)}</>
const Bullets = ({ list }: { list: string[] }) =>
  list.length > 0 ? <ul className="list-disc space-y-1 pl-4">{list.map((l) => <li key={l}>{l}</li>)}</ul> : <None />
const differs = (row: Row, list: Notice[]) => new Set(list.map((n) => JSON.stringify(row.key(n) ?? null))).size > 1

function useRows(now: Date): Row[] {
  const store = useStore()
  return [
    {
      name: '마감', key: (n) => [n.end, badge(n, now), statusOf(n, now) === 'upcoming' && n.start],
      value: (n) => (
        <>
          <DeadlineBadge notice={n} now={now} />
          {statusOf(n, now) === 'upcoming' && <span className="mt-1 block">{formatKst(n.start)} 접수 시작</span>}
          <span className="mt-1 block font-semibold">{formatKst(n.end)}</span>
        </>
      ),
    },
    { name: '모집 유형', key: (n) => n.jobType, value: (n) => n.jobType },
    { name: '지원 자격', key: (n) => n.requirements, value: (n) => <Bullets list={n.requirements} /> },
    { name: '학위 조건', key: degreeLines, value: (n) => <Lines list={degreeLines(n)} /> },
    { name: '주당 시수', key: (n) => hoursOf(n.courses), value: (n) => <Hours notice={n} filtered={false} /> },
    { name: '보수·처우', key: (n) => [n.pay, n.benefits ?? []], value: (n) => <Pay notice={n} /> },
    { name: '전형 일정', key: (n) => n.process ?? [], value: (n) => <Steps notice={n} now={now} /> },
    { name: '준비 서류', key: (n) => docLines(n, store, now), value: (n) => <Lines list={docLines(n, store, now)} /> },
    { name: '접수 주의사항', key: (n) => n.cautions, value: (n) => <Bullets list={n.cautions} /> },
  ]
}

const CELL = 'border-b border-line px-3 py-3 text-left align-top'
const removeId = (id: string) => `compare-remove-${id}`

interface Props { list: Notice[]; now: Date; onRemove: (id: string) => void; onClose: () => void }

/** 고른 공고를 나란히 보이는 창. 좁은 화면에서는 항목 이름과 대학 이름을 고정한 채 표만 옆으로 넘긴다 */
export function CompareBoard({ list, now, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [diffOnly, setDiffOnly] = useState(false)
  useLayoutEffect(() => {
    const d = dialog.current!
    d.showModal()
    title.current?.focus()
    return () => d.close()
  }, [])
  const rows = useRows(now)
  const enough = list.length >= MIN_COMPARE
  const different = rows.filter((r) => differs(r, list))
  const shown = enough && diffOnly ? different : rows
  // 뺀 공고의 버튼이 사라지므로 초점을 이웃한 공고의 버튼으로 옮긴다
  const remove = (id: string) => {
    const i = list.findIndex((n) => n.id === id)
    const next = list[i + 1] ?? list[i - 1]
    if (!next) return onRemove(id)
    flushSync(() => onRemove(id))
    document.getElementById(removeId(next.id))?.focus()
  }
  return (
    <dialog ref={dialog} aria-labelledby="compare-title"
      // Esc 로 닫힌 뒤에 온다. 다시 열린 창에 늦게 도착한 것은 무시한다
      onClose={(e) => { if (!e.currentTarget.open) onClose() }}
      className="m-0 flex h-dvh max-h-none w-full max-w-none flex-col bg-white text-ink backdrop:bg-ink/40 md:m-auto md:h-fit md:max-h-[90dvh] md:max-w-5xl md:rounded-2xl">
      <div className="shrink-0 border-b border-line px-4 py-2">
        <div className="flex items-center gap-1">
          <h2 ref={title} id="compare-title" tabIndex={-1} className="mr-auto text-lg font-bold">공고 비교</h2>
          <CopyLink url={compareUrl(list.map((n) => n.id))} label="비교 링크 복사" done="비교 링크를 복사했습니다" />
          <button type="button" onClick={onClose} className="-mr-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-canvas"><X size={18} aria-hidden />닫기</button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 text-sm">
          {enough && (
            <label className="flex min-h-11 items-center gap-2 font-semibold">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={diffOnly} onChange={() => setDiffOnly(!diffOnly)} />
              값이 다른 줄만 보기
            </label>
          )}
          <p role="status" className="text-ink-soft">
            {!enough ? '공고를 1건 더 고르면 비교할 수 있습니다.' : different.length > 0 ? `${rows.length}개 항목 중 ${different.length}개가 다릅니다` : '모든 항목의 값이 같습니다'}
          </p>
        </div>
      </div>
      <div role="region" aria-label="비교표" tabIndex={0} className="min-h-0 flex-1 overflow-auto overscroll-contain -outline-offset-3">
        <table className="w-full table-fixed border-separate border-spacing-0 text-sm" style={{ minWidth: `${5 + list.length * 9.5}rem` }}>
          <thead>
            <tr>
              <th scope="col" className={clsx(CELL, 'sticky top-0 left-0 z-20 w-20 border-r bg-canvas font-semibold text-ink-soft md:w-28')}>항목</th>
              {list.map((n) => (
                <th key={n.id} scope="col" className={clsx(CELL, 'sticky top-0 z-10 bg-canvas pb-1')}>
                  <span className="block font-bold">{n.univ}</span>
                  <span className="block font-normal text-ink-soft">{n.unit}</span>
                  <button type="button" id={removeId(n.id)} aria-label={`${n.univ} ${n.unit} 비교에서 빼기`} onClick={() => remove(n.id)}
                    className="-ml-2 flex min-h-11 items-center gap-1 rounded-lg px-2 font-semibold text-ink-soft hover:bg-primary-soft hover:text-ink">
                    <X size={16} aria-hidden />빼기
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.name}>
                <th scope="row" className={clsx(CELL, 'sticky left-0 z-10 border-r bg-white font-semibold text-ink-soft')}>{r.name}</th>
                {list.map((n) => <td key={n.id} className={CELL}>{r.value(n)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  )
}
