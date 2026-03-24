import { useState, useRef, useEffect, useCallback } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { fileSystem } from '@/services/fileSystem'
import { loadNovel } from '@/services/novelService'
import { useProjectStore } from '@/stores/projectStore'
import { getCommandHelp, WRITING_COMMANDS } from '@/services/writingAI'

interface CommandOutput {
  type: 'text' | 'error' | 'success'
  content: string
  timestamp: Date
}

export function TerminalPanel() {
  const [output, setOutput] = useState<CommandOutput[]>([])
  const [input, setInput] = useState('')
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [currentDir, setCurrentDir] = useState<string>('/')
  const [projectRoot, setProjectRoot] = useState<string>('/')
  const [isProcessing, setIsProcessing] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; text: string } | null>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const activeNovelPath = useProjectStore(state => state.activeNovelPath)
  const activeNovel = useProjectStore(state => state.openNovels.find(n => n.path === state.activeNovelPath))
  const updateNovel = useProjectStore(state => state.updateNovel)
  const aiConfig = useProjectStore(state => state.aiConfig)

  useEffect(() => {
    if (activeNovelPath) {
      setCurrentDir(activeNovelPath)
      setProjectRoot(activeNovelPath)
      addOutput('success', `📁 项目目录：${activeNovelPath}`)
    }
  }, [activeNovelPath])

  const addOutput = (type: CommandOutput['type'], content: string) => {
    setOutput(prev => [...prev, { type, content, timestamp: new Date() }])
  }

  const executeCommand = useCallback(async (cmd: string): Promise<string> => {
    const [command, ...rest] = cmd.trim().split(/\s+/)
    const args = rest

    // 处理 /ws: 命令
    if (command.startsWith('/ws:')) {
      const toolName = command.slice(4)
      if (!aiConfig || !aiConfig.baseUrl) return '❌ 请先配置 AI 模型'
      
      const context = { novelTitle: activeNovel?.metadata.title, projectRoot }
      const tool = WRITING_COMMANDS.find(t => t.name === toolName)
      if (!tool) return `❌ 未知命令：${toolName}`
      
      return await tool.run(args, aiConfig, context)
    }

    const arg = args.join(' ')
    switch (command) {
      case 'help': return getCommandHelp()
      case 'wc': {
        if (!arg) {
          const result = await fileSystem.readdir(currentDir)
          if (!result.success) return '无法读取目录'
          let words = 0
          for (const f of result.files.filter(f => f.name.endsWith('.md') || f.name.endsWith('.txt'))) {
            const c = await fileSystem.readFile(`${currentDir}/${f.name}`)
            if (c.success && c.content) words += c.content.split(/\s+/).length
          }
          return `📊 字数：${words.toLocaleString()}`
        }
        const c = await fileSystem.readFile(`${currentDir}/${arg}`)
        return c.success ? `📊 ${arg}: ${c.content.split(/\s+/).length} 字` : '无法读取'
      }
      case 'ls': {
        const r = await fileSystem.readdir(arg || currentDir)
        if (!r.success) return '无法读取目录'
        return `📁 ${r.files.filter(f => f.isDirectory).map(f => f.name + '/').join(' ')}\n📄 ${r.files.filter(f => !f.isDirectory).map(f => f.name).join(' ')}`
      }
      case 'chapter': {
        if (!arg) return '用法：chapter <名称>'
        const fn = `${Date.now().toString().slice(-4)}-${arg.replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '-')}.md`
        await fileSystem.writeFile(`${currentDir}/${fn}`, `# ${arg}\n\n`)
        if (activeNovelPath) {
          const novel = await loadNovel(activeNovelPath)
          if (novel) updateNovel(activeNovelPath, { chapters: novel.chapters })
        }
        return `✅ 已创建：${fn}`
      }
      case 'volume': {
        if (!arg) return '用法：volume <名称>'
        const dn = `${Date.now().toString().slice(-2)}-${arg.replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '-')}`
        await fileSystem.mkdir(`${currentDir}/${dn}`)
        return `✅ 已创建卷：${dn}/`
      }
      case 'cd':
        if (arg === '..') { const p = currentDir.split('/').filter(Boolean); p.pop(); setCurrentDir('/' + p.join('/') || projectRoot) }
        else if (arg === '/') setCurrentDir(projectRoot)
        else {
          const np = currentDir === '/' ? `/${arg}` : `${currentDir}/${arg}`
          const r = await fileSystem.readdir(np)
          if (r.success) setCurrentDir(np)
          else return `无法访问：${arg}`
        }
        return ''
      case 'pwd': return currentDir
      case 'root': setCurrentDir(projectRoot); return `📁 已返回：${projectRoot}`
      case 'clear': setOutput([]); return ''
      case 'cat': {
        if (!arg) return '用法：cat <文件>'
        const c = await fileSystem.readFile(`${currentDir}/${arg}`)
        return c.success && c.content ? c.content.slice(0, 2000) : '无法读取'
      }
      case 'search': {
        if (!arg) return '用法：search <关键词>'
        const r = await fileSystem.readdir(currentDir)
        if (!r.success) return '无法读取目录'
        const matches: string[] = []
        for (const f of r.files.filter(f => !f.isDirectory && (f.name.endsWith('.md') || f.name.endsWith('.txt')))) {
          const c = await fileSystem.readFile(`${currentDir}/${f.name}`)
          if (c.success && c.content && c.content.includes(arg)) matches.push(f.name)
        }
        return matches.length ? `🔍 找到：${matches.join(', ')}` : '未找到'
      }
      case 'save': {
        if (!arg) return '用法：save <文件名>'
        const last = output.slice().reverse().find(o => o.type === 'success' && o.content.includes('✅'))
        if (!last) return '❌ 没有可保存的内容'
        const content = last.content.replace(/✅.*?\n\n?/s, '')
        const r = await fileSystem.writeFile(`${currentDir}/${arg}`, content)
        return r.success ? `✅ 已保存：${arg}` : `❌ 失败：${r.error}`
      }
      default: return `未知命令：${command}\n输入 help 查看可用命令`
    }
  }, [currentDir, projectRoot, aiConfig, activeNovel, activeNovelPath, updateNovel, output])

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    // 允许复制快捷键
    if ((e.metaKey || e.ctrlKey) && (e.key === 'c' || e.key === 'C')) {
      const selection = window.getSelection()
      if (selection && selection.toString().length > 0) {
        // 有选中的文字，让默认复制行为发生
        return
      }
    }
    
    if (e.key === 'Enter') {
      e.preventDefault()
      const cmd = input.trim()
      if (!cmd) return
      setCommandHistory(prev => [...prev.slice(-99), cmd])
      setHistoryIndex(-1)
      addOutput('text', `➜ ${cmd}`)
      setIsProcessing(true)
      const result = await executeCommand(cmd)
      if (result) addOutput(result.startsWith('❌') ? 'error' : 'success', result)
      setInput('')
      setIsProcessing(false)
      setTimeout(() => outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight, behavior: 'smooth' }), 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (commandHistory.length > 0) {
        const ni = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1)
        setHistoryIndex(ni)
        setInput(commandHistory[ni])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndex !== -1) {
        const ni = historyIndex >= commandHistory.length - 1 ? -1 : historyIndex + 1
        setHistoryIndex(ni)
        setInput(ni === -1 ? '' : commandHistory[ni])
      }
    }
  }

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight }) }, [output])

  const handleCopy = async (text?: string) => {
    const textToCopy = text || window.getSelection()?.toString() || ''
    if (textToCopy) {
      await navigator.clipboard.writeText(textToCopy)
      setContextMenu(null)
    }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    const selection = window.getSelection()?.toString()
    if (selection) {
      setContextMenu({ x: e.clientX, y: e.clientY, text: selection })
    }
  }

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm select-text">
      <div ref={outputRef} className="flex-1 overflow-auto p-2 space-y-1" onClick={() => inputRef.current?.focus()} onContextMenu={handleContextMenu} style={{ userSelect: 'text', WebkitUserSelect: 'text' }}>
        {output.length === 0 && (
          <div className="text-[#6a9955]">
            <p>📝 NovelWriter Terminal</p>
            <p>输入 help 查看命令，/ws:help 查看 AI 命令</p>
          </div>
        )}
        {output.map((entry, i) => (
          <div key={i} className={entry.type === 'error' ? 'text-[#f44747]' : entry.type === 'success' ? 'text-[#6a9955]' : ''}>
            {entry.type === 'text' && entry.content.startsWith('➜') ? (
              <div className="flex items-center gap-2">
                <span className="text-[#569cd6]">➜</span>
                <span className="text-[#4ec9b0]">{entry.content.slice(2)}</span>
              </div>
            ) : <pre className="whitespace-pre-wrap">{entry.content}</pre>}
          </div>
        ))}
        {isProcessing && <div className="text-[#6a9955] animate-pulse">⏳ 处理中...</div>}
        <div className="flex items-center gap-2">
          <span className="text-[#569cd6]">➜</span>
          <span className="text-[#4ec9b0]">{currentDir.replace(projectRoot, '') || '/'}</span>
          <input ref={inputRef} type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} className="flex-1 bg-transparent border-none outline-none text-[#d4d4d4] caret-[#d4d4d4]" disabled={isProcessing} />
        </div>
      </div>
      <div className="h-6 border-t border-[#3c3c3c] flex items-center justify-between px-2 text-xs text-[#808080]">
        <div className="flex items-center gap-4"><span>📁 {projectRoot || '/'}</span><span>root 返回根目录</span></div>
        <div>↑↓ 历史命令 · Tab 补全</div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setContextMenu(null)} />
          <div className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 min-w-[120px]" style={{ left: contextMenu.x, top: contextMenu.y }}>
            <button onClick={() => handleCopy()} className="w-full text-left px-4 py-2 text-sm hover:bg-accent transition-colors flex items-center gap-2">
              <span>📋</span> 复制
            </button>
          </div>
        </>
      )}
    </div>
  )
}
