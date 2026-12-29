import { useRef, useState, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, Download, FolderOpen } from 'lucide-react'
import { sharedUrl } from '@/address'
import { download } from '@/download'
import { kstIso, notices } from '@/notices'
import { useStore } from '@/store'
import { describeRecords, readRecords, recordsFile, type ImportMode, type Records } from '@/transfer'
import type { Notice } from '@/types'
import { CopyLink } from './LinkButton'

const BUTTON = 'flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-semibold whitespace-nowrap text-ink hover:bg-canvas'

interface ChoiceProps { records: Records; onApply: (mode: ImportMode) => void; onCancel: () => void }

/** 불러올 파일의 내용을 보이고 합칠지 바꿀지 고르게 한다 */
function ImportChoice({ records, onApply, onCancel }: ChoiceProps) {
  const [mode, setMode] = useState<ImportMode>('merge')
  const mine = describeRecords(useStore())
  const missing = records.saved.filter((id) => !notices.some((n) => n.id === id)).length
  const options: { id: ImportMode; label: string; note: string }[] = [
    { id: 'merge', label: '합치기', note: '지금 내용에 파일의 내용을 더합니다. 지원 상태가 다르면 더 나아간 쪽을, 메모가 다르면 둘 다 남깁니다.' },
    { id: 'replace', label: '바꾸기', note: mine ? `이 브라우저에 있는 내용(${mine})을 지우고 파일의 내용만 남깁니다.` : '파일의 내용만 남깁니다.' },
  ]
  return (
    <div className="mt-3 rounded-lg border border-line bg-canvas p-3">
      <p className="font-semibold">파일에 담긴 내용 : {describeRecords(records) || '없음'}</p>
      {missing > 0 && <p className="mt-1 text-ink-soft">이 중 공고 {missing}건은 지금 공고 목록에 없어 화면에 보이지 않습니다.</p>}
      <fieldset className="mt-1">
        <legend className="sr-only">불러오는 방법</legend>
        {options.map((o) => (
          <label key={o.id} className="flex min-h-11 items-start gap-3 py-2">
            <input type="radio" name="import-mode" className="size-5 shrink-0 accent-primary" checked={mode === o.id} onChange={() => setMode(o.id)} />
            <span className="min-w-0"><span className="block font-semibold">{o.label}</span><span className="block text-ink-soft">{o.note}</span></span>
          </label>
        ))}
      </fieldset>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => onApply(mode)} className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary/90">{mode === 'merge' ? '합쳐서 불러오기' : '바꿔서 불러오기'}</button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg px-3 font-semibold text-ink-soft hover:text-ink">취소</button>
      </div>
    </div>
  )
}

/** 저장한 공고와 지원 기록을 파일로 옮기고, 공고 목록만 담은 링크를 만든다. list 는 화면에 보이는 저장한 공고 */
export function TransferPanel({ list }: { list: Notice[] }) {
  const store = useStore()
  // 새 기기에서는 불러오기를 바로 찾도록 펴 둔다. 불러온 뒤에 접혀 결과 안내가 가려지지 않게 처음 값만 쓴다
  const [open] = useState(list.length === 0)
  const [picked, setPicked] = useState<Records>()
  const [message, setMessage] = useState({ error: '', done: '' })
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const choice = useRef<HTMLDivElement>(null)

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const { records, error = '' } = await readRecords(file)
    // 같은 파일을 고쳐서 다시 골라도 읽히게 비운다
    if (input.current) input.current.value = ''
    flushSync(() => { setPicked(records); setMessage({ error, done: '' }) })
    if (records) choice.current?.focus()
  }
  // 고르는 칸이 사라지므로 초점을 불러오기 버튼으로 돌려준다
  const finish = (done: string) => {
    flushSync(() => { setPicked(undefined); setMessage({ error: '', done }) })
    opener.current?.focus()
  }
  const apply = (records: Records, mode: ImportMode) => {
    store.importRecords(records, mode)
    finish(`${mode === 'merge' ? '파일의 내용을 합쳤습니다' : '파일의 내용으로 바꿨습니다'}. 지금 저장된 내용 : ${describeRecords(useStore.getState()) || '없음'}`)
  }
  const save = () => {
    const now = new Date()
    download(`강사노트-저장목록-${kstIso(now).slice(0, 10)}.json`, recordsFile(store, now), 'application/json')
  }
  return (
    <details open={open} className="group/move surface mb-4 px-4 text-sm">
      <summary className="flex min-h-12 items-center gap-2 font-semibold">
        다른 기기로 옮기기와 공유
        <ChevronDown size={18} aria-hidden className="ml-auto text-ink-soft transition-transform group-open/move:rotate-180" />
      </summary>
      <div className="space-y-4 border-t border-line py-3">
        <section aria-labelledby="move-title">
          <h2 id="move-title" className="font-semibold">파일로 옮기기</h2>
          <p className="mt-0.5 text-ink-soft">저장한 공고, 지원 상태, 서류 체크, 메모를 파일로 내보내고 다른 기기의 이 화면에서 불러옵니다.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {describeRecords(store) && <button type="button" onClick={save} className={BUTTON}><Download size={18} aria-hidden />파일로 내보내기</button>}
            <button ref={opener} type="button" onClick={() => input.current?.click()} className={BUTTON}><FolderOpen size={18} aria-hidden />파일 불러오기</button>
            <input ref={input} type="file" accept=".json,application/json" aria-label="불러올 파일" onChange={choose} className="hidden" />
          </div>
          {message.error && <p role="alert" className="mt-2 rounded-lg bg-accent-soft px-3 py-2 font-semibold text-accent">{message.error} 지금 저장된 내용은 바뀌지 않았습니다.</p>}
          <p role="status" className="font-semibold not-empty:mt-2">{message.done}</p>
          <div ref={choice} tabIndex={-1} role="group" aria-label="불러올 내용 확인">
            {picked && <ImportChoice records={picked} onApply={(mode) => apply(picked, mode)} onCancel={() => finish('')} />}
          </div>
        </section>
        {list.length > 0 && (
          <section aria-labelledby="share-title">
            <h2 id="share-title" className="font-semibold">공고 목록 공유</h2>
            <p className="mt-0.5 text-ink-soft">링크에는 저장한 공고 {list.length}건의 목록만 담깁니다. 메모, 지원 상태, 서류 체크는 담기지 않습니다.</p>
            <div className="mt-1 -ml-2 flex">
              <CopyLink url={sharedUrl(list.map((n) => n.id))} label="저장 목록 링크 복사" text="저장 목록 링크 복사" done="저장 목록 링크를 복사했습니다" />
            </div>
          </section>
        )}
      </div>
    </details>
  )
}
