/**
 * 导出服务
 * 处理小说导出为 TXT 和 DOCX 格式
 */

import { fileSystem } from './fileSystem'
import { createDocxDocument } from './docxExporter'
import type { ChapterNode } from '@/stores/types'

export interface ExportOptions {
  format: 'txt' | 'docx'
  chapters: string[] // 要导出的章节 ID，空数组表示全部
  includeTitlePage?: boolean
  includeTableOfContents?: boolean
  outputPath?: string
}

export interface ExportProgress {
  current: number
  total: number
  currentChapter: string
  status: 'preparing' | 'exporting' | 'complete' | 'error'
  error?: string
}

/**
 * 去除 Markdown 格式用于纯文本导出
 */
export function stripMarkdown(markdown: string): string {
  let text = markdown

  // Remove code blocks
  text = text.replace(/```[\s\S]*?```/g, '')
  // Remove inline code
  text = text.replace(/`[^`]*`/g, '')
  // Remove images
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  // Remove links but keep text
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  // Remove headings markers (keep text)
  text = text.replace(/^#+\s+/gm, '')
  // Remove bold/italic markers
  text = text.replace(/(\*\*|__)(.*?)\1/g, '$2')
  text = text.replace(/(\*|_)(.*?)\1/g, '$2')
  // Remove strikethrough
  text = text.replace(/~~(.*?)~~/g, '$1')
  // Remove blockquote markers
  text = text.replace(/^>\s+/gm, '')
  // Remove list markers
  text = text.replace(/^(\s*[-*+]|\s*\d+\.)\s+/gm, '')
  // Remove horizontal rules
  text = text.replace(/^---$|^___$|^\*\*\*$/gm, '')
  // Clean up multiple blank lines
  text = text.replace(/\n\s*\n\s*\n/g, '\n\n')

  return text.trim()
}

/**
 * 导出小说为 TXT 格式
 */
export async function exportToTxt(
  chapters: ChapterNode[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<string> {
  const chaptersToExport = filterChapters(chapters, options.chapters)
  const total = chaptersToExport.length

  if (onProgress) {
    onProgress({ current: 0, total, currentChapter: '', status: 'preparing' })
  }

  let content = ''

  // Title page (optional)
  if (options.includeTitlePage) {
    content += '═'.repeat(40) + '\n'
    content += '\n\n\n'
    content += '                          书名\n\n'
    content += '                          作者\n\n\n\n'
    content += '═'.repeat(40) + '\n\n\n'
  }

  // Table of contents (optional)
  if (options.includeTableOfContents) {
    content += '目录\n\n'
    for (let i = 0; i < chaptersToExport.length; i++) {
      const chapter = chaptersToExport[i]
      content += `  ${i + 1}. ${chapter.title}\n`
    }
    content += '\n\n' + '─'.repeat(40) + '\n\n\n'
  }

  // Export chapters
  for (let i = 0; i < chaptersToExport.length; i++) {
    const chapter = chaptersToExport[i]

    if (onProgress) {
      onProgress({
        current: i + 1,
        total,
        currentChapter: chapter.title,
        status: 'exporting',
      })
    }

    // Read chapter content
    const result = await fileSystem.readFile(chapter.filePath)
    if (!result.success || !result.content) {
      continue
    }

    // Add chapter heading
    content += `${chapter.title}\n`
    content += '─'.repeat(chapter.title.length) + '\n\n'

    // Add content (stripped of markdown)
    const chapterText = stripMarkdown(result.content)
    content += chapterText + '\n\n'

    // Add page break between chapters
    if (i < chaptersToExport.length - 1) {
      content += '\n\n* * *\n\n'
    }
  }

  if (onProgress) {
    onProgress({ current: total, total, currentChapter: '', status: 'complete' })
  }

  return content
}

/**
 * 导出小说为 DOCX 格式
 */
export async function exportToDocx(
  chapters: ChapterNode[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<Uint8Array> {
  const chaptersToExport = filterChapters(chapters, options.chapters)

  // Read file helper
  const readFileFn = async (filePath: string): Promise<string> => {
    const result = await fileSystem.readFile(filePath)
    if (!result.success || !result.content) {
      throw new Error(`读取失败：${filePath}`)
    }
    return result.content
  }

  // Use the new DOCX exporter
  return createDocxDocument(chaptersToExport, options, readFileFn, onProgress)
}

/**
 * 根据导出选项过滤章节
 */
function filterChapters(chapters: ChapterNode[], chapterIds: string[]): ChapterNode[] {
  if (!chapterIds || chapterIds.length === 0) {
    // 返回所有章节（扁平化）
    const all: ChapterNode[] = []
    const flatten = (nodes: ChapterNode[]) => {
      for (const node of nodes) {
        if (node.type !== 'volume') {
          all.push(node)
        }
        if (node.children) {
          flatten(node.children)
        }
      }
    }
    flatten(chapters)
    return all
  }

  // 返回特定章节
  const result: ChapterNode[] = []
  const findChapter = (nodes: ChapterNode[], id: string): ChapterNode | null => {
    for (const node of nodes) {
      if (node.id === id) return node
      if (node.children) {
        const found = findChapter(node.children, id)
        if (found) return found
      }
    }
    return null
  }

  for (const id of chapterIds) {
    const chapter = findChapter(chapters, id)
    if (chapter) result.push(chapter)
  }

  return result
}

/**
 * 格式化文件大小显示
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

/**
 * 格式化导出时间显示
 */
export function formatExportTime(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}
