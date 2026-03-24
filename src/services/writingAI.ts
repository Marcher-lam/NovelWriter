/**
 * 写作 AI 工具系统 - 交互式流程设计
 * 参考 OpenSpec 的 spec-driven 工作流
 * 
 * 特点：
 * 1. 多轮对话交互收集信息
 * 2. 分步骤执行任务
 * 3. 读取/写入文件
 * 4. 交叉验证和检查
 * 5. 输出结构化文档
 */

import { invoke } from '@tauri-apps/api/core'
import { fileSystem } from '@/services/fileSystem'

export interface WritingAIConfig {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

export interface ToolContext {
  novelTitle?: string
  projectRoot: string
  currentChapter?: string
  existingContent?: string
}

// ============================================================================
// 交互式写作工具定义
// ============================================================================

/**
 * 大纲生成工作流 - 分步骤交互
 */
export class OutlineWorkflow {
  private step: number = 0
  private data: Record<string, any> = {}
  
  async run(args: string[], config: WritingAIConfig, context: ToolContext): Promise<string> {
    const steps = [
      { name: 'core', prompt: this.getCorePrompt },
      { name: 'characters', prompt: this.getCharactersPrompt },
      { name: 'plot', prompt: this.getPlotPrompt },
      { name: 'chapters', prompt: this.getChaptersPrompt },
      { name: 'final', prompt: () => this.getFinalPrompt() },
    ]

    if (args[0] === '--continue' && this.step > 0 && this.step < steps.length) {
      return await this.executeStep(steps[this.step], args.slice(1), config, context)
    }

    this.step = 0
    this.data = {}
    
    const results: string[] = []
    for (const step of steps) {
      const result = await this.executeStep(step, args, config, context)
      if (result.startsWith('❌')) return result
      results.push(result)
      this.step++
    }

    return results.join('\n\n---\n\n')
  }

  private async executeStep(
    step: { name: string; prompt: (args: string[]) => string },
    args: string[],
    config: WritingAIConfig,
    context: ToolContext
  ): Promise<string> {
    const prompt = step.prompt(args)
    
    try {
      const result = await this.callAI(prompt, config)
      this.data[step.name] = result
      return `✅ 步骤 ${this.step + 1}/5: ${step.name} 完成\n\n${result}`
    } catch (error) {
      return `❌ 步骤 ${this.step + 1} 失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  private getCorePrompt(args: string[]): string {
    return `你是一位专业的小说策划师。请帮我确定小说的核心信息。

${args.length > 0 ? `用户输入：${args.join(' ')}\n\n` : ''}
请询问以下问题（如果用户已提供信息则确认）：
1. 小说类型/题材（玄幻、都市、科幻等）
2. 核心主题（一句话概括）
3. 目标读者群体
4. 预计篇幅（万字）
5. 故事基调（轻松、严肃、暗黑等）

请逐一询问，等待用户回答后再继续下一步。`
  }

  private getCharactersPrompt(args: string[]): string {
    return `现在请帮我设计主要角色。

基于之前的核心信息，请询问：
1. 主角（姓名、年龄、身份、核心特质）
2. 主要配角（2-3 个）
3. 反派角色（如果有）
4. 角色之间的关系

请逐一询问关键信息。`
  }

  private getPlotPrompt(args: string[]): string {
    return `现在请帮我设计主线剧情。

请询问并确定：
1. 故事起点（初始情境）
2. 激励事件（打破平衡的事件）
3. 主要冲突（核心矛盾）
4. 高潮点
5. 结局方向

请逐一询问。`
  }

  private getChaptersPrompt(args: string[]): string {
    return `现在请帮我规划章节结构。

请设计：
1. 分卷规划（如有）
2. 每卷/部分的章节数
3. 每章的核心事件（一句话概括）
4. 重要伏笔和呼应点

请输出完整的章节大纲表格。`
  }

  private getFinalPrompt(): string {
    const allInfo = Object.entries(this.data)
      .filter(([key]) => key !== 'output')
      .map(([key, value]) => `## ${key}\n${value}`)
      .join('\n\n')

    return `现在请整合所有信息，输出完整的大纲文档。

${allInfo}

请直接输出完整 Markdown 文档。`
  }

  private async callAI(prompt: string, config: WritingAIConfig): Promise<string> {
    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: config.maxTokens,
      temperature: config.temperature,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    return (result as any).choices?.[0]?.message?.content || ''
  }
}

/**
 * 文件检查/交叉验证工作流
 */
export class ValidationWorkflow {
  async run(args: string[], config: WritingAIConfig, context: ToolContext): Promise<string> {
    const filePath = args[0]
    
    if (!filePath) {
      return '❌ 请指定要检查的文件路径\n用法：/ws:validate <文件路径>'
    }

    try {
      const fileResult = await fileSystem.readFile(`${context.projectRoot}/${filePath}`)
      if (!fileResult.success || !fileResult.content) {
        return `❌ 无法读取文件：${filePath}`
      }

      const content = fileResult.content
      const analysis = await this.analyzeContent(content, config)
      const crossCheck = await this.crossValidate(filePath, content, context, config)

      return `📋 检查报告：${filePath}

## 内容分析
${analysis}

## 交叉验证
${crossCheck}

## 建议
- 检查时间线是否连贯
- 检查角色行为是否符合设定
- 检查伏笔是否有呼应
- 检查节奏是否合理`
    } catch (error) {
      return `❌ 检查失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  private async analyzeContent(content: string, config: WritingAIConfig): Promise<string> {
    const prompt = `请分析以下小说章节内容：

${content.slice(0, 8000)}

请从以下角度分析：
1. 情节连贯性
2. 角色一致性
3. 节奏把控
4. 对话自然度
5. 描写效果
6. 存在的问题

请逐一分析。`

    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: config.maxTokens,
      temperature: 0.5,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    return (result as any).choices?.[0]?.message?.content || ''
  }

  private async crossValidate(
    filePath: string,
    content: string,
    context: ToolContext,
    config: WritingAIConfig
  ): Promise<string> {
    // 尝试读取同目录下的其他文件进行交叉验证
    const dirPath = filePath.substring(0, filePath.lastIndexOf('/'))
    const dirResult = await fileSystem.readdir(`${context.projectRoot}/${dirPath}`)
    
    if (!dirResult.success || !dirResult.files) {
      return '无法读取目录进行交叉验证'
    }

    const relatedFiles = dirResult.files
      .filter(f => !f.isDirectory && f.name !== filePath && (f.name.endsWith('.md') || f.name.endsWith('.txt')))
      .slice(0, 3) // 最多检查 3 个相关文件

    if (relatedFiles.length === 0) {
      return '没有找到相关文件进行交叉验证'
    }

    const prompt = `请检查以下内容是否存在矛盾或不一致：

当前文件内容摘要：
${content.slice(0, 2000)}

请检查：
1. 时间线是否与前后章节连贯
2. 角色设定是否一致
3. 情节是否有逻辑漏洞
4. 伏笔是否有呼应

发现任何问题请指出。`

    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: config.maxTokens,
      temperature: 0.3,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    return (result as any).choices?.[0]?.message?.content || ''
  }
}

/**
 * 交互式修改工作流
 */
export class ModifyWorkflow {
  private step: number = 0
  private data: Record<string, any> = {}

  async run(args: string[], config: WritingAIConfig, context: ToolContext): Promise<string> {
    const steps = [
      { name: 'target', prompt: this.getTargetPrompt },
      { name: 'issue', prompt: this.getIssuePrompt },
      { name: 'solution', prompt: this.getSolutionPrompt },
      { name: 'apply', prompt: this.getApplyPrompt },
    ]

    if (args[0] === '--continue' && this.step > 0) {
      return await this.executeStep(steps[this.step], args.slice(1), config, context)
    }

    this.step = 0
    this.data = {}
    
    const results: string[] = []
    for (const step of steps) {
      const result = await this.executeStep(step, args, config, context)
      if (result.startsWith('❌')) return result
      results.push(result)
      this.step++
    }

    return results.join('\n\n---\n\n')
  }

  private async executeStep(
    step: { name: string; prompt: (args: string[]) => string },
    args: string[],
    config: WritingAIConfig,
    context: ToolContext
  ): Promise<string> {
    const prompt = step.prompt(args)
    
    try {
      const result = await this.callAI(prompt, config)
      this.data[step.name] = result
      return `✅ 步骤 ${this.step + 1}/4: ${step.name}\n\n${result}`
    } catch (error) {
      return `❌ 步骤 ${this.step + 1} 失败：${error instanceof Error ? error.message : String(error)}`
    }
  }

  private getTargetPrompt(_args: string[]): string {
    return `请帮我确定要修改的内容。

请询问：
1. 要修改的章节/段落
2. 当前存在的问题
3. 期望达到的效果

请逐一确认。`
  }

  private getIssuePrompt(_args: string[]): string {
    return `现在请分析具体问题。

请询问并确定：
1. 具体问题类型（节奏、对话、描写等）
2. 问题表现
3. 问题原因

请逐一确认。`
  }

  private getSolutionPrompt(_args: string[]): string {
    return `现在请提供修改方案。

基于之前的问题分析，请提供：
1. 具体修改建议（2-3 个方案）
2. 各方案优缺点
3. 推荐方案及理由

请等待用户选择。`
  }

  private async getApplyPrompt(args: string[]): Promise<string> {
    return `现在请根据用户选择的方案，输出修改后的内容。

请输出完整的修改后文本，保持原文风格一致。`
  }

  private async callAI(prompt: string, config: WritingAIConfig): Promise<string> {
    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: config.maxTokens,
      temperature: config.temperature,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    return (result as any).choices?.[0]?.message?.content || ''
  }
}

// ============================================================================
// 命令注册和执行
// ============================================================================

export interface WritingCommand {
  name: string
  description: string
  usage: string
  workflow: 'outline' | 'validate' | 'modify' | 'explore' | 'character' | 'world'
  run: (args: string[], config: WritingAIConfig, context: ToolContext) => Promise<string>
}

export const WRITING_COMMANDS: WritingCommand[] = [
  {
    name: 'outline',
    description: '生成大纲（交互式）',
    usage: '/ws:outline [--continue]',
    workflow: 'outline',
    run: async (args, config, context) => {
      const workflow = new OutlineWorkflow()
      return await workflow.run(args, config, context)
    },
  },
  {
    name: 'validate',
    description: '检查/交叉验证',
    usage: '/ws:validate <文件路径>',
    workflow: 'validate',
    run: async (args, config, context) => {
      const workflow = new ValidationWorkflow()
      return await workflow.run(args, config, context)
    },
  },
  {
    name: 'modify',
    description: '交互式修改',
    usage: '/ws:modify [--continue]',
    workflow: 'modify',
    run: async (args, config, context) => {
      const workflow = new ModifyWorkflow()
      return await workflow.run(args, config, context)
    },
  },
  {
    name: 'explore',
    description: '探索剧情',
    usage: '/ws:explore [方向]',
    workflow: 'explore',
    run: async (args, config, context) => {
      return await simpleAICommand(
        `你是一位故事策划师。请帮我探索剧情可能性。

${args.length > 0 ? `探索方向：${args.join(' ')}\n\n` : ''}
小说：${context.novelTitle || '未命名'}

请提供：
1. 3-5 个可能的剧情发展方向
2. 每个方向的优缺点
3. 推荐方向及理由
4. 可能带来的冲突和张力`,
        config
      )
    },
  },
  {
    name: 'character',
    description: '角色设计',
    usage: '/ws:character [角色信息]',
    workflow: 'character',
    run: async (args, config, context) => {
      return await simpleAICommand(
        `你是一位人物塑造专家。请帮我设计/分析角色。

${args.length > 0 ? `角色信息：${args.join(' ')}\n\n` : ''}
小说：${context.novelTitle || '未命名'}

请提供：
1. 基本信息（姓名、年龄、职业、外貌）
2. 性格特征（核心特质、优点、缺点）
3. 背景故事（关键经历、创伤、成就）
4. 动机和目标
5. 人物弧线
6. 关系网络
7. 典型对话风格
8. 标志性动作/习惯`,
        config
      )
    },
  },
  {
    name: 'world',
    description: '世界观构建',
    usage: '/ws:world [世界元素]',
    workflow: 'world',
    run: async (args, config, context) => {
      return await simpleAICommand(
        `你是一位世界观构建大师。请帮助我构建/完善世界观。

${args.length > 0 ? `构建需求：${args.join(' ')}\n\n` : ''}
小说：${context.novelTitle || '未命名'}

请从以下维度构建：
1. 地理环境
2. 社会结构
3. 文化习俗
4. 经济体系
5. 科技/魔法水平
6. 历史背景
7. 种族/势力
8. 与故事的关联`,
        config
      )
    },
  },
]

async function simpleAICommand(prompt: string, config: WritingAIConfig): Promise<string> {
  try {
    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: config.maxTokens,
      temperature: config.temperature,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    return (result as any).choices?.[0]?.message?.content || 'No response'
  } catch (error) {
    return `❌ 执行失败：${error instanceof Error ? error.message : String(error)}`
  }
}

export function getCommandHelp(): string {
  return `📝 写作 AI 工具命令 (/ws:command [参数])

🔄 交互式工作流:
  /ws:outline       生成大纲（5 步交互）
  /ws:modify        交互式修改（4 步）
  /ws:validate      检查/交叉验证

⚡ 快速命令:
  /ws:explore       探索剧情
  /ws:character     角色设计
  /ws:world         世界观构建

💡 提示:
- 交互式命令支持 --continue 继续上一步
- 命令会调用 AI 模型生成内容
- 参数越详细，结果越精准`
}
