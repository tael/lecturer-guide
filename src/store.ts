import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { View } from './types'

interface State {
  saved: string[]; done: string[]; view: View; hidden: string[]
  toggleSaved: (id: string) => void; toggleDone: (key: string) => void
  setView: (view: View) => void; toggleHidden: (field: string) => void
}
const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export const useStore = create<State>()(
  persist(
    (set) => ({
      saved: [], done: [], view: 'fit', hidden: [],
      toggleSaved: (id) => set((s) => ({ saved: flip(s.saved, id) })),
      toggleDone: (key) => set((s) => ({ done: flip(s.done, key) })),
      setView: (view) => set({ view }),
      toggleHidden: (field) => set((s) => ({ hidden: flip(s.hidden, field) })),
    }),
    { name: 'lecturer-guide' },
  ),
)
