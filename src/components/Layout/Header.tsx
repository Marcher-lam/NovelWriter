import { useState, useEffect, useRef } from 'react'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { SearchBar } from '@/components/common/SearchBar'
import { useProjectStore } from '@/stores/projectStore'
import { NewNovelDialog } from '@/components/Project/NewNovelDialog'
import { OpenNovelDialog } from '@/components/Project/OpenNovelDialog'
import { ExportDialog } from '@/components/Project/ExportDialog'
import { isBrowser } from '@/utils/environment'

export function Header() {
  const { openNovels, activeNovelPath, setActiveNovel, removeNovel } = useProjectStore()
  const [showNewNovelDialog, setShowNewNovelDialog] = useState(false)
  const [showOpenNovelDialog, setShowOpenNovelDialog] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const [showExportDialog, setShowExportDialog] = useState(false)
  const [runningInBrowser, setRunningInBrowser] = useState(false)
  const [newNovelFolderPath, setNewNovelFolderPath] = useState<string | null>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    // 检测是否在浏览器中运行（而非桌面应用）
    if (isBrowser()) {
      setRunningInBrowser(true)
    }
    
    // Listen for create-novel-in-folder event from OpenNovelDialog
    const handleCreateInFolder = (event: CustomEvent<{ folderPath: string }>) => {
      setNewNovelFolderPath(event.detail.folderPath)
      setShowNewNovelDialog(true)
    }
    
    window.addEventListener('create-novel-in-folder', handleCreateInFolder as EventListener)
    
    return () => {
      window.removeEventListener('create-novel-in-folder', handleCreateInFolder as EventListener)
    }
  }, [])

  const activeNovel = openNovels.find((n) => n.path === activeNovelPath)

  const handleCloseNovel = () => {
    if (activeNovelPath) {
      removeNovel(activeNovelPath)
    }
    setShowMenu(false)
  }

  return (
    <>
      <header className="h-12 border-b border-border flex items-center justify-between px-4 bg-background shrink-0">
        <div className="flex items-center gap-4">
          {/* App Menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 rounded hover:bg-accent transition-colors"
              title="Menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            
            {showMenu && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute top-full left-0 mt-1 w-48 bg-popover border border-border rounded-md shadow-lg z-50 py-1">
                  {runningInBrowser && (
                    <div className="px-4 py-2 text-xs text-amber-600 bg-amber-50 border-b border-border">
                      ⚠️ 浏览器模式<br/>部分功能不可用
                    </div>
                  )}
                  <button
                    onClick={() => {
                      setShowNewNovelDialog(true)
                      setShowMenu(false)
                    }}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    新建小说
                  </button>
                  <button
                    onClick={() => {
                      setShowOpenNovelDialog(true)
                      setShowMenu(false)
                    }}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
                    </svg>
                    打开小说
                  </button>
                  <button
                    onClick={() => {
                      setShowExportDialog(true)
                      setShowMenu(false)
                    }}
                    className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    导出小说
                  </button>
                  {activeNovel && (
                    <>
                      <div className="border-t border-border my-1" />
                      <button
                        onClick={handleCloseNovel}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors text-destructive"
                      >
                        关闭当前小说
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          <h1 className="text-lg font-semibold">
            {activeNovel?.metadata.title || 'NovelWriter 小说写作'}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <SearchBar />
          <div className="text-sm text-muted-foreground truncate max-w-md">
            {activeNovel ? (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                正在写作：{activeNovel.metadata.title}
              </span>
            ) : (
              '未打开小说'
            )}
          </div>
          <ThemeToggle />
        </div>
      </header>

      <NewNovelDialog
        open={showNewNovelDialog}
        onClose={() => {
          setNewNovelFolderPath(null)
          setShowNewNovelDialog(false)
        }}
        initialFolder={newNovelFolderPath}
      />
      <OpenNovelDialog 
        open={showOpenNovelDialog} 
        onClose={() => setShowOpenNovelDialog(false)} 
      />
      <ExportDialog 
        open={showExportDialog} 
        onClose={() => setShowExportDialog(false)} 
      />
    </>
  )
}
