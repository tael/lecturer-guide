import { useEffect, useRef } from 'react'
import { downloadRecords } from '@/backup'
import { useHealth } from '@/storage'
import { useStore } from '@/store'
import { describeRecords } from '@/transfer'

const BUTTON = 'flex min-h-11 items-center rounded-lg border border-line bg-white px-3 hover:bg-canvas'

/** 화면을 그리다 오류가 났을 때 원인과 할 일을 보인다 */
export function ErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  const records = describeRecords(useStore())
  const failure = useHealth((s) => s.failure)
  useEffect(() => { title.current?.focus() }, [])
  return (
    <section role="alert" className="surface mx-auto my-4 max-w-2xl p-4">
      <h2 ref={title} tabIndex={-1} className="text-lg font-bold">화면을 보여 주는 중에 오류가 났습니다</h2>
      <p className="mt-1 text-sm">다시 시도해도 같은 오류가 나면, 지금 주소의 검색 조건을 빼고 첫 화면부터 여세요.</p>
      {records && (
        <p className="mt-1 text-sm">
          {failure ? `이 화면의 기록(${records})은 아직 브라우저에 저장되지 않았습니다. 먼저 파일로 내보내세요.` : `저장한 기록(${records})은 브라우저에 그대로 있습니다.`}
        </p>
      )}
      <p className="mt-1 text-sm text-ink-soft">오류 내용 : {error.message || error.name}</p>
      <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
        <button type="button" onClick={onRetry} className="min-h-11 rounded-lg bg-primary px-4 text-white hover:bg-primary/90">다시 시도</button>
        {records && <button type="button" onClick={downloadRecords} className={BUTTON}>기록을 파일로 내보내기</button>}
        <a href={location.pathname} className={BUTTON}>첫 화면 열기</a>
      </div>
    </section>
  )
}
