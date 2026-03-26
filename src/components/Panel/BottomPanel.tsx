import { useState, useCallback, useEffect } from 'react'
import { AIPanel } from './AIPanel'
import { TerminalPanel } from './TerminalPanel'

export function BottomPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'ai' | 'terminal'>('ai')
  const [height, setHeight] = useState(256)
  const [isResizing, setIsResizing] = useState(false)

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsResizing(true)
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
  }, [])

  const stopResizing = useCallback(() => {
    setIsResizing(false)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  const resize = useCallback((e: MouseEvent) => {
    if (!isResizing) return
    const newHeight = window.innerHeight - e.clientY
    if (newHeight >= 150 && newHeight <= 600) {
      setHeight(newHeight)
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

  if (!isOpen) return null

  return (
    <>
      {isResizing && (
        <div className="fixed inset-0 cursor-row-resize z-50" style={{ background: 'transparent' }} />
      )}
      
      <div className="border-t border-border bg-background flex flex-col" style={{ height }}>
        {/* Resize Handle */}
        <div
          className="absolute left-0 right-0 h-1 cursor-row-resize hover:bg-primary/20 transition-colors z-10"
          style={{ top: `calc(100vh - ${height}px)` }}
          onMouseDown={startResizing}
          title="拖拽调整高度"
        />
        
        {/* Tab Bar */}
        <div className="h-10 border-b flex items-center justify-between px-4 shrink-0">
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('ai')}
              className={`px-3 py-1.5 text-xs rounded ${activeTab === 'ai' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
            >
              🤖 AI
            </button>
            <button
              onClick={() => setActiveTab('terminal')}
              className={`px-3 py-1.5 text-xs rounded ${activeTab === 'terminal' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
            >
              💻 终端
            </button>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-destructive/20 text-destructive rounded">✕</button>
        </div>
        
        {/* Panel Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'ai' ? <AIPanel /> : <TerminalPanel />}
        </div>
      </div>
    </>
  )
}
