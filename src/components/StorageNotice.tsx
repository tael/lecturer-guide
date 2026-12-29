import { useState } from 'react'
import { flushSync } from 'react-dom'
import { downloadRecords } from '@/backup'
import { download } from '@/download'
import { discardBroken, useHealth, type Broken } from '@/storage'
import { retrySave, useStore } from '@/store'
import { describeRecords } from '@/transfer'

const PRIMARY = 'min-h-11 rounded-lg bg-primary px-4 text-white hover:bg-primary/90'
const SECOND = 'min-h-11 rounded-lg border border-line bg-white px-3 text-ink hover:bg-canvas'
const PLAIN = 'min-h-11 rounded-lg px-3 text-ink hover:bg-canvas'

const FAILURE = {
  blocked: { title: '브라우저가 이 사이트의 저장을 막았습니다', todo: '브라우저 설정에서 이 사이트의 쿠키와 데이터를 허용한 뒤 다시 저장하세요.' },
  full: { title: '저장 공간이 모자라 저장하지 못했습니다', todo: '기기의 저장 공간을 비운 뒤 다시 저장하세요. 시크릿 창이면 일반 창에서 여세요.' },
}

function SaveFailed({ failure, onRetry, onClose }: { failure: keyof typeof FAILURE; onRetry: () => void; onClose: () => void }) {
  const retries = useHealth((s) => s.retries)
  const hasRecords = describeRecords(useStore()) !== ''
  const { title, todo } = FAILURE[failure]
  return (
    // 목록 중간에서 저장을 눌러도 보이게 위에 고정한다
    <section data-storage-alert aria-label="저장 문제" className="surface top-2 z-20 mb-3 border-accent p-3 text-sm [@media(height>=40rem)]:sticky">
      {/* 다시 시도해도 안 되면 안내가 다시 읽히게 한다 */}
      <div key={retries} role="alert">
        <p className="font-semibold text-accent">{title}</p>
        <p className="mt-0.5">
          {retries === 0 ? todo : `다시 시도했지만 저장하지 못했습니다. ${hasRecords ? '파일로 내보낸 뒤 새로고침하고, 저장 탭에서 그 파일을 불러오세요.' : '설정을 바꾼 뒤 새로고침하세요.'}`}
          {' '}그때까지 고른 내용은 이 화면에만 있고, 닫으면 사라집니다.
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 font-semibold">
        <button type="button" onClick={onRetry} className={PRIMARY}>다시 저장</button>
        {hasRecords && <button type="button" onClick={downloadRecords} className={SECOND}>파일로 내보내기</button>}
        <button type="button" onClick={onClose} className={PLAIN}>안내 닫기</button>
      </div>
    </section>
  )
}

function BrokenFound({ broken: { raw, parts, all }, onOpenSaved, onDiscard }: { broken: Broken; onOpenSaved: () => void; onDiscard: () => void }) {
  return (
    <section aria-label="깨진 저장 값" className="surface mb-3 p-3 text-sm">
      <div role="alert">
        <p className="font-semibold text-accent">브라우저에 저장된 내용이 깨져 있었습니다</p>
        <p className="mt-0.5">{all ? '읽을 수 있는 내용이 없어 처음 상태로 열었습니다.' : `${parts.join(', ')}에서 읽을 수 없는 값만 빼고 나머지는 그대로 열었습니다.`} 지금부터 고르는 내용은 정상으로 저장됩니다.</p>
      </div>
      <p className="mt-0.5 text-ink-soft">전에 내보낸 파일이 있으면 저장 탭의 "다른 기기로 옮기기와 공유"에서 불러와 합칠 수 있습니다. 깨진 원본은 지우기 전까지 이 브라우저에 남습니다.</p>
      <div className="mt-2 flex flex-wrap gap-2 font-semibold">
        <button type="button" onClick={onOpenSaved} className={PRIMARY}>저장 탭 열기</button>
        <button type="button" onClick={() => download('강사노트-깨진-원본.txt', raw, 'text/plain;charset=utf-8')} className={SECOND}>깨진 원본 받기</button>
        <button type="button" onClick={onDiscard} className={PLAIN}>원본 지우고 안내 닫기</button>
      </div>
    </section>
  )
}

/** 저장이 막히거나 저장 값이 깨졌을 때 원인과 할 일을 알린다. onDone 은 안내가 사라져 초점을 옮겨야 할 때 부른다 */
export function StorageNotice({ onDone, onOpenSaved }: { onDone: () => void; onOpenSaved: () => void }) {
  const { failure, hidden, broken } = useHealth()
  const [saved, setSaved] = useState(false)
  const leave = (act: () => void) => { flushSync(act); onDone() }
  const retry = () => {
    let ok = false
    flushSync(() => { ok = retrySave(); setSaved(ok) })
    if (ok) onDone()
  }
  return (
    <>
      <p role="status" className="text-sm font-semibold not-empty:mb-2">{saved && !failure && '이 화면의 내용을 브라우저에 저장했습니다.'}</p>
      {failure && !hidden && <SaveFailed failure={failure} onRetry={retry} onClose={() => leave(() => useHealth.setState({ hidden: true }))} />}
      {broken && <BrokenFound broken={broken} onOpenSaved={onOpenSaved} onDiscard={() => leave(discardBroken)} />}
    </>
  )
}
