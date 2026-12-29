import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_ICS } from './ics'
import { mergeRecords, recordsOf, type ImportMode, type Records } from './transfer'
import type { IcsOptions, Interest, Progress, View } from './types'

interface State {
  saved: string[]; done: string[]; view: View; hidden: string[]; interest: Interest
  progress: Partial<Record<string, Progress>>; steps: string[]
  /** 공고 id 마다 적은 메모 */
  memos: Partial<Record<string, string>>
  ics: IcsOptions
  toggleSaved: (id: string) => void; addSaved: (ids: string[]) => void; toggleDone: (key: string) => void
  setDone: (keys: string[], on: boolean) => void
  setView: (view: View) => void; setHidden: (hidden: string[]) => void
  setInterest: (interest: Interest) => void
  setProgress: (id: string, progress?: Progress) => void; toggleStep: (id: string, key: string) => void
  setMemo: (id: string, memo: string) => void; setIcs: (ics: Partial<IcsOptions>) => void
  /** 파일에서 읽은 지원 기록을 지금 기록에 합치거나 통째로 바꾼다 */
  importRecords: (records: Records, mode: ImportMode) => void
}
const STORAGE_KEY = 'lecturer-guide'
const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const add = (list: string[], v: string) => (list.includes(v) ? list : [...list, v])

export const useStore = create<State>()(
  persist(
    (set) => ({
      saved: [], done: [], view: 'all', hidden: [], interest: null, progress: {}, steps: [], memos: {}, ics: DEFAULT_ICS,
      toggleSaved: (id) => set((s) => ({ saved: flip(s.saved, id) })),
      addSaved: (ids) => set((s) => ({ saved: ids.reduce(add, s.saved) })),
      toggleDone: (key) => set((s) => ({ done: flip(s.done, key) })),
      setDone: (keys, on) => set((s) => ({ done: on ? keys.reduce(add, s.done) : s.done.filter((k) => !keys.includes(k)) })),
      setView: (view) => set({ view }),
      setHidden: (hidden) => set({ hidden }),
      setInterest: (interest) => set({ interest }),
      // 지원을 시작한 공고는 저장 탭에서 이어서 보도록 함께 저장한다
      setProgress: (id, progress) => set((s) => ({ progress: { ...s.progress, [id]: progress }, saved: progress ? add(s.saved, id) : s.saved })),
      toggleStep: (id, key) => set((s) => {
        if (!s.steps.includes(key)) return { steps: add(s.steps, key), saved: add(s.saved, id) }
        // 단계를 풀면 제출이 끝난 것이 아니므로 제출 완료와 결과 대기 기록도 되돌린다
        const p = s.progress[id]
        return { steps: flip(s.steps, key), progress: p && p !== 'preparing' ? { ...s.progress, [id]: 'preparing' } : s.progress }
      }),
      setMemo: (id, memo) => set((s) => ({ memos: { ...s.memos, [id]: memo || undefined } })),
      setIcs: (ics) => set((s) => ({ ics: { ...s.ics, ...ics } })),
      importRecords: (records, mode) => set((s) => (mode === 'merge' ? mergeRecords(recordsOf(s), records) : recordsOf(records))),
    }),
    { name: STORAGE_KEY },
  ),
)

// 다른 탭에서 바꾼 저장 값을 바로 읽는다. 읽지 않으면 이 탭에서 다음에 저장할 때 그 값을 예전 값으로 덮어쓴다
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) void useStore.persist.rehydrate() })
