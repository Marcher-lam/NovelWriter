import { useState } from 'react'
import { AIPanel } from './AIPanel'
import { TerminalPanel } from './TerminalPanel'

export function BottomPanel({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'ai' | 'terminal'>('ai')

  if (!isOpen) return null

  return (
    <div className="border-t border-border bg-background flex flex-col h-64">
      <div className="h-10 border-b flex items-center justify-between px-4">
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
      <div className="flex-1 overflow-auto bg-muted/20">
        {activeTab === 'ai' ? <AIPanel /> : <TerminalPanel />}
      </div>
    </div>
  )
}
