/**
 * 写作技能系统 - Agent CLI Skill 架构
 * 参考 Claude Code 和 OpenSpec 的 skill 设计
 *
 * 特点：
 * 1. 每个 skill 是独立的任务单元
 * 2. 支持交互式多轮对话
 * 3. 可读取/写入文件
 * 4. 结构化输出
 * 5. 支持上下文压缩和管理
 */

import { invoke } from '@tauri-apps/api/core'
import { fileSystem } from '@/services/fileSystem'

export interface SkillContext {
  novelTitle?: string
  projectRoot: string
  currentDir: string
  existingContent?: string
  sendMessage: (msg: string) => void
  askUser: (question: string) => Promise<string>
}

export interface WritingSkill {
  id: string
  name: string
  description: string
  usage: string
  examples: string[]
  run: (args: string[], context: SkillContext) => Promise<string>
}

// ============================================================================
// 上下文压缩
// ============================================================================

export interface ContextMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
}

export interface CompressedContext {
  summary: string
  keyPoints: string[]
  tokenEstimate: number
  originalLength: number
}

// 估算 token 数量（简单估算：中文约 2 字符/token，英文约 4 字符/token）
export function estimateTokens(text: string): number {
  const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length
  const otherChars = text.length - chineseChars
  return Math.ceil(chineseChars / 2 + otherChars / 4)
}

// 压缩对话历史
export async function compressContext(
  messages: ContextMessage[],
  config: { baseUrl: string; apiKey: string; model: string; maxTokens: number; temperature: number }
): Promise<CompressedContext> {
  const fullText = messages.map(m => `${m.role}: ${m.content}`).join('\n\n')

  const prompt = `请将以下对话历史压缩为一个简洁的摘要，保留关键信息：

${fullText}

请按以下格式输出：

## 摘要
[用 2-3 句话概括对话主要内容]

## 关键点
- [列出 3-5 个关键决定、信息或结论]
- [...]
- [...]

## 待办/下一步
- [如果有未完成的任务，列出]`

  try {
    const baseUrl = config.baseUrl.replace(/\/v1\/?$/, '')
    const result = await invoke('call_ai_api', {
      baseUrl,
      apiKey: config.apiKey || null,
      model: config.model,
      messages: [{ role: 'user', content: prompt }],
      maxTokens: 1000,
      temperature: 0.3,
      endpoint: '/v1/chat/completions',
      isLmstudio: null,
    })
    const summary = (result as any).choices?.[0]?.message?.content || ''

    // 提取关键点
    const keyPointsMatch = summary.match(/## 关键点\n([\s\S]*?)(?=\n## |$)/)
    const keyPoints = keyPointsMatch
      ? keyPointsMatch[1].split('\n').filter(l => l.trim().startsWith('-')).map(l => l.trim())
      : []

    return {
      summary,
      keyPoints,
      tokenEstimate: estimateTokens(summary),
      originalLength: messages.length,
    }
  } catch (error) {
    return {
      summary: '压缩失败',
      keyPoints: [],
      tokenEstimate: 0,
      originalLength: messages.length,
    }
  }
}

// ============================================================================
// 内置 Agent 命令
// ============================================================================

export const AGENT_COMMANDS = {
  init: {
    id: '/init',
    name: '初始化项目',
    description: '分析项目结构，生成项目上下文文件',
    help: '/init - 分析当前小说项目，生成 .novelctx 文件，帮助 AI 更好理解项目',
  },
  compact: {
    id: '/compact',
    name: '压缩上下文',
    description: '压缩对话历史，保留关键信息',
    help: '/compact - 当对话过长时，压缩历史记录以释放上下文空间',
  },
  clear: {
    id: '/clear',
    name: '清除对话',
    description: '清除当前对话历史',
    help: '/clear - 清空 Agent 对话历史，开始新对话',
  },
  context: {
    id: '/context',
    name: '查看上下文',
    description: '显示当前对话的上下文信息',
    help: '/context - 查看当前对话的 token 估算和历史消息数',
  },
  save: {
    id: '/save',
    name: '保存对话',
    description: '保存当前对话到文件',
    help: '/save [文件名] - 保存对话记录到指定文件',
  },
  load: {
    id: '/load',
    name: '加载对话',
    description: '从文件加载之前的对话',
    help: '/load <文件名> - 加载之前保存的对话记录',
  },
  help: {
    id: '/help',
    name: '帮助',
    description: '显示 Agent 命令帮助',
    help: '/help - 显示所有可用的 Agent 命令',
  },
}

export function getAgentCommandsHelp(): string {
  const commands = Object.values(AGENT_COMMANDS)
    .map(c => `  ${c.id.padEnd(12)} ${c.description}`)
    .join('\n')

  return `🤖 Agent 命令

${commands}

💡 提示：
- 这些命令只能在 Agent 模式下使用
- 先输入 ws 进入 Agent 模式
- /compact 可以在对话过长时压缩上下文`
}

// 生成项目初始化 prompt
export function getInitPrompt(projectRoot: string, novelTitle?: string): string {
  return `你是一位小说项目分析师。请分析当前小说项目并生成项目上下文文件。

项目路径：${projectRoot}
小说名称：${novelTitle || '未知'}

请分析项目的：
1. 整体结构（分卷、章节数量）
2. 已有内容的主题和风格
3. 主要角色（如果能从内容中提取）
4. 世界观设定（如果有）
5. 当前的写作进度

然后生成一个 .novelctx.md 文件，包含：
- 项目概览
- 角色设定摘要
- 世界观摘要
- 剧情进度
- 写作风格指南

请输出完整的 .novelctx.md 文件内容：`
}

// ============================================================================
// AI 调用基础能力
// ============================================================================

interface AIConfig {
  baseUrl: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

async function callAI(prompt: string, config: AIConfig): Promise<string> {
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

// ============================================================================
// 技能定义
// ============================================================================

export const WRITING_SKILLS: WritingSkill[] = [
  {
    id: 'outline',
    name: '大纲生成',
    description: '生成交互式小说大纲',
    usage: 'outline [题材或描述]',
    examples: ['outline', 'outline 玄幻修仙小说'],
    run: async (args, ctx) => {
      const prompt = `你是一位专业的小说策划师。请帮我生成小说大纲。

小说：${ctx.novelTitle || '未命名'}
${args.length > 0 ? `题材/方向：${args.join(' ')}` : ''}

请按以下结构输出大纲：

# 小说大纲

## 一、核心信息
- 类型：
- 主题：
- 基调：
- 目标读者：
- 预计篇幅：

## 二、主要角色
### 主角
- 姓名：
- 年龄：
- 身份：
- 核心特质：
- 成长弧线：

### 配角（2-3人）
- 名字/关系/特点

### 反派（如有）
- 名字/动机/特点

## 三、主线剧情
### 起源
- 初始情境：

### 激励事件
- 打破平衡的事件：

### 核心冲突
- 主要矛盾：

### 高潮
- 关键转折点：

### 结局
- 最终走向：

## 四、章节规划
| 卷 | 章节 | 核心事件 |
|---|---|---|
| 第一卷 | 1-10 | xxx |
| ... | ... | ... |

## 五、伏笔设计
- 重要伏笔及呼应点

请根据以上结构生成完整大纲。`
      return prompt
    },
  },
  {
    id: 'explore',
    name: '剧情探索',
    description: '探索剧情发展方向',
    usage: 'explore [方向或问题]',
    examples: ['explore', 'explore 主角如何获得力量'],
    run: async (args, ctx) => {
      const prompt = `你是一位故事策划师。请帮我探索剧情可能性。

小说：${ctx.novelTitle || '未命名'}
${args.length > 0 ? `探索方向：${args.join(' ')}` : '请提供几个可能的剧情发展方向'}

请提供：
1. **3-5 个可能的发展方向**
   - 每个方向的核心设定
   - 潜在的冲突和张力
   - 对后续剧情的影响

2. **推荐方案**
   - 推荐哪个方向
   - 推荐理由

3. **注意事项**
   - 需要避免的陷阱
   - 建议铺垫的元素`
      return prompt
    },
  },
  {
    id: 'character',
    name: '角色设计',
    description: '设计或分析角色',
    usage: 'character [角色信息]',
    examples: ['character', 'character 女主角，聪明勇敢的侦探'],
    run: async (args, ctx) => {
      const prompt = `你是一位人物塑造专家。请帮我设计/分析角色。

小说：${ctx.novelTitle || '未命名'}
${args.length > 0 ? `角色信息：${args.join(' ')}` : '请设计一个新角色'}

请提供完整的角色档案：

# 角色档案

## 基本信息
- **姓名**：
- **年龄**：
- **性别**：
- **职业/身份**：
- **外貌特征**：

## 性格特征
- **核心特质**：
- **优点**：
- **缺点**：
- **恐惧/弱点**：

## 背景故事
- **出身背景**：
- **关键经历**：
- **创伤/成就**：

## 动机与目标
- **表面目标**：
- **深层动机**：
- **核心欲望**：

## 人物弧线
- **起点状态**：
- **转变契机**：
- **终点状态**：

## 关系网络
- **与主角的关系**：
- **与其他角色的关系**：

## 特色元素
- **标志性动作/习惯**：
- **口头禅/说话风格**：
- **独特魅力点**：`
      return prompt
    },
  },
  {
    id: 'world',
    name: '世界观构建',
    description: '构建或完善世界观',
    usage: 'world [世界元素]',
    examples: ['world', 'world 魔法学院设定', 'world 修仙体系'],
    run: async (args, ctx) => {
      const prompt = `你是一位世界观构建大师。请帮助我构建/完善世界观。

小说：${ctx.novelTitle || '未命名'}
${args.length > 0 ? `构建需求：${args.join(' ')}` : ''}

请从以下维度构建完整世界观：

# 世界观设定

## 一、基础框架
### 地理环境
- 主要区域/地点
- 地理特点
- 重要地标

### 时间线
- 历史分期
- 重要事件
- 当前时代背景

## 二、社会结构
### 政治体系
- 权力结构
- 主要势力
- 冲突关系

### 经济体系
- 资源分布
- 贸易关系
- 货币系统

### 社会阶层
- 阶级划分
- 流动机制
- 矛盾焦点

## 三、文化要素
### 价值观
- 核心信念
- 道德准则
- 禁忌事项

### 习俗传统
- 重要节日
- 仪式典礼
- 日常习俗

### 宗教信仰
- 主要信仰
- 神话传说
- 宗教组织

## 四、力量体系（如适用）
### 力量来源
- 获得方式
- 限制条件
- 代价风险

### 力量层级
- 等级划分
- 晋升条件
- 巅峰境界

### 力量应用
- 常见用法
- 战斗应用
- 日常生活

## 五、与故事的关联
- 对主角的影响
- 对剧情的推动
- 潜在的冲突点`
      return prompt
    },
  },
  {
    id: 'scene',
    name: '场景生成',
    description: '生成具体场景描写',
    usage: 'scene <场景描述>',
    examples: ['scene 战斗场面', 'scene 两人初次相遇'],
    run: async (args, ctx) => {
      if (args.length === 0) {
        return '请提供场景描述，例如：scene 两人初次相遇'
      }
      const prompt = `你是一位小说场景描写专家。请帮我生成场景。

小说：${ctx.novelTitle || '未命名'}
场景描述：${args.join(' ')}

请生成一段生动的场景描写，要求：
1. **环境渲染** - 用感官细节营造氛围
2. **动作描写** - 流畅自然的动作
3. **对话设计** - 符合角色性格的对话
4. **心理活动** - 适当的心理描写
5. **节奏把控** - 张弛有度的节奏

请直接输出场景内容（不要输出结构说明）：`
      return prompt
    },
  },
  {
    id: 'dialogue',
    name: '对话优化',
    description: '优化对话内容和风格',
    usage: 'dialogue <对话内容或要求>',
    examples: ['dialogue 让对话更自然', 'dialogue 两个高手的对决对话'],
    run: async (args, ctx) => {
      if (args.length === 0) {
        return '请提供对话内容或要求，例如：dialogue 让对话更自然'
      }
      const prompt = `你是对话优化专家。请帮我优化对话。

小说：${ctx.novelTitle || '未命名'}
需求：${args.join(' ')}

请优化后的对话，确保：
1. **符合角色性格** - 每个人的说话风格要有特点
2. **自然流畅** - 避免生硬和说教
3. **信息传递** - 自然地传递必要信息
4. **潜台词** - 话中有话，增加深度
5. **节奏感** - 长短句交替，张弛有度

请输出优化后的对话：`
      return prompt
    },
  },
  {
    id: 'review',
    name: '内容检查',
    description: '检查内容的连贯性和质量',
    usage: 'review <文件路径或内容>',
    examples: ['review 第一章.md', 'review 检查逻辑问题'],
    run: async (args, ctx) => {
      let content = ''
      let filePath = ''

      if (args.length > 0 && (args[0].endsWith('.md') || args[0].endsWith('.txt'))) {
        filePath = args[0]
        const result = await fileSystem.readFile(`${ctx.currentDir}/${filePath}`)
        if (result.success && result.content) {
          content = result.content
        } else {
          return `❌ 无法读取文件：${filePath}`
        }
      } else {
        return `请指定要检查的文件，例如：review 第一章.md`
      }

      const prompt = `你是小说编辑和内容审核专家。请检查以下内容。

小说：${ctx.novelTitle || '未命名'}
文件：${filePath}

内容：
${content.slice(0, 8000)}

请从以下角度检查并给出具体建议：

## 检查报告

### 1. 情节连贯性
- 时间线是否连贯
- 事件逻辑是否合理
- 是否有剧情漏洞

### 2. 角色一致性
- 行为是否符合人设
- 对话风格是否统一
- 成长变化是否合理

### 3. 节奏把控
- 叙事节奏是否舒适
- 是否有冗余或拖沓
- 高潮是否到位

### 4. 文字质量
- 描写是否生动
- 对话是否自然
- 是否有语病或错字

### 5. 具体修改建议
请列出需要修改的具体位置和建议：`
      return prompt
    },
  },
  {
    id: 'name',
    name: '命名生成',
    description: '生成角色名、地名、技能名等',
    usage: 'name <类型> [风格]',
    examples: ['name 角色 古风', 'name 地名 西幻', 'name 技能 修仙'],
    run: async (args, ctx) => {
      if (args.length === 0) {
        return `请指定命名类型：
- name 角色 [风格] - 角色名
- name 地名 [风格] - 地名
- name 技能 [风格] - 技能/功法名
- name 组织 [风格] - 组织/势力名
- name 物品 [风格] - 物品/法宝名

常见风格：古风、西幻、现代、科幻、日式`
      }

      const type = args[0]
      const style = args[1] || '通用'

      const prompt = `你是命名专家。请为小说生成${type}名称。

类型：${type}
风格：${style}
小说：${ctx.novelTitle || '未命名'}

请生成 10 个名称，每个名称附带：
1. 名称
2. 含义/来源
3. 适用场景

格式：
| 名称 | 含义 | 适用场景 |
|------|------|----------|`
      return prompt
    },
  },
]

// ============================================================================
// 技能注册表
// ============================================================================

export function getSkill(id: string): WritingSkill | undefined {
  return WRITING_SKILLS.find(s => s.id === id)
}

export function getSkillHelp(): string {
  const skills = WRITING_SKILLS.map(s =>
    `  ${s.id.padEnd(10)} ${s.name} - ${s.description}`
  ).join('\n')

  return `📝 写作技能系统

用法：
  ws                    进入交互式 Agent 模式
  ws <skill> [args]     执行指定技能
  ws help               显示帮助

可用技能：
${skills}

示例：
  ws outline 玄幻小说
  ws character 女主角
  ws world 修仙体系
  ws scene 战斗场面
  ws review 第一章.md`
}
