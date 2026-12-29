import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Progress, View } from './types'

interface State {
  saved: string[]; done: string[]; view: View; hidden: string[]
  progress: Partial<Record<string, Progress>>; steps: string[]
  toggleSaved: (id: string) => void; toggleDone: (key: string) => void
  setDone: (keys: string[], on: boolean) => void
  setView: (view: View) => void; toggleHidden: (field: string) => void; setHidden: (hidden: string[]) => void
  setProgress: (id: string, progress?: Progress) => void; toggleStep: (id: string, key: string) => void
}
const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
const add = (list: string[], v: string) => (list.includes(v) ? list : [...list, v])

export const useStore = create<State>()(
  persist(
    (set) => ({
      saved: [], done: [], view: 'fit', hidden: [], progress: {}, steps: [],
      toggleSaved: (id) => set((s) => ({ saved: flip(s.saved, id) })),
      toggleDone: (key) => set((s) => ({ done: flip(s.done, key) })),
      setDone: (keys, on) => set((s) => ({ done: on ? keys.reduce(add, s.done) : s.done.filter((k) => !keys.includes(k)) })),
      setView: (view) => set({ view }),
      toggleHidden: (field) => set((s) => ({ hidden: flip(s.hidden, field) })),
      setHidden: (hidden) => set({ hidden }),
      // 지원을 시작한 공고는 저장 탭에서 이어서 보도록 함께 저장한다
      setProgress: (id, progress) => set((s) => ({ progress: { ...s.progress, [id]: progress }, saved: progress ? add(s.saved, id) : s.saved })),
      toggleStep: (id, key) => set((s) => ({ steps: flip(s.steps, key), saved: s.steps.includes(key) ? s.saved : add(s.saved, id) })),
    }),
    { name: 'lecturer-guide' },
  ),
)
