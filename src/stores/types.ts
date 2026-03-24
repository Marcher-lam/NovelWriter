/**
 * Novel Metadata Schema
 */

export interface NovelMetadata {
  title: string
  author: string
  description?: string
  createdAt: string
  modifiedAt: string
  icon?: string
  tags?: string[]
}

export interface ChapterNode {
  id: string
  title: string
  filePath: string
  type: 'volume' | 'chapter' | 'section'
  children?: ChapterNode[]
  expanded?: boolean
  wordCount?: number
}

export interface NovelProject {
  path: string
  metadata: NovelMetadata
  chapters: ChapterNode[]
}

export interface EditorState {
  currentChapterId: string | null
  content: string
  isDirty: boolean
  lastSavedAt: Date | null
  saveStatus: 'idle' | 'saving' | 'saved' | 'error'
}

export interface ProjectState {
  openNovels: NovelProject[]
  activeNovelPath: string | null
  isLoading: boolean
  error: string | null
}
