import { useState, useRef, useEffect, useCallback } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { fileSystem } from '@/services/fileSystem'
import { loadNovel } from '@/services/novelService'
import { useProjectStore } from '@/stores/projectStore'
import {
  WRITING_SKILLS,
  type SkillContext,
  // 上下文管理
  estimateTokens,
  compressContext,
  getInitPrompt,
  type ContextMessage,
} from '@/services/writingSkills'

interface CommandOutput {
  type: 'text' | 'error' | 'success' | 'system' | 'ai'
  content: string
  timestamp: Date
}

interface AgentSession {
  active: boolean
  skillId?: string
  history: ContextMessage[]
  compressedSummary?: string // 压缩后的摘要
  tokenCount: number // 当前 token 估算
}

// 默认 AgentSession
const DEFAULT_AGENT_SESSION: AgentSession = {
  active: false,
  history: [],
  tokenCount: 0,
}

// 上下文压缩阈值
const CONTEXT_COMPACT_THRESHOLD = 30000 // 约 30k tokens 触发压缩提示
const CONTEXT_MAX_TOKENS = 100000 // 最大 token 限制

// 使用全局存储保存终端状态
const terminalState = {
  output: [] as CommandOutput[],
  commandHistory: [] as string[],
  currentDir: '/',
  projectRoot: '/',
  agentSession: { ...DEFAULT_AGENT_SESSION },
}

export function TerminalPanel() {
  const [output, setOutput] = useState<CommandOutput[]>(terminalState.output)
  const [input, setInput] = useState('')
  const [commandHistory, setCommandHistory] = useState<string[]>(terminalState.commandHistory)
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [savedInput, setSavedInput] = useState('')
  const [currentDir, setCurrentDir] = useState<string>(terminalState.currentDir)
  const [projectRoot, setProjectRoot] = useState<string>(terminalState.projectRoot)
  const [isProcessing, setIsProcessing] = useState(false)
  const [agentSession, setAgentSession] = useState<AgentSession>(terminalState.agentSession)
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const activeNovelPath = useProjectStore(state => state.activeNovelPath)
  const activeNovel = useProjectStore(state => state.openNovels.find(n => n.path === state.activeNovelPath))
  const updateNovel = useProjectStore(state => state.updateNovel)
  const aiConfig = useProjectStore(state => state.aiConfig)

  // 计算当前上下文 token 数
  const calculateTokenCount = useCallback(() => {
    let total = 0
    if (agentSession.compressedSummary) {
      total += estimateTokens(agentSession.compressedSummary)
    }
    for (const msg of agentSession.history) {
      total += estimateTokens(msg.content)
    }
    return total
  }, [agentSession])

  // 保存状态到全局
  useEffect(() => {
    terminalState.output = output
    terminalState.commandHistory = commandHistory
    terminalState.currentDir = currentDir
    terminalState.projectRoot = projectRoot
    terminalState.agentSession = agentSession
  }, [output, commandHistory, currentDir, projectRoot, agentSession])

  useEffect(() => {
    if (activeNovelPath && !projectRoot) {
      setCurrentDir(activeNovelPath)
      setProjectRoot(activeNovelPath)
      addOutput('system', `📁 项目目录：${activeNovelPath}`)
    }
  }, [activeNovelPath])

  const addOutput = (type: CommandOutput['type'], content: string) => {
    setOutput(prev => [...prev, { type, content, timestamp: new Date() }])
  }

  // AI 调用
  const callAI = useCallback(async (messages: Array<{ role: string; content: string }>): Promise<string> => {
    if (!aiConfig || !aiConfig.baseUrl) {
      return '❌ 请先配置 AI 模型\n点击底部 🤖 AI 按钮进行配置'
    }

    try {
      const baseUrl = aiConfig.baseUrl.replace(/\/v1\/?$/, '')
      const result = await invoke('call_ai_api', {
        baseUrl,
        apiKey: aiConfig.apiKey || null,
        model: aiConfig.model,
        messages,
        maxTokens: aiConfig.maxTokens,
        temperature: aiConfig.temperature,
        endpoint: '/v1/chat/completions',
        isLmstudio: null,
      })
      return (result as any).choices?.[0]?.message?.content || ''
    } catch (error) {
      return `❌ AI 调用失败：${error instanceof Error ? error.message : String(error)}`
    }
  }, [aiConfig])

  // 执行技能
  const executeSkill = useCallback(async (skillId: string, args: string[]): Promise<string> => {
    const skill = WRITING_SKILLS.find(s => s.id === skillId)
    if (!skill) {
      return `❌ 未知技能：${skillId}\n输入 ws help 查看可用技能`
    }

    const context: SkillContext = {
      novelTitle: activeNovel?.metadata.title,
      projectRoot,
      currentDir,
      sendMessage: (msg) => addOutput('system', msg),
      askUser: async (q) => {
        addOutput('system', `❓ ${q}`)
        return '' // 实际的交互在 Agent 模式下处理
      },
    }

    const prompt = await skill.run(args, context)

    // 开始 Agent 会话
    setAgentSession({
      active: true,
      skillId,
      history: [{ role: 'user', content: prompt, timestamp: Date.now() }],
      tokenCount: estimateTokens(prompt),
    })

    addOutput('system', `🔄 执行技能：${skill.name}`)
    setIsProcessing(true)

    const response = await callAI([{ role: 'user', content: prompt }])

    setAgentSession(prev => ({
      ...prev,
      history: [...prev.history, { role: 'assistant', content: response }],
    }))

    setIsProcessing(false)
    return response
  }, [activeNovel, projectRoot, currentDir, callAI])

  // 继续对话
  const continueAgentSession = useCallback(async (userInput: string): Promise<string> => {
    if (!agentSession.active) {
      return ''
    }

    // 斜杠命令在 processCommand 中处理，这里只处理普通对话
    const newHistory = [...agentSession.history, {
      role: 'user' as const,
      content: userInput,
      timestamp: Date.now()
    }]

    // 计算新的 token 数
    const newTokens = estimateTokens(userInput)
    const currentTokens = calculateTokenCount() + newTokens

    // 检查是否需要压缩
    if (currentTokens > CONTEXT_COMPACT_THRESHOLD && currentTokens < CONTEXT_MAX_TOKENS) {
      addOutput('system', `⚠️ 上下文较长 (${Math.round(currentTokens / 1000)}k tokens)，建议使用 /compact 压缩`)
    } else if (currentTokens >= CONTEXT_MAX_TOKENS) {
      addOutput('system', '🔄 上下文过长，自动压缩中...')
      const compressed = await compressContext(newHistory, aiConfig!)
      if (compressed) {
        setAgentSession(prev => ({
          ...prev,
          compressedSummary: compressed.summary,
          history: [], // 清空历史，只保留摘要
          tokenCount: estimateTokens(compressed.summary),
        }))
        addOutput('system', `✅ 已压缩上下文，释放 ${Math.round((currentTokens - compressed.tokenEstimate) / 1000)}k tokens`)
      }
    }

    setAgentSession(prev => ({ ...prev, history: newHistory }))
    setIsProcessing(true)

    // 构建发送给 AI 的消息
    const messages: Array<{ role: string; content: string }> = []

    // 如果有压缩摘要，先发送摘要
    if (agentSession.compressedSummary) {
      messages.push({
        role: 'system',
        content: `以下是之前对话的摘要：\n${agentSession.compressedSummary}`
      })
    }

    // 添加历史消息
    for (const h of newHistory) {
      messages.push({ role: h.role, content: h.content })
    }

    const response = await callAI(messages)

    setAgentSession(prev => ({
      ...prev,
      history: [...prev.history, { role: 'assistant', content: response, timestamp: Date.now() }],
      tokenCount: prev.tokenCount + estimateTokens(response),
    }))

    setIsProcessing(false)
    return response
  }, [agentSession, callAI, aiConfig, calculateTokenCount, addOutput])

  // 退出 Agent 模式
  const exitAgentMode = useCallback(() => {
    setAgentSession({ active: false, history: [], tokenCount: 0 })
    addOutput('system', '👋 退出 Agent 模式')
  }, [addOutput])

  // 处理 Agent 斜杠命令
  const handleAgentSlashCommand = useCallback(async (cmd: string): Promise<string> => {
    const [command, ...args] = cmd.split(/\s+/)
    const arg = args.join(' ')
    const sessionsDir = `${projectRoot}/.agent-sessions`

    switch (command) {
      case '/init': {
        const prompt = getInitPrompt(projectRoot, activeNovel?.metadata.title)
        setIsProcessing(true)
        const response = await callAI([{ role: 'user', content: prompt }])

        const saveResult = await fileSystem.writeFile(`${projectRoot}/.novelctx.md`, response)
        setIsProcessing(false)

        if (saveResult.success) {
          return `✅ 已生成项目上下文文件：.novelctx.md\n\n${response.slice(0, 500)}${response.length > 500 ? '\n...(内容已截断)' : ''}`
        }
        return `❌ 保存失败：${saveResult.error}\n\n${response}`
      }

      case '/compact': {
        if (agentSession.history.length < 2) {
          return '⚠️ 对话历史太短，无需压缩'
        }

        setIsProcessing(true)
        addOutput('system', '🔄 正在压缩上下文...')

        const compressed = await compressContext(agentSession.history, aiConfig!)
        setIsProcessing(false)

        if (compressed) {
          const savedTokens = calculateTokenCount() - compressed.tokenEstimate
          setAgentSession(prev => ({
            ...prev,
            compressedSummary: compressed.summary,
            history: [],
            tokenCount: compressed.tokenEstimate,
          }))
          return `✅ 上下文已压缩

📊 压缩统计：
- 原始消息：${agentSession.history.length} 条
- 释放空间：约 ${Math.round(savedTokens / 1000)}k tokens
- 当前 token：约 ${Math.round(compressed.tokenEstimate / 1000)}k

📝 摘要：
${compressed.summary}`
        }
        return '❌ 压缩失败，请稍后重试'
      }

      case '/clear': {
        setAgentSession({ active: true, history: [], tokenCount: 0 })
        return '✅ 对话历史已清空'
      }

      case '/context': {
        const tokenCount = calculateTokenCount()
        const historyCount = agentSession.history.length
        const compressedInfo = agentSession.compressedSummary
          ? `\n- 压缩摘要：有 (${estimateTokens(agentSession.compressedSummary)} tokens)`
          : '\n- 压缩摘要：无'

        return `📊 上下文信息

- 历史消息：${historyCount} 条
- Token 估算：约 ${Math.round(tokenCount / 1000)}k (${tokenCount})${compressedInfo}
- 状态：${tokenCount > CONTEXT_COMPACT_THRESHOLD ? '⚠️ 建议压缩' : '✅ 正常'}`
      }

      // ========== 会话管理 ==========

      case '/sessions': {
        // 确保目录存在
        await fileSystem.mkdir(sessionsDir)
        const result = await fileSystem.readdir(sessionsDir)

        if (!result.success || !result.files) {
          return '❌ 无法读取会话目录'
        }

        const sessions = result.files
          .filter(f => !f.isDirectory && f.name.endsWith('.json'))
          .map(f => f.name.replace('.json', ''))
          .sort()
          .reverse()

        if (sessions.length === 0) {
          return `📁 会话目录：${sessionsDir}\n\n暂无保存的会话\n\n使用 /save <名称> 保存当前会话`
        }

        const sessionList = sessions.map((s, i) => `${i + 1}. ${s}`).join('\n')
        return `📁 会话目录：${sessionsDir}\n\n已保存的会话 (${sessions.length})：\n${sessionList}\n\n使用 /load <名称> 加载会话`
      }

      case '/save': {
        const name = arg || `session-${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}`

        // 确保目录存在
        await fileSystem.mkdir(sessionsDir)

        const sessionData = {
          version: 1,
          savedAt: new Date().toISOString(),
          projectRoot,
          skillId: agentSession.skillId,
          compressedSummary: agentSession.compressedSummary,
          history: agentSession.history,
        }

        const result = await fileSystem.writeFile(
          `${sessionsDir}/${name}.json`,
          JSON.stringify(sessionData, null, 2)
        )

        return result.success
          ? `✅ 会话已保存：${name}\n\n📊 包含 ${agentSession.history.length} 条消息`
          : `❌ 保存失败：${result.error}`
      }

      case '/load': {
        if (!arg) return '❌ 请指定会话名称，例如：/load session-2024-01-01\n使用 /sessions 查看所有会话'

        const result = await fileSystem.readFile(`${sessionsDir}/${arg}${arg.endsWith('.json') ? '' : '.json'}`)

        if (!result.success || !result.content) {
          return `❌ 无法读取会话：${arg}\n使用 /sessions 查看所有会话`
        }

        try {
          const data = JSON.parse(result.content)
          const history = (data.history || []).map((h: any) => ({
            ...h,
            timestamp: h.timestamp || Date.now()
          }))

          setAgentSession({
            active: true,
            skillId: data.skillId,
            compressedSummary: data.compressedSummary,
            history,
            tokenCount: history.reduce((sum: number, m: ContextMessage) => sum + estimateTokens(m.content), 0),
          })

          return `✅ 已加载会话：${arg}\n\n📊 加载了 ${history.length} 条消息\n📅 保存时间：${data.savedAt || '未知'}`
        } catch {
          return `❌ 会话文件格式错误：${arg}`
        }
      }

      case '/export': {
        const filename = arg || `chat-export-${Date.now()}.md`

        const content = `# AI 对话记录

**导出时间：** ${new Date().toLocaleString()}
**项目：** ${projectRoot}
**消息数：** ${agentSession.history.length}

---

${agentSession.compressedSummary ? `## 📝 历史摘要\n\n${agentSession.compressedSummary}\n\n---\n\n` : ''}
## 💬 对话内容

${agentSession.history.map((h, i) => `
### ${i + 1}. ${h.role === 'user' ? '👤 用户' : '🤖 AI'}

${h.content}
`).join('\n---\n')}
`

        const result = await fileSystem.writeFile(`${currentDir}/${filename}`, content)
        return result.success
          ? `✅ 已导出到：${filename}\n\n📄 包含 ${agentSession.history.length} 条消息`
          : `❌ 导出失败：${result.error}`
      }

      case '/delete':
      case '/rm': {
        if (!arg) return '❌ 请指定会话名称，例如：/delete session-name\n使用 /sessions 查看所有会话'

        const filename = arg.endsWith('.json') ? arg : `${arg}.json`
        const filepath = `${sessionsDir}/${filename}`

        // 这里需要 fileSystem 支持 delete，暂时用写入空内容模拟
        // 或者提示用户手动删除
        return `⚠️ 请手动删除会话文件：\n${filepath}\n\n使用 /sessions 查看所有会话`
      }

      case '/help': {
        return `🤖 Agent 模式命令

📂 会话管理:
  /sessions       列出所有保存的会话
  /save [名称]    保存当前会话（不填名称自动生成）
  /load <名称>    加载指定会话
  /export [文件]  导出为 Markdown 到当前目录
  /delete <名称>  删除指定会话

⚡ 上下文管理:
  /init          初始化项目上下文
  /compact       压缩对话历史
  /clear         清除对话
  /context       查看上下文信息

🔧 其他:
  /exit          退出 Agent 模式

💡 提示：
- 会话自动保存在 .agent-sessions/ 目录
- 导出为 Markdown 方便分享和备份
- 对话过长时使用 /compact 压缩`
      }

      case '/exit':
        exitAgentMode()
        return ''

      default:
        return `❌ 未知命令：${command}\n输入 /help 查看可用命令`
    }
  }, [agentSession, aiConfig, projectRoot, currentDir, activeNovel, callAI, calculateTokenCount, addOutput, exitAgentMode])

  // 执行本地命令
  const executeLocalCommand = useCallback(async (cmd: string): Promise<string> => {
    const [command, ...rest] = cmd.split(/\s+/)
    const arg = rest.join(' ')

    switch (command) {
      case 'help':
        return `📖 NovelWriter Terminal 帮助

📁 文件操作命令:
  ls [目录]      列出文件和目录
  cat <文件>     查看文件内容
  wc [文件]      统计字数
  cd <目录>      切换目录
  pwd            显示当前目录
  root           返回项目根目录
  clear          清屏
  chapter <名称> 创建新章节
  volume <名称>  创建新卷

🤖 AI 斜杠命令:
  /agent         进入 AI 交互模式
  /outline       生成小说大纲
  /character     角色设计
  /world         世界观构建
  /scene         场景生成
  /dialogue      对话优化
  /review        内容检查
  /name          命名生成
  /help          显示帮助

⚡ Agent 模式内的命令:
  /init         初始化项目上下文
  /compact      压缩对话历史
  /clear        清除对话
  /context      查看上下文信息
  /save [文件]  保存对话记录
  /load <文件>  加载对话记录
  /exit         退出 Agent 模式

💡 示例:
  /agent                    # 进入 AI 对话
  /outline 玄幻小说          # 生成大纲
  /character 女主角 勇敢的剑士  # 设计角色`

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
        return c.success ? `📊 ${arg}: ${c.content.split(/\s+/).length} 字` : `无法读取：${arg}`
      }

      case 'ls': {
        const r = await fileSystem.readdir(arg || currentDir)
        if (!r.success) return '无法读取目录'
        const folders = r.files.filter(f => f.isDirectory)
        const files = r.files.filter(f => !f.isDirectory)
        return `📁 ${folders.map(f => f.name + '/').join(' ') || '(空)'}\n📄 ${files.map(f => f.name).join(' ') || '(空)'}`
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
        if (arg === '..') {
          const p = currentDir.split('/').filter(Boolean)
          p.pop()
          setCurrentDir('/' + p.join('/') || projectRoot)
        } else if (arg === '/') {
          setCurrentDir(projectRoot)
        } else {
          const np = currentDir === '/' ? `/${arg}` : `${currentDir}/${arg}`
          const r = await fileSystem.readdir(np)
          if (r.success) setCurrentDir(np)
          else return `无法访问：${arg}`
        }
        return ''

      case 'pwd':
        return `当前目录：${currentDir}`

      case 'root':
        setCurrentDir(projectRoot)
        return `📁 已返回项目根目录：${projectRoot}`

      case 'clear':
        setOutput([])
        return ''

      case 'cat': {
        if (!arg) return '用法：cat <文件>'
        const c = await fileSystem.readFile(`${currentDir}/${arg}`)
        return c.success && c.content ? c.content.slice(0, 2000) + (c.content.length > 2000 ? '\n...(内容过长)' : '') : `无法读取：${arg}`
      }

      case '':
        return ''

      default:
        return `未知命令：${command}\n输入 help 查看可用命令`
    }
  }, [currentDir, projectRoot, activeNovelPath, updateNovel])

  // 处理 /agent 命令 - 进入 Agent 模式
  const handleEnterAgentMode = useCallback(async (): Promise<string> => {
    setAgentSession({ active: true, history: [], tokenCount: 0 })
    return `🤖 进入 Agent 模式

你现在可以直接与 AI 对话，它会帮助你完成写作任务。
输入 /exit 退出 Agent 模式。

💡 你可以：
- 描述你想要的场景或情节
- 询问角色设计建议
- 讨论剧情发展方向
- 请求修改建议
- 使用 /help 查看所有命令

请开始你的描述：`
  }, [])

  // 处理 /skill:xxx 命令
  const handleSkillCommand = useCallback(async (skillId: string, args: string[]): Promise<string> => {
    return await executeSkill(skillId, args)
  }, [executeSkill])

  // 获取完整帮助
  const getFullHelp = useCallback((): string => {
    return `📖 NovelWriter Terminal 帮助

📁 文件操作命令:
  ls [目录]      列出文件和目录
  cat <文件>     查看文件内容
  wc [文件]      统计字数
  cd <目录>      切换目录
  pwd            显示当前目录
  root           返回项目根目录
  clear          清屏
  chapter <名称> 创建新章节
  volume <名称>  创建新卷

🤖 AI 斜杠命令:
  /agent         进入 AI 交互模式
  /outline       生成小说大纲
  /character     角色设计
  /world         世界观构建
  /scene         场景生成
  /dialogue      对话优化
  /review        内容检查
  /name          命名生成
  /help          显示帮助

⚡ Agent 模式内的命令:

  📂 会话管理:
  /sessions       列出所有保存的会话
  /save [名称]    保存当前会话
  /load <名称>    加载指定会话
  /export [文件]  导出为 Markdown
  /delete <名称>  删除指定会话

  🔧 上下文管理:
  /init          初始化项目上下文
  /compact       压缩对话历史
  /clear         清除对话
  /context       查看上下文信息
  /exit          退出 Agent 模式

💡 示例:
  /agent                    # 进入 AI 对话
  /save my-chat             # 保存当前会话
  /load my-chat             # 加载之前的会话
  /export chat.md           # 导出为 Markdown
  /outline 玄幻小说          # 生成大纲`
  }, [])

  // 主命令处理器
  const processCommand = useCallback(async (cmd: string): Promise<{ result: string; type: CommandOutput['type'] }> => {
    const trimmedCmd = cmd.trim()

    // Agent 模式下的处理
    if (agentSession.active) {
      // Agent 模式下的斜杠命令
      if (trimmedCmd.startsWith('/')) {
        const response = await handleAgentSlashCommand(trimmedCmd)
        return { result: response, type: response.startsWith('❌') ? 'error' : 'success' }
      }

      // 普通对话
      if (trimmedCmd === 'exit' || trimmedCmd === 'quit') {
        exitAgentMode()
        return { result: '', type: 'system' }
      }

      // 继续对话
      const response = await continueAgentSession(trimmedCmd)
      return { result: response, type: 'ai' }
    }

    // 非 Agent 模式下的斜杠命令
    if (trimmedCmd.startsWith('/')) {
      // /agent - 进入 Agent 模式
      if (trimmedCmd === '/agent' || trimmedCmd === '/ai') {
        const result = await handleEnterAgentMode()
        return { result, type: 'success' }
      }

      // /skill:xxx - 执行技能
      if (trimmedCmd.startsWith('/skill:')) {
        const parts = trimmedCmd.slice(7).split(/\s+/)
        const skillId = parts[0]
        const args = parts.slice(1).filter(Boolean)
        const result = await handleSkillCommand(skillId, args)
        return { result, type: result.startsWith('❌') ? 'error' : 'success' }
      }

      // 直接的技能命令，如 /outline, /character 等
      const skillCommands = ['outline', 'explore', 'character', 'world', 'scene', 'dialogue', 'review', 'name']
      const cmdWithoutSlash = trimmedCmd.slice(1).split(/\s+/)[0]
      if (skillCommands.includes(cmdWithoutSlash)) {
        const parts = trimmedCmd.slice(1).split(/\s+/)
        const skillId = parts[0]
        const args = parts.slice(1).filter(Boolean)
        const result = await handleSkillCommand(skillId, args)
        return { result, type: result.startsWith('❌') ? 'error' : 'success' }
      }

      // /help
      if (trimmedCmd === '/help') {
        return { result: getFullHelp(), type: 'text' }
      }

      return { result: `❌ 未知命令：${trimmedCmd}\n输入 /help 查看可用命令`, type: 'error' }
    }

    // 本地命令
    const result = await executeLocalCommand(trimmedCmd)
    return { result, type: result.startsWith('❌') ? 'error' : result.startsWith('✅') ? 'success' : 'text' }
  }, [agentSession.active, handleEnterAgentMode, handleAgentSlashCommand, handleSkillCommand, exitAgentMode, continueAgentSession, executeLocalCommand, getFullHelp])

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    // 允许复制
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
      const selection = window.getSelection()
      if (selection && selection.toString().length > 0) return
    }

    if (e.key === 'Enter') {
      e.preventDefault()
      const cmd = input.trim()
      if (!cmd) return

      setCommandHistory(prev => {
        const newHistory = [...prev.slice(-99), cmd]
        terminalState.commandHistory = newHistory
        return newHistory
      })
      setHistoryIndex(-1)
      addOutput('text', `➜ ${cmd}`)
      setIsProcessing(true)

      const { result, type } = await processCommand(cmd)
      if (result) addOutput(type, result)

      setInput('')
      setSavedInput('')
      setIsProcessing(false)
      setTimeout(() => outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight, behavior: 'smooth' }), 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (commandHistory.length > 0) {
        if (historyIndex === -1) {
          setSavedInput(input)
        }
        const ni = historyIndex === -1 ? commandHistory.length - 1 : Math.max(0, historyIndex - 1)
        setHistoryIndex(ni)
        setInput(commandHistory[ni])
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (historyIndex !== -1) {
        const ni = historyIndex + 1
        if (ni >= commandHistory.length) {
          setHistoryIndex(-1)
          setInput(savedInput)
        } else {
          setHistoryIndex(ni)
          setInput(commandHistory[ni])
        }
      }
    }
  }

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight })
  }, [output])

  // 获取提示符
  const getPrompt = () => {
    if (agentSession.active) {
      return agentSession.skillId ? `(${agentSession.skillId})` : '(agent)'
    }
    return currentDir.replace(projectRoot, '') || '/'
  }

  // 帮助面板是否展开
  const [helpExpanded, setHelpExpanded] = useState(true)

  // 点击命令快速填入
  const quickFill = (cmd: string) => {
    setInput(cmd)
    inputRef.current?.focus()
  }

  return (
    <div className="h-full flex bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm">
      {/* 主终端区域 */}
      <div className="flex-1 flex flex-col min-w-0">
        <div ref={outputRef} className="flex-1 overflow-auto p-2 space-y-1" style={{ userSelect: 'text', WebkitUserSelect: 'text' }}>
          {output.length === 0 && (
            <div className="text-[#6a9955]">
              <p>📝 NovelWriter Terminal</p>
              <p>输入 help 查看命令，ws 进入 Agent 模式</p>
            </div>
          )}
          {output.map((entry, i) => (
            <div key={i} className={
              entry.type === 'error' ? 'text-[#f44747]' :
              entry.type === 'success' ? 'text-[#6a9955]' :
              entry.type === 'system' ? 'text-[#569cd6]' :
              entry.type === 'ai' ? 'text-[#ce9178]' : ''
            }>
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
            <span className={agentSession.active ? 'text-[#ce9178]' : 'text-[#569cd6]'}>
              {agentSession.active ? '🤖' : '➜'}
            </span>
            <span className="text-[#4ec9b0]">{getPrompt()}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 bg-transparent border-none outline-none text-[#d4d4d4] caret-[#d4d4d4]"
              disabled={isProcessing}
              placeholder={agentSession.active ? "输入内容与 AI 对话，exit 退出..." : ""}
            />
          </div>
        </div>
        <div className="h-6 border-t border-[#3c3c3c] flex items-center justify-between px-2 text-xs text-[#808080]">
          <div className="flex items-center gap-4">
            <span>📁 {projectRoot || '/'}</span>
            {agentSession.active && <span className="text-[#ce9178]">🤖 Agent 模式</span>}
          </div>
          <div>
            {agentSession.active ? 'exit 退出 Agent' : 'ws 进入 Agent · ↑↓ 历史'}
          </div>
        </div>
      </div>

      {/* 右侧帮助面板 */}
      <div
        className={`border-l border-[#3c3c3c] bg-[#252526] flex flex-col transition-all duration-200 ${helpExpanded ? 'w-48' : 'w-8'}`}
      >
        {helpExpanded ? (
          <>
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#3c3c3c] text-[#808080] text-xs">
              <span>命令参考</span>
              <button
                onClick={() => setHelpExpanded(false)}
                className="hover:text-[#d4d4d4] px-1"
                title="收起"
              >
                ▶
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2 space-y-3 text-xs">
              {/* 基础命令 */}
              <div>
                <div className="text-[#569cd6] mb-1 font-bold">📁 文件操作</div>
                {[
                  { cmd: 'ls', desc: '列出文件' },
                  { cmd: 'cat <文件>', desc: '查看文件' },
                  { cmd: 'wc', desc: '统计字数' },
                  { cmd: 'cd <目录>', desc: '切换目录' },
                  { cmd: 'chapter <名>', desc: '新建章节' },
                  { cmd: 'volume <名>', desc: '新建卷' },
                ].map(item => (
                  <div
                    key={item.cmd}
                    className="flex items-center gap-1 py-0.5 cursor-pointer hover:bg-[#3c3c3c] rounded px-1"
                    onClick={() => quickFill(item.cmd)}
                  >
                    <code className="text-[#ce9178]">{item.cmd}</code>
                    <span className="text-[#808080] ml-auto">{item.desc}</span>
                  </div>
                ))}
              </div>

              {/* AI 斜杠命令 */}
              <div>
                <div className="text-[#6a9955] mb-1 font-bold">🤖 AI 命令</div>
                {[
                  { cmd: '/agent', desc: '进入AI对话' },
                  { cmd: '/outline', desc: '生成大纲' },
                  { cmd: '/character', desc: '角色设计' },
                  { cmd: '/world', desc: '世界观构建' },
                  { cmd: '/scene', desc: '场景生成' },
                  { cmd: '/dialogue', desc: '对话优化' },
                  { cmd: '/review', desc: '内容检查' },
                  { cmd: '/name', desc: '命名生成' },
                ].map(item => (
                  <div
                    key={item.cmd}
                    className="flex items-center gap-1 py-0.5 cursor-pointer hover:bg-[#3c3c3c] rounded px-1"
                    onClick={() => quickFill(item.cmd + ' ')}
                    title={`用法：${item.cmd} [参数]`}
                  >
                    <code className="text-[#dcdcaa]">{item.cmd}</code>
                    <span className="text-[#808080] ml-auto">{item.desc}</span>
                  </div>
                ))}
              </div>

              {/* Agent 会话管理 - 始终显示 */}
              <div>
                <div className="text-[#c586c0] mb-1 font-bold">📂 会话管理</div>
                {agentSession.active ? (
                  <>
                    {[
                      { cmd: '/sessions', desc: '列出会话' },
                      { cmd: '/save', desc: '保存会话' },
                      { cmd: '/load', desc: '加载会话' },
                      { cmd: '/export', desc: '导出Markdown' },
                    ].map(item => (
                      <div
                        key={item.cmd}
                        className="flex items-center gap-1 py-0.5 cursor-pointer hover:bg-[#3c3c3c] rounded px-1"
                        onClick={() => quickFill(item.cmd + ' ')}
                      >
                        <code className="text-[#dcdcaa]">{item.cmd}</code>
                        <span className="text-[#808080] ml-auto">{item.desc}</span>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="text-[#808080] text-[10px] py-1">
                    输入 <code className="text-[#dcdcaa]">/agent</code> 进入 AI 模式
                  </div>
                )}
              </div>

              {/* Agent 上下文控制 */}
              {agentSession.active && (
                <div>
                  <div className="text-[#c586c0] mb-1 font-bold">⚡ 上下文</div>
                  {[
                    { cmd: '/init', desc: '初始化项目' },
                    { cmd: '/compact', desc: '压缩历史' },
                    { cmd: '/clear', desc: '清除对话' },
                    { cmd: '/context', desc: '查看信息' },
                    { cmd: '/exit', desc: '退出Agent' },
                  ].map(item => (
                    <div
                      key={item.cmd}
                      className="flex items-center gap-1 py-0.5 cursor-pointer hover:bg-[#3c3c3c] rounded px-1"
                      onClick={() => quickFill(item.cmd)}
                    >
                      <code className="text-[#dcdcaa]">{item.cmd}</code>
                      <span className="text-[#808080] ml-auto">{item.desc}</span>
                    </div>
                  ))}
                  <div className="text-[#808080] mt-2 text-[10px] border-t border-[#3c3c3c] pt-1">
                    tokens: {Math.round(calculateTokenCount() / 1000)}k
                  </div>
                </div>
              )}

              {/* 快捷键 */}
              <div>
                <div className="text-[#c586c0] mb-1 font-bold">⌨️ 快捷键</div>
                <div className="text-[#808080] space-y-0.5 px-1">
                  <div>↑↓ 浏览历史</div>
                  <div>Tab 补全</div>
                  <div>Ctrl+C 复制</div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <button
            onClick={() => setHelpExpanded(true)}
            className="h-full flex items-center justify-center text-[#808080] hover:text-[#d4d4d4] text-xs"
            title="展开命令参考"
          >
            ◀
          </button>
        )}
      </div>
    </div>
  )
}
