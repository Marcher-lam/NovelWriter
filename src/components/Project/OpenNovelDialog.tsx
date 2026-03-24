import { useState } from 'react'
import { fileSystem } from '@/services/fileSystem'
import { loadNovel, loadFileAsNovel, loadFolderAsNovel, createEmptyNovelProject } from '@/services/novelService'
import { useProjectStore } from '@/stores/projectStore'

interface OpenNovelDialogProps {
  open: boolean
  onClose: () => void
}

export function OpenNovelDialog({ open, onClose }: OpenNovelDialogProps) {
  const [isOpening, setIsOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addNovel = useProjectStore((state: { addNovel: (novel: any) => void }) => state.addNovel)

  const handleSelectFolder = async () => {
    console.log('[OpenNovelDialog] Opening folder dialog...')
    try {
      const result = await fileSystem.openFileDialog()
      console.log('[OpenNovelDialog] Dialog result:', result)

      if (!result.canceled && result.file_paths && result.file_paths.length > 0) {
        const selectedPath = result.file_paths[0]
        console.log('[OpenNovelDialog] Selected path:', selectedPath)
        await openPath(selectedPath)
      } else {
        console.log('[OpenNovelDialog] Dialog canceled')
      }
    } catch (error) {
      console.error('[OpenNovelDialog] Error:', error)
      setError(`打开对话框失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const handleSelectFile = async () => {
    console.log('[OpenNovelDialog] Opening file dialog...')
    try {
      const result = await fileSystem.openFilesDialog()
      console.log('[OpenNovelDialog] File dialog result:', result)

      if (!result.canceled && result.file_paths && result.file_paths.length > 0) {
        const selectedPath = result.file_paths[0]
        console.log('[OpenNovelDialog] Selected file:', selectedPath)
        await openPath(selectedPath)
      } else {
        console.log('[OpenNovelDialog] Dialog canceled')
      }
    } catch (error) {
      console.error('[OpenNovelDialog] Error:', error)
      setError(`打开对话框失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const openPath = async (path: string) => {
    setIsOpening(true)
    setError(null)

    try {
      // Check if it's a file or folder
      const isFile = path.includes('.') && !path.endsWith('/')
      const fileExt = path.split('.').pop()?.toLowerCase()

      if (isFile && ['txt', 'md', 'docx'].includes(fileExt || '')) {
        // Open as single file
        const novel = await loadFileAsNovel(path)
        if (novel) {
          const store = useProjectStore.getState()
          if (store.openNovels.some((n: any) => n.path === path)) {
            useProjectStore.getState().setActiveNovel(path)
            handleClose()
            return
          }
          addNovel(novel)
          handleClose()
        } else {
          setError('无法读取文件')
        }
      } else {
        // Open as folder - try to load as novel project first
        const novel = await loadNovel(path)

        if (novel) {
          // Has novel.yaml, open as standard novel project
          const store = useProjectStore.getState()
          if (store.openNovels.some((n: any) => n.path === path)) {
            useProjectStore.getState().setActiveNovel(path)
            handleClose()
            return
          }
          addNovel(novel)
          handleClose()
        } else {
          // No novel.yaml - open folder directly like VSCode (simple mode)
          const simpleNovel = await loadFolderAsNovel(path)
          if (simpleNovel && simpleNovel.chapters.length > 0) {
            // Found txt/md files in folder
            const store = useProjectStore.getState()
            if (store.openNovels.some((n: any) => n.path === path)) {
              useProjectStore.getState().setActiveNovel(path)
              handleClose()
              return
            }
            addNovel(simpleNovel)
            handleClose()
          } else {
            // Empty folder - open anyway with empty project
            const emptyNovel = await createEmptyNovelProject(path)
            const store = useProjectStore.getState()
            if (store.openNovels.some((n: any) => n.path === path)) {
              useProjectStore.getState().setActiveNovel(path)
              handleClose()
              return
            }
            addNovel(emptyNovel)
            handleClose()
          }
        }
      }
    } catch (err) {
      setError(`错误：${(err as Error).message}`)
    } finally {
      setIsOpening(false)
    }
  }

  const handleClose = () => {
    setError(null)
    onClose()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-lg p-6 border border-border">
        <h2 className="text-xl font-semibold mb-4">打开</h2>

        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            选择要打开的文件或文件夹：
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>文件夹 - 像 VSCode 一样直接打开</li>
              <li>.txt 文件 - 文本文件</li>
              <li>.md 文件 - Markdown 文件</li>
              <li>.docx 文件 - Word 文档</li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleSelectFolder}
              disabled={isOpening}
              className="px-4 py-3 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z"
                />
              </svg>
              选择文件夹
            </button>

            <button
              onClick={handleSelectFile}
              disabled={isOpening}
              className="px-4 py-3 bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              选择文件
            </button>
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">{error}</div>
          )}
        </div>

        <div className="flex justify-end mt-6">
          <button
            onClick={handleClose}
            disabled={isOpening}
            className="px-4 py-2 text-sm rounded-md hover:bg-accent transition-colors"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  )
}
