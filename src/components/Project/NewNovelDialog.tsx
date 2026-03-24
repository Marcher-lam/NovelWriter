import { useState, useEffect } from 'react'
import { fileSystem } from '@/services/fileSystem'
import { createNovel } from '@/services/novelService'
import { useProjectStore } from '@/stores/projectStore'
import type { NovelProject } from '@/stores/types'

interface NewNovelDialogProps {
  open: boolean
  onClose: () => void
  initialFolder?: string | null
}

export function NewNovelDialog({ open, onClose, initialFolder }: NewNovelDialogProps) {
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [location, setLocation] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const addNovel = useProjectStore((state: { addNovel: (novel: NovelProject) => void }) => state.addNovel)

  // Set initial folder when dialog opens with initialFolder
  useEffect(() => {
    if (open && initialFolder) {
      setLocation(initialFolder)
    }
  }, [open, initialFolder])

  const handleSelectLocation = async () => {
    const result = await fileSystem.openDirectoryDialog()
    if (!result.canceled && result.filePaths.length > 0) {
      setLocation(result.filePaths[0])
    }
  }

  const handleCreate = async () => {
    if (!title.trim() || !author.trim()) {
      setError('请填写所有必填项')
      return
    }

    if (!location) {
      setError('请选择小说存储位置')
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const novelPath = `${location}/${title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`

      // Check if already exists
      const existsResult = await fileSystem.exists(novelPath)
      if (existsResult.exists) {
        setError('此位置已存在同名小说')
        setIsCreating(false)
        return
      }

      const novel = await createNovel(novelPath, title, author)

      if (novel) {
        addNovel(novel)
        handleClose()
      } else {
        setError('创建小说失败，请检查存储位置是否可写。')
      }
    } catch (err) {
      setError(`错误：${(err as Error).message}`)
    } finally {
      setIsCreating(false)
    }
  }

  const handleClose = () => {
    setTitle('')
    setAuthor('')
    setLocation('')
    setError(null)
    onClose()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-md p-6 border border-border">
        <h2 className="text-xl font-semibold mb-4">新建小说</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              小说标题 <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="我的精彩小说"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              作者 <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="您的姓名"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              存储位置 <span className="text-destructive">*</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={location}
                readOnly
                className="flex-1 px-3 py-2 border border-input rounded-md bg-muted text-muted-foreground"
                placeholder="选择文件夹..."
              />
              <button
                onClick={handleSelectLocation}
                className="px-4 py-2 bg-secondary text-secondary-foreground rounded-md hover:bg-secondary/80 transition-colors"
              >
                浏览
              </button>
            </div>
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 p-2 rounded">
              {error}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="px-4 py-2 text-sm rounded-md hover:bg-accent transition-colors"
          >
            取消
          </button>
          <button
            onClick={handleCreate}
            disabled={isCreating || !title || !author || !location}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {isCreating ? '创建中...' : '创建小说'}
          </button>
        </div>
      </div>
    </div>
  )
}
