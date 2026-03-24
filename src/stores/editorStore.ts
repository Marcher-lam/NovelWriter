/**
 * Editor Store
 * Manages editor state including mode switching and content synchronization
 */

import { create } from 'zustand'

export type EditorMode = 'source' | 'rich' | 'preview'

interface EditorState {
  // Content
  content: string
  currentChapterId: string | null
  
  // Mode
  mode: EditorMode
  previousMode: EditorMode | null
  
  // Selection/Cursor
  cursorPosition: { line: number; column: number } | null
  selectedText: string | null
  
  // Toolbar state
  activeFormats: string[]
  
  // Actions
  setContent: (content: string) => void
  setMode: (mode: EditorMode) => void
  toggleMode: () => void
  setCurrentChapter: (chapterId: string | null) => void
  setCursorPosition: (position: { line: number; column: number } | null) => void
  setSelectedText: (text: string | null) => void
  setActiveFormats: (formats: string[]) => void
  toggleFormat: (format: string) => void
  reset: () => void
}

export const useEditorStore = create<EditorState>((set, get) => ({
  // Initial state
  content: '',
  currentChapterId: null,
  mode: 'source',
  previousMode: null,
  cursorPosition: null,
  selectedText: null,
  activeFormats: [],
  
  setContent: (content) => set({ content }),
  
  setMode: (mode) => set((state) => ({
    mode,
    previousMode: state.mode,
  })),
  
  toggleMode: () => {
    const { mode, previousMode } = get()
    const nextMode: EditorMode = mode === 'source' ? 'rich' : mode === 'rich' ? 'preview' : 'source'
    set({ mode: nextMode, previousMode: mode })
  },
  
  setCurrentChapter: (chapterId) => set({ currentChapterId }),
  
  setCursorPosition: (position) => set({ cursorPosition: position }),
  
  setSelectedText: (text) => set({ selectedText: text }),
  
  setActiveFormats: (formats) => set({ activeFormats: formats }),
  
  toggleFormat: (format) => {
    const { activeFormats } = get()
    const newFormats = activeFormats.includes(format)
      ? activeFormats.filter(f => f !== format)
      : [...activeFormats, format]
    set({ activeFormats: newFormats })
  },
  
  reset: () => set({
    content: '',
    currentChapterId: null,
    mode: 'source',
    previousMode: null,
    cursorPosition: null,
    selectedText: null,
    activeFormats: [],
  }),
}))
