/**
 * Draggable Chapter Tree
 * Chapter tree with drag-and-drop reordering support
 */

import { useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import type { ChapterNode } from '@/stores/types'
import { SortableChapterNode } from './SortableChapterNode'
import { useProjectStore } from '@/stores/projectStore'
import { fileSystem } from '@/services/fileSystem'
import { createChapter, createVolume, loadNovel } from '@/services/novelService'
import { joinPath, basename } from '@/services/novelService'

interface DraggableChapterTreeProps {
  nodes: ChapterNode[]
  depth?: number
  onChapterSelect: (node: ChapterNode) => void
  novelPath?: string
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  targetNode: ChapterNode | null
  targetType: 'volume' | 'chapter' | 'root'
}

export function DraggableChapterTree({
  nodes,
  depth = 0,
  onChapterSelect,
  novelPath,
}: DraggableChapterTreeProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>(
    nodes.reduce((acc, node) => ({ ...acc, [node.id]: node.expanded ?? true }), {})
  )
  const activeNovelPath = useProjectStore((state) => state.activeNovelPath)
  const updateNovel = useProjectStore((state) => state.updateNovel)
  const setCurrentChapter = useProjectStore((state) => state.setCurrentChapter)
  const setEditorContent = useProjectStore((state) => state.setEditorContent)

  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    targetNode: null,
    targetType: 'root',
  })

  const [newItemPrompt, setNewItemPrompt] = useState<{
    parentId: string | null
    type: 'volume' | 'chapter'
    targetPath: string
  } | null>(null)

  const [newItemName, setNewItemName] = useState('')

  const path = novelPath || activeNovelPath

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const toggleExpand = useCallback((nodeId: string) => {
    setExpanded((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }))
  }, [])

  const findNode = useCallback((items: ChapterNode[], id: string): ChapterNode | null => {
    for (const item of items) {
      if (item.id === id) return item
      if (item.children) {
        const found = findNode(item.children, id)
        if (found) return found
      }
    }
    return null
  }, [])

  const handleContextMenu = useCallback((e: React.MouseEvent, node: ChapterNode | null, targetType: 'volume' | 'chapter' | 'root') => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      targetNode: node,
      targetType,
    })
  }, [])

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(prev => ({ ...prev, visible: false }))
  }, [])

  const handleNewVolume = useCallback((parentId: string | null, targetPath: string) => {
    setNewItemPrompt({ parentId, type: 'volume', targetPath })
    setNewItemName('')
  }, [])

  const handleNewChapter = useCallback((parentId: string | null, targetPath: string) => {
    setNewItemPrompt({ parentId, type: 'chapter', targetPath })
    setNewItemName('')
  }, [])

  const confirmNewItem = useCallback(async () => {
    if (!newItemPrompt || !path || !newItemName.trim()) return

    const { type, targetPath } = newItemPrompt
    const safeName = newItemName.trim().replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '-').toLowerCase()

    if (type === 'volume') {
      const volumeName = `${Date.now().toString().slice(-2)}-${safeName}`
      await createVolume(targetPath, volumeName)
    } else {
      const chapterNum = Date.now().toString().slice(-2)
      const chapterName = `${chapterNum}-${safeName}.md`
      const chapterPath = joinPath(targetPath, chapterName)
      await createChapter(path, chapterPath, newItemName.trim())
    }

    // Reload novel to reflect changes
    const updatedNovel = await loadNovel(path)
    if (updatedNovel) {
      updateNovel(path, { chapters: updatedNovel.chapters })
    }

    setNewItemPrompt(null)
    setNewItemName('')
    handleCloseContextMenu()
  }, [newItemPrompt, path, newItemName, updateNovel, handleCloseContextMenu])

  const handleDelete = useCallback(async (node: ChapterNode) => {
    if (!path) {
      alert('错误：没有活动的小说路径')
      return
    }

    console.log('[handleDelete] node:', node)
    console.log('[handleDelete] filePath:', node.filePath)
    console.log('[handleDelete] type:', node.type)

    const confirmed = confirm(`确定要删除"${node.title}"吗？\n\n此操作无法撤销。`)

    if (!confirmed) return

    try {
      if (node.type === 'volume') {
        // Delete folder
        console.log('[handleDelete] Calling rmdir:', node.filePath)
        const result = await fileSystem.rmdir(node.filePath)
        console.log('[handleDelete] rmdir result:', result)
        if (!result.success) {
          alert(`删除失败：${result.error}`)
          return
        }
      } else {
        // Delete file
        console.log('[handleDelete] Calling unlink:', node.filePath)
        const result = await fileSystem.unlink(node.filePath)
        console.log('[handleDelete] unlink result:', result)
        if (!result.success) {
          alert(`删除失败：${result.error}`)
          return
        }
      }

      // Reload novel to reflect changes
      console.log('[handleDelete] Reloading novel:', path)
      const updatedNovel = await loadNovel(path)
      console.log('[handleDelete] Updated novel:', updatedNovel)
      if (updatedNovel) {
        updateNovel(path, { chapters: updatedNovel.chapters })
      }

      handleCloseContextMenu()
    } catch (error) {
      console.error('[handleDelete] Error:', error)
      alert(`删除失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }, [path, updateNovel, handleCloseContextMenu])

  const handleDragStart = useCallback((event: DragStartEvent) => {
    console.log('[DraggableChapterTree] handleDragStart:', event.active.id)
    setActiveId(event.active.id as string)
  }, [])

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    if (activeId === overId) return

    const activeNode = findNode(nodes, activeId)
    const overNode = findNode(nodes, overId)

    if (!activeNode || !overNode) return

    // Prevent dragging volumes into chapters
    if (activeNode.type === 'volume' && overNode.type !== 'volume') return
  }, [nodes, findNode])

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over || !activeNovelPath) return

    const activeId = active.id as string
    const overId = over.id as string

    if (activeId === overId) return

    const activeNode = findNode(nodes, activeId)
    const overNode = findNode(nodes, overId)

    if (!activeNode || !overNode) return

    // For now, we'll just reorder within the same parent
    // More complex reordering would need file system operations
    const newNodes = reorderNodes(nodes, activeId, overId)
    
    if (newNodes) {
      updateNovel(activeNovelPath, { chapters: newNodes })
      
      // Update file system order if needed
      // This would involve renaming files to maintain order
    }
  }, [nodes, activeNovelPath, findNode, updateNovel])

  const getIndentClass = (d: number) => {
    const indents = ['pl-0', 'pl-4', 'pl-8', 'pl-12']
    return indents[Math.min(d, indents.length - 1)]
  }

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="text-xs" onContextMenu={(e) => handleContextMenu(e, null, 'root')}>
          {nodes.map((node) => {
            // Create a stable reference for the click handler
            const handleSelect = () => {
              console.log('[DraggableChapterTree] handleSelect called for:', node.id, node.type)
              onChapterSelect(node)
            }

            return (
              <div key={node.id}>
                <SortableChapterNode
                  node={node}
                  depth={depth}
                  expanded={expanded[node.id] ?? false}
                  onToggleExpand={() => toggleExpand(node.id)}
                  onSelect={handleSelect}
                  onChapterSelect={onChapterSelect}
                  onContextMenu={(e) => {
                    e.stopPropagation()
                    handleContextMenu(e, node, node.type === 'volume' ? 'volume' : 'chapter')
                  }}
                />

                {node.type === 'volume' && (expanded[node.id] ?? false) && node.children && (
                  <DraggableChapterTree
                    nodes={node.children}
                    depth={depth + 1}
                    onChapterSelect={onChapterSelect}
                    novelPath={path || undefined}
                  />
                )}
              </div>
            )
          })}

          {nodes.length === 0 && (
            <div
              className="text-center py-4 text-xs text-muted-foreground cursor-pointer hover:text-foreground"
              onContextMenu={(e) => handleContextMenu(e, null, 'root')}
            >
              右键添加文件夹或文件
            </div>
          )}
        </div>

        <DragOverlay>
          {activeId ? (
            <div className="opacity-50 bg-accent rounded p-2">
              {findNode(nodes, activeId)?.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Context Menu */}
      {contextMenu.visible && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={handleCloseContextMenu}
          />
          <div
            className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 min-w-[160px]"
            style={{
              left: Math.min(contextMenu.x, window.innerWidth - 180),
              top: Math.min(contextMenu.y, window.innerHeight - 150),
            }}
          >
            {/* Show "New Folder" for root or volume nodes */}
            {(contextMenu.targetType === 'root' || contextMenu.targetType === 'volume') && (
              <button
                onClick={() => handleNewVolume(
                  contextMenu.targetNode?.id || null,
                  contextMenu.targetNode?.filePath || path || ''
                )}
                className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
              >
                <span>📁</span> 新建子文件夹
              </button>
            )}

            {/* Show "New Chapter" for all targets */}
            <button
              onClick={() => handleNewChapter(
                contextMenu.targetNode?.id || null,
                contextMenu.targetType === 'volume'
                  ? (contextMenu.targetNode?.filePath || path || '')
                  : (path || '')
              )}
              className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
            >
              <span>📄</span> 新建文件
            </button>

            {/* Show divider and Delete for file/volume nodes */}
            {contextMenu.targetNode && (
              <>
                <div className="border-t border-border my-1" />
                <button
                  onClick={() => handleDelete(contextMenu.targetNode)}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-destructive/20 text-destructive transition-colors flex items-center gap-2"
                >
                  <span>🗑️</span> 删除{contextMenu.targetNode.type === 'volume' ? '文件夹' : '文件'}
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* New Item Prompt */}
      {newItemPrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg shadow-xl w-full max-w-sm p-6 border border-border">
            <h3 className="text-lg font-semibold mb-4">
              {newItemPrompt.type === 'volume' ? '新建子文件夹' : '新建文件'}
            </h3>

            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring mb-4"
              placeholder={newItemPrompt.type === 'volume' ? '文件夹名' : '文件名'}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') confirmNewItem()
                if (e.key === 'Escape') {
                  setNewItemPrompt(null)
                  setNewItemName('')
                }
              }}
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setNewItemPrompt(null)
                  setNewItemName('')
                }}
                className="px-4 py-2 text-sm rounded-md hover:bg-accent transition-colors"
              >
                取消
              </button>
              <button
                onClick={confirmNewItem}
                disabled={!newItemName.trim()}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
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

/**
 * Reorder nodes in the tree
 */
function reorderNodes(
  nodes: ChapterNode[],
  activeId: string,
  overId: string
): ChapterNode[] | null {
  // Find active and over indices
  const activeIndex = nodes.findIndex((n) => n.id === activeId)
  const overIndex = nodes.findIndex((n) => n.id === overId)

  if (activeIndex === -1 || overIndex === -1) return null

  // Check if both nodes are at the same level (same parent)
  const newNodes = arrayMove(nodes, activeIndex, overIndex)
  return newNodes
}
