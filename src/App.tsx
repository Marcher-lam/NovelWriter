import { AppLayout } from '@/components/Layout/AppLayout'
import { Header } from '@/components/Layout/Header'
import { Sidebar } from '@/components/Layout/Sidebar'
import { EditorPanel } from '@/components/Layout/EditorPanel'
import { BottomPanel } from '@/components/Panel/BottomPanel'
import { useState } from 'react'

function App() {
  const [showBottomPanel, setShowBottomPanel] = useState(false)

  return (
    <AppLayout
      header={<Header />}
      sidebar={<Sidebar />}
      editor={<EditorPanel />}
      footer={
        <div className="border-t border-border bg-background">
          <footer className="h-8 flex items-center justify-between px-4 text-xs text-muted-foreground">
            <span>NovelWriter v0.1.0</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowBottomPanel(!showBottomPanel)}
                className={`px-3 py-1 text-xs rounded ${showBottomPanel ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'}`}
              >
                🤖 AI
              </button>
            </div>
          </footer>
          <BottomPanel isOpen={showBottomPanel} onClose={() => setShowBottomPanel(false)} />
        </div>
      }
    />
  )
}

export default App
