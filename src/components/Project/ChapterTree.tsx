import { useState } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import type { ChapterNode } from '@/stores/types'
import { fileSystem } from '@/services/fileSystem'
import { createChapter, createVolume } from '@/services/novelService'

interface ChapterTreeProps {
  nodes: ChapterNode[]
  depth?: number
  onChapterSelect: (node: ChapterNode) => void
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  node: ChapterNode | null
  type: 'volume' | 'chapter' | 'section' | 'root'
}

/**
 * Simple path join function (cross-platform)
 */
function joinPath(...parts: string[]): string {
  return parts
    .filter(p => p && p !== '.')
    .map((p, i) => {
      if (i === 0) return p
      return p.startsWith('/') ? p : '/' + p
    })
    .join('')
    .replace(/\/+/g, '/')
}

export function ChapterTree({ nodes, depth = 0, onChapterSelect }: ChapterTreeProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(
    nodes.reduce((acc, node) => ({ ...acc, [node.id]: node.expanded ?? true }), {})
  )
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    node: null,
    type: 'root',
  })
  const [newItemPrompt, setNewItemPrompt] = useState<{
    parentId: string | null
    type: 'volume' | 'chapter' | 'section'
  } | null>(null)
  const [newItemName, setNewItemName] = useState('')

  const activeNovelPath = useProjectStore((state) => state.activeNovelPath)
  const updateNovel = useProjectStore((state) => state.updateNovel)
  const setCurrentChapter = useProjectStore((state) => state.setCurrentChapter)
  const setEditorContent = useProjectStore((state) => state.setEditorContent)

  const toggleExpand = (nodeId: string) => {
    setExpanded((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }))
  }

  const handleContextMenu = (e: React.MouseEvent, node: ChapterNode | null, type: ContextMenuState['type']) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      node,
      type,
    })
  }

  const closeContextMenu = () => {
    setContextMenu((prev) => ({ ...prev, visible: false }))
  }

  const startNewItem = (parentId: string | null, type: 'volume' | 'chapter' | 'section') => {
    closeContextMenu()
    setNewItemPrompt({ parentId, type })
    setNewItemName('')
  }

  const confirmNewItem = async () => {
    if (!newItemPrompt || !activeNovelPath || !newItemName.trim()) return

    const { parentId, type } = newItemPrompt
    const safeName = newItemName.trim().replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '-').toLowerCase()

    if (type === 'volume') {
      const volumeName = `${Date.now().toString().slice(-2)}-${safeName}`
      const volumePath = joinPath(activeNovelPath, volumeName)
      await createVolume(activeNovelPath, volumeName)

      // Reload novel to reflect changes
      const { loadNovel } = await import('@/services/novelService')
      const updatedNovel = await loadNovel(activeNovelPath)
      if (updatedNovel) {
        updateNovel(activeNovelPath, { chapters: updatedNovel.chapters })
      }
    } else if (type === 'chapter' || type === 'section') {
      const parentPath = parentId
        ? (nodes.find(n => n.id === parentId)?.filePath || activeNovelPath)
        : activeNovelPath

      const chapterNum = Date.now().toString().slice(-2)
      const chapterName = `${chapterNum}-${safeName}.md`
      const chapterPath = joinPath(parentPath, chapterName)

      await createChapter(activeNovelPath, chapterPath, newItemName.trim())

      // Reload novel
      const { loadNovel } = await import('@/services/novelService')
      const updatedNovel = await loadNovel(activeNovelPath)
      if (updatedNovel) {
        updateNovel(activeNovelPath, { chapters: updatedNovel.chapters })
      }
    }

    setNewItemPrompt(null)
    setNewItemName('')
  }

  const handleDelete = async () => {
    if (!contextMenu.node || !activeNovelPath) return

    const confirmed = confirm(`确定要删除"${contextMenu.node.title}"吗？此操作无法撤销。`)
    if (!confirmed) return

    // Delete file or folder
    if (contextMenu.node.type === 'volume') {
      // Would need recursive delete - simplified for now
      alert('删除卷功能暂未实现')
    } else {
      await fileSystem.unlink(contextMenu.node.filePath)

      // Reload novel
      const { loadNovel } = await import('@/services/novelService')
      const updatedNovel = await loadNovel(activeNovelPath)
      if (updatedNovel) {
        updateNovel(activeNovelPath, { chapters: updatedNovel.chapters })
      }
    }

    closeContextMenu()
  }

  const handleSelectChapter = async (node: ChapterNode) => {
    if (node.type === 'volume') {
      toggleExpand(node.id)
      return
    }

    // Load chapter content
    const result = await fileSystem.readFile(node.filePath)
    if (result.success && result.content) {
      setCurrentChapter(node.id)
      setEditorContent(result.content)
      onChapterSelect(node)
    }
  }

  const getIndentClass = (d: number) => {
    const indents = ['pl-0', 'pl-4', 'pl-8', 'pl-12']
    return indents[Math.min(d, indents.length - 1)]
  }

  return (
    <>
      <div className="text-xs">
        {nodes.map((node) => (
          <div key={node.id}>
            <div
              className={`flex items-center gap-1 py-1 px-2 hover:bg-accent/50 rounded cursor-pointer group ${getIndentClass(depth)}`}
              onClick={() => handleSelectChapter(node)}
              onContextMenu={(e) => handleContextMenu(e, node, node.type)}
            >
              {node.type === 'volume' && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleExpand(node.id)
                  }}
                  className="p-0.5 hover:bg-accent rounded"
                >
                  <svg
                    className={`w-3 h-3 transition-transform ${expanded[node.id] ? 'rotate-90' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              )}
              {node.type !== 'volume' && <span className="w-3" />}
              
              <span className="text-sm">
                {node.type === 'volume' ? '📚' : node.type === 'chapter' ? '📖' : '📄'}
              </span>
              
              <span className="flex-1 truncate text-sm">{node.title}</span>
              
              {node.wordCount !== undefined && (
                <span className="text-xs text-muted-foreground">{node.wordCount}</span>
              )}
            </div>
            
            {node.type === 'volume' && expanded[node.id] && node.children && (
              <ChapterTree
                nodes={node.children}
                depth={depth + 1}
                onChapterSelect={onChapterSelect}
              />
            )}
          </div>
        ))}
        
        {nodes.length === 0 && (
          <div className="text-center py-4 text-xs text-muted-foreground">
            还没有章节，右键添加
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu.visible && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeContextMenu} />
          <div
            className="absolute bg-popover border border-border rounded-md shadow-lg z-50 py-1 min-w-[160px]"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            {contextMenu.type === 'root' && (
              <button
                onClick={() => startNewItem(null, 'volume')}
                className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                新建卷
              </button>
            )}

            {contextMenu.type === 'volume' && (
              <>
                <button
                  onClick={() => startNewItem(contextMenu.node?.id || null, 'chapter')}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  新建章节
                </button>
                <button
                  onClick={() => startNewItem(contextMenu.node?.id || null, 'volume')}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                >
                  在此新建卷
                </button>
                <div className="border-t border-border my-1" />
                <button
                  onClick={handleDelete}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors text-destructive"
                >
                  删除卷
                </button>
              </>
            )}

            {(contextMenu.type === 'chapter' || contextMenu.type === 'section') && (
              <>
                <button
                  onClick={() => startNewItem(contextMenu.node?.id || null, 'section')}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                >
                  新建小节
                </button>
                <div className="border-t border-border my-1" />
                <button
                  onClick={handleDelete}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors text-destructive"
                >
                  删除
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* New Item Prompt */}
      {newItemPrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg shadow-xl w-full max-w-sm p-4 border border-border">
            <h3 className="text-sm font-medium mb-3">
              新建{newItemPrompt.type === 'volume' ? '卷' : newItemPrompt.type === 'chapter' ? '章节' : '小节'}
            </h3>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmNewItem()
                if (e.key === 'Escape') setNewItemPrompt(null)
              }}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
              placeholder={`输入${newItemPrompt.type === 'volume' ? '卷' : newItemPrompt.type === 'chapter' ? '章节' : '小节'}名称...`}
              autoFocus
            />
            <div className="flex justify-end gap-2 mt-3">
              <button
                onClick={() => setNewItemPrompt(null)}
                className="px-3 py-1.5 text-sm rounded hover:bg-accent transition-colors"
              >
                取消
              </button>
              <button
                onClick={confirmNewItem}
                disabled={!newItemName.trim()}
                className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
