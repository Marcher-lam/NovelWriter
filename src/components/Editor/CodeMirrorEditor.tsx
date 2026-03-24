/**
 * CodeMirror Source Editor Component
 * Markdown source code editing with syntax highlighting
 */

import { useRef, useEffect, useCallback } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching } from '@codemirror/language'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import { useEditorStore } from '@/stores/editorStore'

interface CodeMirrorEditorProps {
  content: string
  onChange: (content: string) => void
  readOnly?: boolean
}

export function CodeMirrorEditor({ content, onChange, readOnly = false }: CodeMirrorEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<EditorView | null>(null)
  const { setMode, setCursorPosition } = useEditorStore()

  // Create editor on mount
  useEffect(() => {
    if (!containerRef.current) return

    const state = EditorState.create({
      doc: content,
      extensions: [
        // Markdown language support
        markdown(),
        
        // Theme
        oneDark,
        
        // Basic setup
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        bracketMatching(),
        history(),
        
        // Keymaps
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        
        // Read-only mode
        EditorView.editable.of(!readOnly),
        EditorState.readOnly.of(readOnly),
        
        // Change handler
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const newContent = update.state.doc.toString()
            onChange(newContent)
          }
          
          // Update cursor position
          if (update.selectionSet) {
            const pos = update.state.selection.main.head
            const line = update.state.doc.lineAt(pos)
            setCursorPosition({
              line: line.number,
              column: pos - line.from + 1,
            })
          }
        }),
        
        // Editor styling
        EditorView.theme({
          '&': {
            height: '100%',
            fontSize: '14px',
            fontFamily: 'monospace',
          },
          '.cm-content': {
            padding: '2rem',
            fontFamily: 'monospace',
            lineHeight: '1.7',
          },
          '.cm-line': {
            padding: '0',
          },
          '.cm-gutters': {
            backgroundColor: 'transparent',
            borderRight: '1px solid hsl(var(--border))',
            color: 'hsl(var(--muted-foreground))',
          },
        }),
      ],
    })

    const view = new EditorView({
      state,
      parent: containerRef.current,
    })

    editorRef.current = view

    return () => {
      view.destroy()
      editorRef.current = null
    }
  }, []) // Only create once

  // Update content when prop changes (but not on every keystroke)
  useEffect(() => {
    if (!editorRef.current) return
    
    const currentContent = editorRef.current.state.doc.toString()
    // Only update if the content is significantly different
    // (not just a user typing)
    if (currentContent.trim() !== content.trim() && content.trim() !== '') {
      editorRef.current.dispatch({
        changes: {
          from: 0,
          to: currentContent.length,
          insert: content,
        },
      })
    }
  }, [content])

  return (
    <div className="h-full flex flex-col">
      <div className="border-t border-border px-4 py-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span>源码模式 (Markdown)</span>
        <span className="flex-1" />
        <span>第 {useEditorStore(state => state.cursorPosition?.line || 1)} 行</span>
        <button
          onClick={() => setMode('rich')}
          className="px-2 py-1 hover:bg-accent rounded transition-colors"
        >
          切换到富文本
        </button>
      </div>
      <div
        ref={containerRef}
        className="flex-1 overflow-auto"
        style={{ minHeight: '500px' }}
      />
    </div>
  )
}
