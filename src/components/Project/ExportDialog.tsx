import { useState } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { exportToTxt, exportToDocx, type ExportOptions } from '@/services/exportService'
import { fileSystem } from '@/services/fileSystem'
import type { ChapterNode } from '@/stores/types'

interface ExportDialogProps {
  open: boolean
  onClose: () => void
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const activeNovel = useProjectStore((state) =>
    state.openNovels.find((n) => n.path === state.activeNovelPath)
  )
  const currentChapterId = useProjectStore((state) => state.editor.currentChapterId)
  const setCurrentChapter = useProjectStore((state) => state.setCurrentChapter)
  const setEditorContent = useProjectStore((state) => state.setEditorContent)

  const [format, setFormat] = useState<'txt' | 'docx'>('txt')
  const [scope, setScope] = useState<'all' | 'current' | 'selected'>('all')
  const [selectedChapters, setSelectedChapters] = useState<string[]>([])
  const [includeTitlePage, setIncludeTitlePage] = useState(false)
  const [includeTOC, setIncludeTOC] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [progress, setProgress] = useState<{ current: number; total: number; chapter: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleExport = async () => {
    if (!activeNovel) return

    setIsExporting(true)
    setError(null)

    try {
      // Determine chapters to export
      let chaptersToExport: ChapterNode[] = []
      
      if (scope === 'current' && currentChapterId) {
        const findChapter = (nodes: ChapterNode[]): ChapterNode | null => {
          for (const node of nodes) {
            if (node.id === currentChapterId) return node
            if (node.children) {
              const found = findChapter(node.children)
              if (found) return found
            }
          }
          return null
        }
        const chapter = findChapter(activeNovel.chapters)
        if (chapter) chaptersToExport = [chapter]
      } else if (scope === 'selected') {
        // Flatten all chapters
        const flatten = (nodes: ChapterNode[]): ChapterNode[] => {
          const result: ChapterNode[] = []
          for (const node of nodes) {
            if (node.type !== 'volume') result.push(node)
            if (node.children) result.push(...flatten(node.children))
          }
          return result
        }
        const allChapters = flatten(activeNovel.chapters)
        chaptersToExport = allChapters.filter(c => selectedChapters.includes(c.id))
      } else {
        // All chapters
        const flatten = (nodes: ChapterNode[]): ChapterNode[] => {
          const result: ChapterNode[] = []
          for (const node of nodes) {
            if (node.type !== 'volume') result.push(node)
            if (node.children) result.push(...flatten(node.children))
          }
          return result
        }
        chaptersToExport = flatten(activeNovel.chapters)
      }

      if (chaptersToExport.length === 0) {
        setError('No chapters to export')
        setIsExporting(false)
        return
      }

      const options: ExportOptions = {
        format,
        chapters: scope === 'selected' ? selectedChapters : [],
        includeTitlePage,
        includeTableOfContents: includeTOC,
      }

      setProgress({ current: 0, total: chaptersToExport.length, chapter: '' })

      // Export
      let content: Uint8Array | string
      if (format === 'txt') {
        content = await exportToTxt(chaptersToExport, options, (p) => {
          setProgress({ current: p.current, total: p.total, chapter: p.currentChapter })
        })
      } else {
        content = await exportToDocx(chaptersToExport, options, (p) => {
          setProgress({ current: p.current, total: p.total, chapter: p.currentChapter })
        })
      }

      // Save file
      const defaultName = `${activeNovel.metadata.title.replace(/[^a-z0-9]/gi, '-')}.${format}`
      const result = await fileSystem.saveFileDialog({
        defaultPath: defaultName,
        filters: [
          { name: format.toUpperCase(), extensions: [format] },
        ],
      })

      if (result.canceled) {
        setIsExporting(false)
        setProgress(null)
        return
      }

      // Write file
      if (format === 'txt') {
        await fileSystem.writeFile(result.filePath, content as string)
      } else {
        // For docx, write as binary using base64 encoding
        const base64 = btoa(String.fromCharCode(...new Uint8Array(content)))
        await fileSystem.writeFileBinary(result.filePath, base64)
      }

      setIsExporting(false)
      setProgress(null)
      onClose()
    } catch (err) {
      setError(`Export failed: ${(err as Error).message}`)
      setIsExporting(false)
      setProgress(null)
    }
  }

  // Get all chapters for selection
  const allChapters = activeNovel ? (() => {
    const flatten = (nodes: ChapterNode[]): ChapterNode[] => {
      const result: ChapterNode[] = []
      for (const node of nodes) {
        if (node.type !== 'volume') result.push(node)
        if (node.children) result.push(...flatten(node.children))
      }
      return result
    }
    return flatten(activeNovel.chapters)
  })() : []

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-lg p-6 border border-border">
        <h2 className="text-xl font-semibold mb-4">导出小说</h2>

        <div className="space-y-4">
          {/* Format selection */}
          <div>
            <label className="block text-sm font-medium mb-2">格式</label>
            <div className="flex gap-2">
              <button
                onClick={() => setFormat('txt')}
                className={`flex-1 px-4 py-2 rounded-md border transition-colors ${
                  format === 'txt'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border hover:bg-accent'
                }`}
              >
                📄 TXT (纯文本)
              </button>
              <button
                onClick={() => setFormat('docx')}
                className={`flex-1 px-4 py-2 rounded-md border transition-colors ${
                  format === 'docx'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border hover:bg-accent'
                }`}
              >
                📘 DOCX (Word)
              </button>
            </div>
          </div>

          {/* Scope selection */}
          <div>
            <label className="block text-sm font-medium mb-2">导出范围</label>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'all'}
                  onChange={() => setScope('all')}
                  className="w-4 h-4"
                />
                <span className="text-sm">整部小说 ({allChapters.length} 章)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'current'}
                  onChange={() => setScope('current')}
                  className="w-4 h-4"
                  disabled={!currentChapterId}
                />
                <span className={`text-sm ${!currentChapterId ? 'text-muted-foreground' : ''}`}>
                  当前章节 {currentChapterId ? `(${useProjectStore.getState().editor.currentChapterId})` : '(未选择)'}
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="scope"
                  checked={scope === 'selected'}
                  onChange={() => setScope('selected')}
                  className="w-4 h-4"
                />
                <span className="text-sm">选定章节</span>
              </label>
            </div>
          </div>

          {/* Chapter selection */}
          {scope === 'selected' && (
            <div className="border border-border rounded-md p-3 max-h-40 overflow-auto">
              {allChapters.map((chapter) => (
                <label key={chapter.id} className="flex items-center gap-2 py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedChapters.includes(chapter.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedChapters([...selectedChapters, chapter.id])
                      } else {
                        setSelectedChapters(selectedChapters.filter(id => id !== chapter.id))
                      }
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{chapter.title}</span>
                </label>
              ))}
            </div>
          )}

          {/* Options */}
          <div className="border-t border-border pt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTitlePage}
                onChange={(e) => setIncludeTitlePage(e.target.checked)}
                className="w-4 h-4"
              />
              <span className="text-sm">包含扉页</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer mt-2">
              <input
                type="checkbox"
                checked={includeTOC}
                onChange={(e) => setIncludeTOC(e.target.checked)}
                className="w-4 h-4"
              />
              <span className="text-sm">包含目录</span>
            </label>
          </div>

          {/* Progress */}
          {progress && (
            <div className="bg-muted p-3 rounded-md">
              <div className="text-sm mb-2">
                正在导出：{progress.chapter || '准备中...'}
              </div>
              <div className="w-full bg-background rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                第 {progress.current} 章，共 {progress.total} 章
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-2 text-sm rounded-md hover:bg-accent transition-colors disabled:opacity-50"
          >
            取消
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting || !activeNovel}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {isExporting ? '导出中...' : `导出为 ${format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  )
}
