/**
 * TipTap Rich Text Editor Component
 * WYSIWYG editor with Markdown export
 */

import { useEffect, useRef } from 'react'
import { useEditor as useTipTapEditor, EditorContent, BubbleMenu } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { useEditorStore } from '@/stores/editorStore'

interface TipTapEditorProps {
  content: string
  onChange: (content: string) => void
  readOnly?: boolean
}

export function TipTapEditor({ content, onChange, readOnly = false }: TipTapEditorProps) {
  const { setMode } = useEditorStore()
  const editorRef = useRef<HTMLDivElement>(null)

  const editor = useTipTapEditor({
    extensions: [
      StarterKit.configure({
        bulletList: {
          keepMarks: true,
          keepAttributes: false,
        },
        orderedList: {
          keepMarks: true,
          keepAttributes: false,
        },
      }),
      Placeholder.configure({
        placeholder: '开始写作...',
      }),
    ],
    content,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: 'prose prose-sm dark:prose-invert max-w-none focus:outline-none min-h-[500px] p-8',
      },
    },
    onUpdate: ({ editor }) => {
      // Get Markdown content (would need a Markdown serializer)
      const html = editor.getHTML()
      // For now, convert HTML back to Markdown-like format
      // In production, use a proper Markdown serializer
      const markdown = htmlToMarkdown(html)
      onChange(markdown)
    },
  })

  // Sync content when prop changes
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content)
    }
  }, [content, editor])

  if (!editor) {
    return <div className="p-8 text-muted-foreground">Loading editor...</div>
  }

  return (
    <div className="h-full overflow-auto" ref={editorRef}>
      {editor && (
        <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }}>
          <div className="flex items-center gap-1 bg-popover border border-border rounded-md p-1 shadow-lg">
            <button
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('bold') ? 'bg-accent' : ''
              }`}
              title="粗体"
            >
              <span className="font-bold">B</span>
            </button>
            <button
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('italic') ? 'bg-accent' : ''
              }`}
              title="斜体"
            >
              <span className="italic">I</span>
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('heading', { level: 1 }) ? 'bg-accent' : ''
              }`}
              title="一级标题"
            >
              H1
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('heading', { level: 2 }) ? 'bg-accent' : ''
              }`}
              title="二级标题"
            >
              H2
            </button>
            <button
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('bulletList') ? 'bg-accent' : ''
              }`}
              title="无序列表"
            >
              • 列表
            </button>
            <button
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              className={`p-1.5 rounded hover:bg-accent ${
                editor.isActive('blockquote') ? 'bg-accent' : ''
              }`}
              title="引用"
            >
              " 引用
            </button>
          </div>
        </BubbleMenu>
      )}

      <div className="border-t border-border px-4 py-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span>富文本模式</span>
        <span className="flex-1" />
        <button
          onClick={() => setMode('source')}
          className="px-2 py-1 hover:bg-accent rounded transition-colors"
        >
          切换到源码
        </button>
      </div>
      
      <EditorContent editor={editor} className="h-full" />
    </div>
  )
}

/**
 * Simple HTML to Markdown converter
 * In production, use a proper library like turndown
 */
function htmlToMarkdown(html: string): string {
  let md = html
  
  // Basic conversions
  md = md.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n')
  md = md.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n')
  md = md.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n')
  md = md.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
  md = md.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**')
  md = md.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*')
  md = md.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*')
  md = md.replace(/<blockquote[^>]*>(.*?)<\/blockquote>/gi, '> $1\n')
  md = md.replace(/<ul[^>]*>(.*?)<\/ul>/gis, (match, content) => {
    return content.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
  })
  md = md.replace(/<ol[^>]*>(.*?)<\/ol>/gis, (match, content) => {
    let i = 1
    return content.replace(/<li[^>]*>(.*?)<\/li>/gi, () => `${i++}. $1\n`)
  })
  md = md.replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
  md = md.replace(/<pre[^>]*>(.*?)<\/pre>/gis, '```\n$1\n```')
  
  // Remove remaining HTML tags
  md = md.replace(/<[^>]+>/g, '')
  
  // Clean up
  md = md.replace(/\n\s*\n/g, '\n\n')
  md = md.trim()
  
  return md
}
