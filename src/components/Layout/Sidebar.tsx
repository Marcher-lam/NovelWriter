import { useState, useEffect, useCallback } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { DraggableChapterTree } from '@/components/Project/DraggableChapterTree'
import type { ChapterNode } from '@/stores/types'
import { loadNovel, loadFolderAsNovel } from '@/services/novelService'
import { fileSystem } from '@/services/fileSystem'

export function Sidebar() {
  const { openNovels, activeNovelPath, setActiveNovel, removeNovel, setCurrentChapter, setEditorContent, updateNovel } = useProjectStore()
  const [sidebarWidth, setSidebarWidth] = useState(256) // w-64 = 256px
  const [isResizing, setIsResizing] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const activeNovel = openNovels.find((n) => n.path === activeNovelPath)

  const handleChapterSelect = async (node: ChapterNode) => {
    console.log('[Sidebar] handleChapterSelect called with:', node)
    
    if (node.type === 'volume') {
      console.log('[Sidebar] Skipping volume node')
      return
    }

    try {
      console.log('[Sidebar] Reading file:', node.filePath)
      // Load chapter content
      const result = await fileSystem.readFile(node.filePath)
      console.log('[Sidebar] Read result:', result)
      if (result.success && result.content !== undefined) {
        console.log('[Sidebar] Setting chapter:', node.id, node.filePath)
        setCurrentChapter(node.id, node.filePath)
        setEditorContent(result.content)
        console.log('[Sidebar] Chapter loaded successfully')
      } else {
        console.error('[Sidebar] Failed to load chapter:', result.error)
        alert(`加载失败：${result.error || '未知错误'}`)
      }
    } catch (error) {
      console.error('[Sidebar] Error loading chapter:', error)
      alert(`加载失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const handleRefresh = useCallback(async () => {
    if (!activeNovelPath) return

    setIsRefreshing(true)
    try {
      // Try to load as standard novel first
      let updatedNovel = await loadNovel(activeNovelPath)
      
      // If no novel.yaml, load as folder
      if (!updatedNovel) {
        updatedNovel = await loadFolderAsNovel(activeNovelPath)
      }

      if (updatedNovel) {
        updateNovel(activeNovelPath, { chapters: updatedNovel.chapters, metadata: updatedNovel.metadata })
      } else {
        alert('刷新失败：无法读取目录')
      }
    } catch (error) {
      console.error('[Sidebar] Refresh error:', error)
      alert(`刷新失败：${error instanceof Error ? error.message : String(error)}`)
    } finally {
      setIsRefreshing(false)
    }
  }, [activeNovelPath, updateNovel])

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsResizing(true)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const stopResizing = useCallback(() => {
    setIsResizing(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  const resize = useCallback((e: MouseEvent) => {
    if (!isResizing) return
    const newWidth = e.clientX
    if (newWidth >= 150 && newWidth <= 600) {
      setSidebarWidth(newWidth)
    }
  }, [isResizing])

  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', resize)
      window.addEventListener('mouseup', stopResizing)
      return () => {
        window.removeEventListener('mousemove', resize)
        window.removeEventListener('mouseup', stopResizing)
      }
    }
  }, [isResizing, resize, stopResizing])

  return (
    <>
      <aside
        className="border-r border-border bg-muted/30 flex flex-col shrink-0 relative"
        style={{ width: sidebarWidth }}
      >
        {/* Resize handle */}
        <div
          className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/20 transition-colors z-10"
          onMouseDown={startResizing}
          title="拖拽调整宽度"
        />

        {/* Novel tabs */}
        <div className="border-b border-border p-2">
          <div className="flex items-center justify-between mb-2">
            <div className="flex gap-1 overflow-x-auto flex-1 pb-1">
              {openNovels.map((novel) => (
                <button
                  key={novel.path}
                  onClick={() => setActiveNovel(novel.path)}
                  className={`px-2 py-1 text-xs rounded whitespace-nowrap transition-colors flex items-center gap-1 ${
                    novel.path === activeNovelPath
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-accent'
                  }`}
                  title={novel.metadata.title}
                >
                  <span>{novel.metadata.icon || '📖'}</span>
                  <span className="max-w-[100px] truncate">
                    {novel.metadata.title.slice(0, 8)}
                    {novel.metadata.title.length > 8 ? '...' : ''}
                  </span>
                </button>
              ))}
              {openNovels.length === 0 && (
                <span className="text-xs text-muted-foreground">未打开小说</span>
              )}
            </div>
          </div>

          {/* Novel actions */}
          <div className="flex gap-1">
            {activeNovel && (
              <>
                <button
                  onClick={handleRefresh}
                  disabled={isRefreshing}
                  className="flex-1 px-2 py-1 text-xs rounded hover:bg-accent transition-colors flex items-center justify-center gap-1"
                  title="刷新目录"
                >
                  <svg className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  刷新
                </button>
                <button
                  onClick={() => removeNovel(activeNovelPath!)}
                  className="px-2 py-1 text-xs rounded hover:bg-destructive/20 text-destructive transition-colors"
                  title="关闭小说"
                >
                  ✕
                </button>
              </>
            )}
          </div>
        </div>

        {/* Chapter tree with drag-and-drop */}
        <div className="flex-1 overflow-auto p-2">
          {activeNovel ? (
            <DraggableChapterTree
              nodes={activeNovel.chapters}
              novelPath={activeNovel.path}
              onChapterSelect={handleChapterSelect}
            />
          ) : (
            <div className="text-xs text-muted-foreground text-center mt-8 px-4">
              <p className="mb-2">未打开小说</p>
              <p className="text-[10px]">
                点击菜单按钮 (☰) 创建或打开小说
              </p>
            </div>
          )}
        </div>

        {/* Sidebar footer */}
        <div className="border-t border-border p-2 text-xs text-muted-foreground">
          {activeNovel ? (
            <div className="flex justify-between">
              <span>{activeNovel.chapters.length} 章</span>
              <span>📝</span>
            </div>
          ) : (
            <span>准备开始写作</span>
          )}
        </div>
      </aside>

      {/* Resizing overlay */}
      {isResizing && (
        <div
          className="fixed inset-0 cursor-col-resize z-50"
          style={{ background: 'transparent' }}
        />
      )}
    </>
  )
}
