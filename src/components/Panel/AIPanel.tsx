import { useState, useRef, useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { AIConfigModal } from './AIConfigModal'
import { useProjectStore } from '@/stores/projectStore'

interface AIConfig {
  apiKey: string
  baseUrl: string
  model: string
  temperature: number
  maxTokens: number
}

interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
}

// 全局状态存储
const aiState = {
  messages: [] as Message[],
  selectedPromptId: 'writing-assistant',
  customPrompt: 'You are a helpful assistant.',
  customPrompts: [] as any[],
}

const DEFAULT_PROMPTS = [
  { id: 'writing-assistant', name: '✍️ 写作助手', content: 'You are a creative writing assistant specialized in novel writing.' },
  { id: 'dialogue', name: '💬 对话写作', content: 'You specialize in writing natural, engaging dialogue.' },
  { id: 'description', name: '🎨 场景描写', content: 'You excel at vivid environmental description.' },
  { id: 'custom', name: '⚙️ 自定义', content: 'You are a helpful assistant.' }
]

export function AIPanel() {
  const [messages, setMessages] = useState<Message[]>(aiState.messages)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const aiConfig = useProjectStore(state => state.aiConfig)
  const setAIConfig = useProjectStore(state => state.setAIConfig)
  const [showConfig, setShowConfig] = useState(false)
  const [showPrompts, setShowPrompts] = useState(false)
  const [selectedPromptId, setSelectedPromptId] = useState(() => {
    const saved = localStorage.getItem('ai-prompt')
    return saved || aiState.selectedPromptId
  })
  const [customPrompt, setCustomPrompt] = useState(() => {
    const saved = localStorage.getItem('ai-custom-prompt')
    return saved || aiState.customPrompt
  })
  const [showAddPrompt, setShowAddPrompt] = useState(false)
  const [newPromptName, setNewPromptName] = useState('')
  const [newPromptContent, setNewPromptContent] = useState('')
  const [customPrompts, setCustomPrompts] = useState<any[]>(() => {
    const saved = localStorage.getItem('ai-custom-prompts')
    try { return saved ? JSON.parse(saved) : [] } catch { return aiState.customPrompts }
  })

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const allPrompts = [...DEFAULT_PROMPTS, ...customPrompts]

  // 保存状态到全局
  useEffect(() => {
    aiState.messages = messages
    aiState.selectedPromptId = selectedPromptId
    aiState.customPrompt = customPrompt
    aiState.customPrompts = customPrompts
  }, [messages, selectedPromptId, customPrompt, customPrompts])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    localStorage.setItem('ai-prompt', selectedPromptId)
    if (selectedPromptId === 'custom') {
      localStorage.setItem('ai-custom-prompt', customPrompt)
    }
  }, [selectedPromptId, customPrompt])

  useEffect(() => {
    localStorage.setItem('ai-custom-prompts', JSON.stringify(customPrompts))
  }, [customPrompts])

  const getCurrentPrompt = () => {
    if (selectedPromptId === 'custom') return customPrompt
    return allPrompts.find(p => p.id === selectedPromptId)?.content || DEFAULT_PROMPTS[0].content
  }

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return
    
    const userMessage: Message = { role: 'user', content: input, timestamp: new Date() }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      const baseUrl = aiConfig.baseUrl.replace(/\/v1\/?$/, '')
      const systemPrompt = getCurrentPrompt()
      
      const result = await invoke('call_ai_api', {
        baseUrl,
        apiKey: aiConfig.apiKey || null,
        model: aiConfig.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: input }
        ],
        maxTokens: aiConfig.maxTokens,
        temperature: aiConfig.temperature,
        endpoint: '/v1/chat/completions',
        isLmstudio: null,
      })

      const assistantMessage: Message = {
        role: 'assistant',
        content: (result as any).choices?.[0]?.message?.content || 'No response',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'system',
        content: `Error: ${error instanceof Error ? error.message : String(error)}`,
        timestamp: new Date(),
      }])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const addNewPrompt = () => {
    if (!newPromptName.trim() || !newPromptContent.trim()) return
    const newPrompt = { id: `custom-${Date.now()}`, name: newPromptName, content: newPromptContent }
    setCustomPrompts(prev => [...prev, newPrompt])
    setSelectedPromptId(newPrompt.id)
    setNewPromptName('')
    setNewPromptContent('')
    setShowAddPrompt(false)
  }

  const deleteCustomPrompt = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setCustomPrompts(prev => prev.filter(p => p.id !== id))
    if (selectedPromptId === id) setSelectedPromptId('writing-assistant')
  }

  const currentPrompt = allPrompts.find(p => p.id === selectedPromptId)

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="h-10 border-b border-border flex items-center justify-between px-2 shrink-0">
        <button
          onClick={() => setShowPrompts(!showPrompts)}
          className="px-2 py-1 text-xs hover:bg-accent rounded flex items-center gap-1"
        >
          📝 {currentPrompt?.name || '提示词'}
        </button>
        <button onClick={() => setShowConfig(true)} className="p-1 hover:bg-accent rounded">⚙️</button>
      </div>

      {/* Prompt Selector */}
      {showPrompts && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowPrompts(false)} />
          <div className="absolute top-10 right-2 w-72 bg-popover border border-border rounded-md shadow-lg z-50 max-h-96 overflow-auto">
            <div className="p-2 border-b flex items-center justify-between">
              <span className="font-medium text-sm">写作提示词</span>
              <button onClick={() => { setShowAddPrompt(true); setShowPrompts(false) }} className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded">➕</button>
            </div>
            <div className="p-1">
              {allPrompts.map(prompt => (
                <div key={prompt.id} className="relative">
                  <button
                    onClick={() => { setSelectedPromptId(prompt.id); setShowPrompts(false) }}
                    className={`w-full text-left px-3 py-2 text-sm rounded ${selectedPromptId === prompt.id ? 'bg-accent' : 'hover:bg-accent/50'}`}
                  >
                    <div className="font-medium">{prompt.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{prompt.content.slice(0, 50)}...</div>
                  </button>
                  {prompt.id.startsWith('custom-') && (
                    <button onClick={(e) => deleteCustomPrompt(prompt.id, e)} className="absolute right-2 top-2 p-1 hover:bg-destructive/20 text-destructive rounded">✕</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Add Prompt Modal */}
      {showAddPrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg shadow-xl w-full max-w-md p-6 border border-border">
            <h3 className="text-lg font-semibold mb-4">添加提示词</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">名称</label>
                <input type="text" value={newPromptName} onChange={e => setNewPromptName(e.target.value)} className="w-full px-3 py-2 border border-input rounded bg-background" placeholder="如：对话写作" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">内容</label>
                <textarea value={newPromptContent} onChange={e => setNewPromptContent(e.target.value)} className="w-full h-32 px-3 py-2 border border-input rounded bg-background resize-none" placeholder="描述 AI 的角色..." />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => { setShowAddPrompt(false); setNewPromptName(''); setNewPromptContent('') }} className="px-4 py-2 text-sm rounded hover:bg-accent">取消</button>
              <button onClick={addNewPrompt} disabled={!newPromptName || !newPromptContent} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50">添加</button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground mt-8">
            <p>🤖 AI 写作助手</p>
            <p className="text-sm mt-2">当前：{currentPrompt?.name}</p>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${message.role === 'user' ? 'bg-primary text-primary-foreground' : message.role === 'system' ? 'bg-muted text-muted-foreground' : 'bg-secondary'}`}>
              <pre className="whitespace-pre-wrap font-sans">{message.content}</pre>
              <div className="text-xs opacity-60 mt-1">{message.timestamp.toLocaleTimeString()}</div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-secondary rounded-lg px-3 py-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border p-2">
        <div className="flex gap-2">
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} placeholder="输入消息... (Shift+Enter 换行)" className="flex-1 px-3 py-2 text-sm border border-input rounded bg-background resize-none" rows={2} />
          <div className="flex flex-col gap-2">
            <button onClick={() => setShowPrompts(true)} className="px-3 py-1 text-xs border border-input rounded hover:bg-accent">📝</button>
            <button onClick={sendMessage} disabled={isLoading || !input.trim()} className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50">发送</button>
          </div>
        </div>
      </div>

      {/* Config Modal */}
      <AIConfigModal isOpen={showConfig} onClose={() => setShowConfig(false)} config={aiConfig} onSave={(cfg) => { setAIConfig(cfg); localStorage.setItem('ai-config', JSON.stringify(cfg)); setShowConfig(false) }} />
    </div>
  )
}
