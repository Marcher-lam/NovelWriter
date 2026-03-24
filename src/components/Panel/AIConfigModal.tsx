import { useState } from 'react'
import { invoke } from '@tauri-apps/api/core'

interface AIConfig {
  apiKey: string
  baseUrl: string
  model: string
  temperature: number
  maxTokens: number
}

interface AIConfigModalProps {
  isOpen: boolean
  onClose: () => void
  config: AIConfig
  onSave: (config: AIConfig) => void
}

export function AIConfigModal({ isOpen, onClose, config, onSave }: AIConfigModalProps) {
  const [localConfig, setLocalConfig] = useState<AIConfig>(config)
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  if (!isOpen) return null

  const handleSave = () => {
    onSave(localConfig)
    onClose()
  }

  const handleTest = async () => {
    setIsTesting(true)
    setTestResult(null)

    try {
      console.log('[AI Config] Testing connection via Tauri backend...')
      console.log('[AI Config] API Type:', localConfig.apiType)
      console.log('[AI Config] Base URL:', localConfig.baseUrl)
      console.log('[AI Config] Model:', localConfig.model)
      
      // 使用 Tauri 后端代理绕过 CORS（统一使用 OpenAI 格式）
      const result = await invoke('call_ai_api', {
        baseUrl: localConfig.baseUrl,
        apiKey: localConfig.apiKey || null,
        model: localConfig.model,
        messages: [
          { role: 'user', content: 'Hello, this is a test. Please respond with "Connection successful!"' },
        ],
        maxTokens: 50,
        temperature: localConfig.temperature,
        endpoint: '/v1/chat/completions',
        isLmstudio: null,
      })

      console.log('[AI Config] Response:', result)

      const reply = (result as any).choices?.[0]?.message?.content || 'No response'

      setTestResult({
        success: true,
        message: `✅ 连接成功！\n\n模型回复：${reply}`,
      })
    } catch (error) {
      console.error('[AI Config] Test failed:', error)
      setTestResult({
        success: false,
        message: `❌ 连接失败：${error instanceof Error ? error.message : String(error)}\n\n请检查：\n1. LM Studio 是否已启动\n2. 本地服务器是否开启\n3. 是否已加载模型`,
      })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-2xl p-6 border border-border">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">AI 模型配置</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-destructive/20 text-destructive rounded transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          {/* API Key */}
          <div>
            <label className="block text-sm font-medium mb-1">
              API Key
            </label>
            <input
              type="password"
              value={localConfig.apiKey}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, apiKey: e.target.value }))}
              placeholder="LM Studio 不需要可留空"
              className="w-full px-3 py-2 border border-input rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Base URL */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Base URL <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={localConfig.baseUrl}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, baseUrl: e.target.value }))}
              placeholder="http://localhost:1234"
              className="w-full px-3 py-2 border border-input rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p className="text-xs text-muted-foreground mt-1">例如：http://localhost:1234 或 https://api.openai.com/v1</p>
          </div>

          {/* Model */}
          <div>
            <label className="block text-sm font-medium mb-1">
              模型名称 <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={localConfig.model}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, model: e.target.value }))}
              placeholder="gpt-4o"
              className="w-full px-3 py-2 border border-input rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <p className="text-xs text-muted-foreground mt-1">
              例如：gpt-4o, claude-sonnet-4-20250514, deepseek-chat
            </p>
          </div>

          {/* Temperature & Max Tokens */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Temperature (0-2)
              </label>
              <input
                type="number"
                min="0"
                max="2"
                step="0.1"
                value={localConfig.temperature}
                onChange={(e) => setLocalConfig(prev => ({ ...prev, temperature: parseFloat(e.target.value) || 0.7 }))}
                className="w-full px-3 py-2 border border-input rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <p className="text-xs text-muted-foreground mt-1">越高越随机</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Max Tokens
              </label>
              <input
                type="number"
                min="100"
                max="128000"
                step="100"
                value={localConfig.maxTokens}
                onChange={(e) => setLocalConfig(prev => ({ ...prev, maxTokens: parseInt(e.target.value) || 4096 }))}
                className="w-full px-3 py-2 border border-input rounded bg-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <p className="text-xs text-muted-foreground mt-1">最大输出长度</p>
            </div>
          </div>

          {/* Test Result */}
          {testResult && (
            <div
              className={`p-3 rounded text-sm ${
                testResult.success
                  ? 'bg-green-500/10 text-green-500 border border-green-500/20'
                  : 'bg-destructive/10 text-destructive border border-destructive/20'
              }`}
            >
              <pre className="whitespace-pre-wrap">{testResult.message}</pre>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 mt-6">
          <button
            onClick={handleTest}
            disabled={isTesting || !localConfig.baseUrl || !localConfig.model}
            className="px-4 py-2 text-sm border border-input rounded hover:bg-accent disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isTesting ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                测试中...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                测试连接
              </>
            )}
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded hover:bg-accent transition-colors"
          >
            取消
          </button>

          <button
            onClick={handleSave}
            disabled={!localConfig.baseUrl || !localConfig.model}
            className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  )
}
