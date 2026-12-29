import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Interest, Progress, View } from './types'

interface State {
  saved: string[]; done: string[]; view: View; hidden: string[]; interest: Interest
  progress: Partial<Record<string, Progress>>; steps: string[]
  toggleSaved: (id: string) => void; toggleDone: (key: string) => void
  setDone: (keys: string[], on: boolean) => void
  setView: (view: View) => void; setHidden: (hidden: string[]) => void
  setInterest: (interest: Interest) => void
  setProgress: (id: string, progress?: Progress) => void; toggleStep: (id: string, key: string) => void
}
const STORAGE_KEY = 'lecturer-guide'
const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const add = (list: string[], v: string) => (list.includes(v) ? list : [...list, v])

export const useStore = create<State>()(
  persist(
    (set) => ({
      saved: [], done: [], view: 'all', hidden: [], interest: null, progress: {}, steps: [],
      toggleSaved: (id) => set((s) => ({ saved: flip(s.saved, id) })),
      toggleDone: (key) => set((s) => ({ done: flip(s.done, key) })),
      setDone: (keys, on) => set((s) => ({ done: on ? keys.reduce(add, s.done) : s.done.filter((k) => !keys.includes(k)) })),
      setView: (view) => set({ view }),
      setHidden: (hidden) => set({ hidden }),
      setInterest: (interest) => set({ interest }),
      // 지원을 시작한 공고는 저장 탭에서 이어서 보도록 함께 저장한다
      setProgress: (id, progress) => set((s) => ({ progress: { ...s.progress, [id]: progress }, saved: progress ? add(s.saved, id) : s.saved })),
      toggleStep: (id, key) => set((s) => ({ steps: flip(s.steps, key), saved: s.steps.includes(key) ? s.saved : add(s.saved, id) })),
    }),
    { name: STORAGE_KEY },
  ),
)

// 다른 탭에서 바꾼 저장 값을 바로 읽는다. 읽지 않으면 이 탭에서 다음에 저장할 때 그 값을 예전 값으로 덮어쓴다
window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) void useStore.persist.rehydrate() })
