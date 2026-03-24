import { create } from 'zustand'
import type { NovelProject, EditorState } from './types'

interface ChapterRef {
  chapterId: string | null
  filePath: string | null
}

interface AIConfig {
  apiKey: string
  baseUrl: string
  model: string
  temperature: number
  maxTokens: number
}

interface ProjectStore {
  // Novel management
  openNovels: NovelProject[]
  activeNovelPath: string | null

  // Editor state
  editor: EditorState

  // Current chapter reference
  currentChapter: ChapterRef

  // AI config (shared with AIPanel)
  aiConfig: AIConfig

  // Actions
  addNovel: (novel: NovelProject) => void
  removeNovel: (path: string) => void
  setActiveNovel: (path: string) => void
  updateNovel: (path: string, updates: Partial<NovelProject>) => void

  // Editor actions
  setCurrentChapter: (chapterId: string | null, filePath?: string | null) => void
  setEditorContent: (content: string) => void
  markEditorDirty: (isDirty: boolean) => void
  setSaveStatus: (status: EditorState['saveStatus']) => void
  resetEditor: () => void

  // AI config actions
  setAIConfig: (config: AIConfig) => void
}

export const useProjectStore = create<ProjectStore>((set) => ({
  // Initial state
  openNovels: [],
  activeNovelPath: null,
  currentChapter: { chapterId: null, filePath: null },
  aiConfig: {
    apiKey: '',
    baseUrl: 'http://localhost:1234',
    model: 'qwen3-0.6b',
    temperature: 0.7,
    maxTokens: 50,
  },
  editor: {
    currentChapterId: null,
    content: '',
    isDirty: false,
    lastSavedAt: null,
    saveStatus: 'idle',
  },

  // Novel management actions
  addNovel: (novel) =>
    set((state) => ({
      openNovels: [...state.openNovels, novel],
      activeNovelPath: novel.path,
    })),

  removeNovel: (path) =>
    set((state) => ({
      openNovels: state.openNovels.filter((n) => n.path !== path),
      activeNovelPath: state.activeNovelPath === path ? null : state.activeNovelPath,
    })),

  setActiveNovel: (path) => set({ activeNovelPath: path }),

  updateNovel: (path, updates) =>
    set((state) => ({
      openNovels: state.openNovels.map((n) =>
        n.path === path ? { ...n, ...updates } : n
      ),
    })),

  // AI config actions
  setAIConfig: (config) => set({ aiConfig: config }),

  // Editor actions
  setCurrentChapter: (chapterId, filePath = null) =>
    set((state) => ({
      currentChapter: { chapterId, filePath },
      editor: { ...state.editor, currentChapterId: chapterId },
    })),

  setEditorContent: (content) =>
    set((state) => ({
      editor: { ...state.editor, content, isDirty: true },
    })),

  markEditorDirty: (isDirty) =>
    set((state) => ({
      editor: { ...state.editor, isDirty },
    })),

  setSaveStatus: (status) =>
    set((state) => ({
      editor: {
        ...state.editor,
        saveStatus: status,
        lastSavedAt: status === 'saved' ? new Date() : state.editor.lastSavedAt,
      },
    })),

  resetEditor: () =>
    set({
      editor: {
        currentChapterId: null,
        content: '',
        isDirty: false,
        lastSavedAt: null,
        saveStatus: 'idle',
      },
    }),
}))
