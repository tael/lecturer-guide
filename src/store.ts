import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface State { saved: string[]; done: string[]; toggleSaved: (id: string) => void; toggleDone: (key: string) => void }
const flip = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export const useStore = create<State>()(
  persist(
    (set) => ({
      saved: [], done: [],
      toggleSaved: (id) => set((s) => ({ saved: flip(s.saved, id) })),
      toggleDone: (key) => set((s) => ({ done: flip(s.done, key) })),
    }),
    { name: 'lecturer-guide' },
  ),
)
