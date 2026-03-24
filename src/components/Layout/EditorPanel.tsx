import { useProjectStore } from '@/stores/projectStore'
import { useEditorStore } from '@/stores/editorStore'
import { useWordCount, countWordsExcludingMarkdown } from '@/hooks/useWordCount'
import { CodeMirrorEditor } from '@/components/Editor/CodeMirrorEditor'
import { TipTapEditor } from '@/components/Editor/TipTapEditor'
import { useState, useEffect, useCallback } from 'react'
import { fileSystem } from '@/services/fileSystem'

export function EditorPanel() {
  const { editor, setEditorContent, markEditorDirty, setSaveStatus, currentChapter } = useProjectStore()
  const { mode, setMode, cursorPosition } = useEditorStore()
  const wordCount = useWordCount(editor.content)
  const [editMode, setEditMode] = useState<'source' | 'rich'>('source')

  // Manual save function
  const handleSave = useCallback(async () => {
    if (!currentChapter.filePath) {
      console.warn('[EditorPanel] No file path for current chapter')
      return
    }

    setSaveStatus('saving')
    try {
      const result = await fileSystem.writeFile(currentChapter.filePath, editor.content)
      if (result.success) {
        setSaveStatus('saved')
        markEditorDirty(false)
      } else {
        setSaveStatus('error')
        alert(`保存失败：${result.error}`)
      }
    } catch (error) {
      setSaveStatus('error')
      alert(`保存失败：${error instanceof Error ? error.message : String(error)}`)
    }
  }, [currentChapter.filePath, editor.content, setSaveStatus, markEditorDirty])

  // Auto-save on content change
  useEffect(() => {
    if (!currentChapter.filePath || !editor.isDirty) return

    const timer = setTimeout(() => {
      if (editor.saveStatus !== 'saving') {
        handleSave()
      }
    }, 2000) // Auto-save after 2 seconds of inactivity

    return () => clearTimeout(timer)
  }, [editor.content, currentChapter.filePath, editor.isDirty, editor.saveStatus, handleSave])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault()
        setMode(mode === 'edit' ? 'preview' : 'edit')
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault()
        setEditMode((m) => (m === 'source' ? 'rich' : 'source'))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode, setMode, handleSave])

  const handleContentChange = (newContent: string) => {
    setEditorContent(newContent)
    markEditorDirty(true)
  }

  const totalWords = countWordsExcludingMarkdown(editor.content)

  return (
    <section className="flex-1 flex flex-col overflow-hidden bg-background">
      {/* Editor toolbar */}
      <div className="h-10 border-b border-border flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-2">
          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={!currentChapter.filePath || editor.saveStatus === 'saving'}
            className="px-3 py-1 text-xs rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-1"
            title="保存 (Ctrl+S)"
          >
            {editor.saveStatus === 'saving' ? '💾' : '💾'} {editor.saveStatus === 'saving' ? '保存中...' : '保存'}
          </button>

          {/* Mode switcher */}
          <div className="flex rounded-md border border-border overflow-hidden">
            <button
              onClick={() => setMode('edit')}
              className={`px-3 py-1 text-xs transition-colors ${
                mode === 'edit' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
              }`}
            >
              ✏️ 编辑
            </button>
            <button
              onClick={() => setMode('preview')}
              className={`px-3 py-1 text-xs transition-colors ${
                mode === 'preview' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
              }`}
            >
              👁 预览
            </button>
          </div>

          {/* Edit mode switcher (only in edit mode) */}
          {mode === 'edit' && (
            <div className="flex rounded-md border border-border overflow-hidden ml-2">
              <button
                onClick={() => setEditMode('source')}
                className={`px-3 py-1 text-xs transition-colors ${
                  editMode === 'source' ? 'bg-secondary text-secondary-foreground' : 'hover:bg-accent'
                }`}
                title="源码模式 (Ctrl+M)"
              >
                {'</>'} 源码
              </button>
              <button
                onClick={() => setEditMode('rich')}
                className={`px-3 py-1 text-xs transition-colors ${
                  editMode === 'rich' ? 'bg-secondary text-secondary-foreground' : 'hover:bg-accent'
                }`}
                title="富文本模式 (Ctrl+M)"
              >
                ✨ 富文本
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span>
            {editor.saveStatus === 'saving' && '💾 保存中...'}
            {editor.saveStatus === 'saved' && '✓ 已保存'}
            {editor.saveStatus === 'error' && '⚠ 保存错误'}
            {editor.saveStatus === 'idle' && ''}
          </span>
          <span className="hidden sm:inline">Ctrl+S 保存 · Ctrl+E 切换预览 · Ctrl+M 切换模式</span>
        </div>
      </div>
      
      {/* Editor content area */}
      <div className="flex-1 overflow-auto">
        {mode === 'edit' ? (
          editMode === 'source' ? (
            <CodeMirrorEditor
              content={editor.content}
              onChange={handleContentChange}
            />
          ) : (
            <TipTapEditor
              content={editor.content}
              onChange={handleContentChange}
            />
          )
        ) : (
          <div className="p-8 max-w-3xl mx-auto prose dark:prose-invert">
            {editor.content ? (
              renderMarkdownPreview(editor.content)
            ) : (
              renderEmptyPreview()
            )}
          </div>
        )}
      </div>
      
      {/* Status bar */}
      <div className="h-6 border-t border-border flex items-center justify-between px-4 text-xs text-muted-foreground bg-background shrink-0">
        <div className="flex items-center gap-4">
          <span>
            {currentChapter.filePath ? `正在编辑：${basename(currentChapter.filePath)}` : '未选择章节'}
          </span>
          {editor.isDirty && (
            <span className="text-amber-500">● 未保存的更改</span>
          )}
        </div>
        <div className="flex items-center gap-4">
          {cursorPosition && (
            <span>第 {cursorPosition.line} 行:{cursorPosition.column} 列</span>
          )}
          <span>{wordCount.words} 字 (总计)</span>
          <span>{totalWords} 字 (不计格式)</span>
          <span>{wordCount.characters} 字符</span>
        </div>
      </div>
    </section>
  )
}

// Get basename from path
function basename(path: string): string {
  return path.split('/').pop() || path.split('\\').pop() || path
}

// Simple markdown preview renderer
function renderMarkdownPreview(content: string) {
  const lines = content.split('\n')
  return lines.map((line, i) => {
    // Headings
    if (line.startsWith('# ')) {
      return <h1 key={i}>{line.slice(2)}</h1>
    }
    if (line.startsWith('## ')) {
      return <h2 key={i}>{line.slice(3)}</h2>
    }
    if (line.startsWith('### ')) {
      return <h3 key={i}>{line.slice(4)}</h3>
    }
    // Empty lines
    if (line.trim() === '') {
      return <br key={i} />
    }
    // Blockquotes
    if (line.startsWith('> ')) {
      return <blockquote key={i}>{line.slice(2)}</blockquote>
    }
    // List items
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return <li key={i}>{line.slice(2)}</li>
    }
    // Code blocks (simple detection)
    if (line.startsWith('```')) {
      return <pre key={i} className="bg-muted p-4 rounded"><code>{line}</code></pre>
    }
    // Regular paragraphs with inline formatting
    return <p key={i}>{renderInlineMarkdown(line)}</p>
  })
}

function renderInlineMarkdown(text: string) {
  // Bold
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  // Italic
  text = text.replace(/\*(.+?)\*/g, '<em>$1</em>')
  // Inline code
  text = text.replace(/`(.+?)`/g, '<code class="bg-muted px-1 rounded">$1</code>')

  return <span dangerouslySetInnerHTML={{ __html: text }} />
}

// 预览模式空状态提示
function renderEmptyPreview() {
  return (
    <div className="text-muted-foreground text-center">
      暂无预览内容
    </div>
  )
}
