/**
 * Sortable Chapter Node
 * Wrapper for chapter tree items with drag-and-drop support
 */

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ChapterNode as ChapterNodeType } from '@/stores/types'
import { DraggableChapterTree } from './DraggableChapterTree'

interface SortableChapterNodeProps {
  node: ChapterNodeType
  depth: number
  expanded: boolean
  onToggleExpand: () => void
  onSelect: () => void
  onChapterSelect?: (node: ChapterNodeType) => void
  onContextMenu?: (e: React.MouseEvent) => void
}

export function SortableChapterNode({
  node,
  depth,
  expanded,
  onToggleExpand,
  onSelect,
  onChapterSelect,
  onContextMenu,
}: SortableChapterNodeProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: node.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  const getIndentClass = (d: number) => {
    const indents = ['pl-0', 'pl-4', 'pl-8', 'pl-12']
    return indents[Math.min(d, indents.length - 1)]
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={getIndentClass(depth)}
      onClick={(e) => {
        console.log('[SortableChapterNode] root div onClick - stopping propagation')
        e.stopPropagation()
      }}
    >
      <div
        {...attributes}
        // Don't spread listeners to the whole div - only to drag handle
        onClick={(e) => {
          console.log('[SortableChapterNode] inner div onClick triggered:', node.id, node.title)
          e.stopPropagation()
          onSelect()
        }}
        onContextMenu={onContextMenu}
        className={`flex items-center gap-1 py-1 px-2 hover:bg-accent/50 rounded cursor-pointer group ${
          isDragging ? 'bg-accent/30' : ''
        }`}
      >
        {/* Debug: show node info */}
        <span className="text-xs text-muted-foreground mr-1">[{node.type}]</span>
        
        {/* Drag handle - only this should have drag listeners */}
        <span
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-0.5 hover:bg-accent rounded opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8-8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm8-8a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 8a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" />
          </svg>
        </span>

        {/* Expand/collapse for volumes */}
        {node.type === 'volume' && (
          <button
            onClick={(e) => {
              console.log('[SortableChapterNode] Expand button clicked')
              e.stopPropagation()
              onToggleExpand()
            }}
            className="p-0.5 hover:bg-accent rounded"
          >
            <svg
              className={`w-3 h-3 transition-transform ${expanded ? 'rotate-90' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        )}
        {node.type !== 'volume' && <span className="w-3" />}

        {/* Icon */}
        <span className="text-sm">
          {node.type === 'volume' ? '📚' : node.type === 'chapter' ? '📖' : '📄'}
        </span>

        {/* Title */}
        <span className="flex-1 truncate text-sm">{node.title}</span>

        {/* Word count */}
        {node.wordCount !== undefined && (
          <span className="text-xs text-muted-foreground">{node.wordCount}</span>
        )}
      </div>

      {/* Children */}
      {node.type === 'volume' && expanded && node.children && (
        <div onClick={(e) => e.stopPropagation()}>
          <DraggableChapterTree
            nodes={node.children}
            depth={depth + 1}
            onChapterSelect={onChapterSelect || onSelect}
          />
        </div>
      )}
    </div>
  )
}
