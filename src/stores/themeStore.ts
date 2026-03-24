import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark' | 'system'

interface ThemeState {
  mode: ThemeMode
  isDark: boolean
  setMode: (mode: ThemeMode) => void
  toggle: () => void
  updateFromSystem: () => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: 'system',
      isDark: false,

      setMode: (mode: ThemeMode) => {
        set({ mode })
        get().updateFromSystem()
      },

      toggle: () => {
        const newIsDark = !get().isDark
        set({ isDark: newIsDark, mode: newIsDark ? 'dark' : 'light' })
        document.documentElement.classList.toggle('dark', newIsDark)
      },

      updateFromSystem: () => {
        const { mode } = get()
        if (mode === 'system') {
          const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
          set({ isDark })
          document.documentElement.classList.toggle('dark', isDark)
        } else {
          const isDark = mode === 'dark'
          set({ isDark })
          document.documentElement.classList.toggle('dark', isDark)
        }
      },
    }),
    {
      name: 'novel-writer-theme',
    }
  )
)
