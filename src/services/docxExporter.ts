/**
 * DOCX Export Service
 * Complete DOCX export functionality with proper formatting
 */

import type { ChapterNode } from '@/stores/types'
import type { ExportOptions, ExportProgress } from './exportService'

/**
 * Parse Markdown to structured content
 */
interface Paragraph {
  type: 'heading1' | 'heading2' | 'heading3' | 'paragraph' | 'blockquote' | 'code'
  text: string
  runs?: TextRun[]
}

interface TextRun {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
}

export function parseMarkdown(markdown: string): Paragraph[] {
  const paragraphs: Paragraph[] = []
  const lines = markdown.split('\n')
  let inCodeBlock = false
  let codeContent: string[] = []

  for (const line of lines) {
    // Code blocks
    if (line.startsWith('```')) {
      if (inCodeBlock) {
        paragraphs.push({
          type: 'code',
          text: codeContent.join('\n'),
        })
        codeContent = []
        inCodeBlock = false
      } else {
        inCodeBlock = true
      }
      continue
    }

    if (inCodeBlock) {
      codeContent.push(line)
      continue
    }

    // Empty lines
    if (line.trim() === '') {
      continue
    }

    // Headings
    if (line.startsWith('# ')) {
      paragraphs.push({
        type: 'heading1',
        text: line.slice(2).trim(),
      })
      continue
    }

    if (line.startsWith('## ')) {
      paragraphs.push({
        type: 'heading2',
        text: line.slice(3).trim(),
      })
      continue
    }

    if (line.startsWith('### ')) {
      paragraphs.push({
        type: 'heading3',
        text: line.slice(4).trim(),
      })
      continue
    }

    // Blockquotes
    if (line.startsWith('> ')) {
      paragraphs.push({
        type: 'blockquote',
        text: line.slice(2).trim(),
      })
      continue
    }

    // List items (simplified)
    if (line.startsWith('- ') || line.startsWith('* ') || /^\d+\.\s/.test(line)) {
      paragraphs.push({
        type: 'paragraph',
        text: line,
        runs: parseInlineFormatting(line),
      })
      continue
    }

    // Regular paragraphs with inline formatting
    paragraphs.push({
      type: 'paragraph',
      text: line,
      runs: parseInlineFormatting(line),
    })
  }

  // Handle unclosed code block
  if (inCodeBlock && codeContent.length > 0) {
    paragraphs.push({
      type: 'code',
      text: codeContent.join('\n'),
    })
  }

  return paragraphs
}

/**
 * Parse inline formatting (bold, italic, code)
 */
function parseInlineFormatting(text: string): TextRun[] {
  const runs: TextRun[] = []
  let remaining = text
  let currentIndex = 0

  while (remaining.length > 0) {
    // Check for bold (**text** or __text__)
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/)
    if (boldMatch) {
      runs.push({ text: boldMatch[1], bold: true })
      remaining = remaining.slice(boldMatch[0].length)
      continue
    }

    // Check for italic (*text* or _text_)
    const italicMatch = remaining.match(/^\*(.+?)\*/)
    if (italicMatch) {
      runs.push({ text: italicMatch[1], italic: true })
      remaining = remaining.slice(italicMatch[0].length)
      continue
    }

    // Check for inline code (`text`)
    const codeMatch = remaining.match(/^`(.+?)`/)
    if (codeMatch) {
      runs.push({ text: codeMatch[1], code: true })
      remaining = remaining.slice(codeMatch[0].length)
      continue
    }

    // Find next formatting marker
    const nextMarker = Math.min(
      remaining.indexOf('**') !== -1 ? remaining.indexOf('**') : Infinity,
      remaining.indexOf('*') !== -1 ? remaining.indexOf('*') : Infinity,
      remaining.indexOf('`') !== -1 ? remaining.indexOf('`') : Infinity
    )

    if (nextMarker === Infinity || nextMarker === 0) {
      // No more markers, add rest as plain text
      if (remaining.length > 0) {
        runs.push({ text: remaining })
      }
      break
    }

    // Add plain text up to next marker
    runs.push({ text: remaining.slice(0, nextMarker) })
    remaining = remaining.slice(nextMarker)
  }

  return runs.length > 0 ? runs : [{ text }]
}

/**
 * Create DOCX document using the docx library
 */
export async function createDocxDocument(
  chapters: ChapterNode[],
  options: ExportOptions,
  readFileFn: (filePath: string) => Promise<string>,
  onProgress?: (progress: ExportProgress) => void
): Promise<Uint8Array> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } = await import('docx')

  const total = chapters.length
  const children: any[] = []

  if (onProgress) {
    onProgress({ current: 0, total, currentChapter: '', status: 'preparing' })
  }

  // Title page (optional)
  if (options.includeTitlePage) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'TITLE',
            bold: true,
            size: 48,
            font: 'Georgia',
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400, before: 2000 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: 'by',
            italics: true,
            size: 24,
            font: 'Georgia',
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: 'Author Name',
            size: 32,
            font: 'Georgia',
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 800, before: 200 },
      }),
      new Paragraph({
        pageBreakBefore: true,
      })
    )
  }

  // Table of Contents (optional)
  if (options.includeTableOfContents) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: 'CONTENTS',
            bold: true,
            size: 28,
            font: 'Georgia',
          }),
        ],
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 400, before: 200 },
        pageBreakBefore: false,
      })
    )

    // Simple TOC entries (full TOC would need field codes)
    for (let i = 0; i < chapters.length; i++) {
      const chapter = chapters[i]
      if (chapter.type !== 'volume') {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${i + 1}. ${chapter.title}`,
                size: 22,
              }),
            ],
            spacing: { after: 100 },
          })
        )
      }
    }

    children.push(
      new Paragraph({
        pageBreakBefore: true,
      })
    )
  }

  // Export chapters
  for (let i = 0; i < chapters.length; i++) {
    const chapter = chapters[i]

    if (onProgress) {
      onProgress({
        current: i + 1,
        total,
        currentChapter: chapter.title,
        status: 'exporting',
      })
    }

    // Read chapter content
    let content: string
    try {
      content = await readFileFn(chapter.filePath)
    } catch (error) {
      console.error(`Failed to read chapter ${chapter.title}:`, error)
      continue
    }

    // Parse markdown
    const paragraphs = parseMarkdown(content)

    // Add chapter heading
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: chapter.title,
            bold: true,
            size: 32,
            font: 'Georgia',
          }),
        ],
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 400, after: 300 },
        pageBreakBefore: i > 0, // Page break before each chapter (except first)
      })
    )

    // Add content paragraphs
    for (const para of paragraphs) {
      switch (para.type) {
        case 'heading1':
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para.text,
                  bold: true,
                  size: 28,
                  font: 'Georgia',
                }),
              ],
              heading: HeadingLevel.HEADING_1,
              spacing: { before: 300, after: 150 },
            })
          )
          break

        case 'heading2':
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para.text,
                  bold: true,
                  size: 24,
                  font: 'Georgia',
                }),
              ],
              heading: HeadingLevel.HEADING_2,
              spacing: { before: 250, after: 120 },
            })
          )
          break

        case 'heading3':
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para.text,
                  bold: true,
                  size: 22,
                  font: 'Georgia',
                }),
              ],
              heading: HeadingLevel.HEADING_3,
              spacing: { before: 200, after: 100 },
            })
          )
          break

        case 'blockquote':
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para.text,
                  italics: true,
                  size: 22,
                }),
              ],
              indent: { left: 400 },
              border: {
                left: {
                  style: BorderStyle.SINGLE,
                  size: 6,
                  color: 'auto',
                },
              },
              spacing: { before: 150, after: 150 },
            })
          )
          break

        case 'code':
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para.text,
                  font: 'Courier New',
                  size: 20,
                  color: '666666',
                }),
              ],
              style: 'Code',
              spacing: { before: 100, after: 100 },
              border: {
                top: { style: BorderStyle.SINGLE, size: 3, color: 'CCCCCC' },
                bottom: { style: BorderStyle.SINGLE, size: 3, color: 'CCCCCC' },
                left: { style: BorderStyle.SINGLE, size: 3, color: 'CCCCCC' },
                right: { style: BorderStyle.SINGLE, size: 3, color: 'CCCCCC' },
              },
              shading: {
                fill: 'F5F5F5',
                color: 'auto',
              },
            })
          )
          break

        case 'paragraph':
        default:
          const runs = para.runs?.map(run => {
            const textRunOptions: any = {
              text: run.text,
              size: 22,
              font: 'Times New Roman',
            }
            if (run.bold) textRunOptions.bold = true
            if (run.italic) textRunOptions.italics = true
            if (run.code) {
              textRunOptions.font = 'Courier New'
              textRunOptions.color = '666666'
              textRunOptions.size = 20
            }
            return new TextRun(textRunOptions)
          }) || [new TextRun({ text: para.text, size: 22, font: 'Times New Roman' })]

          children.push(
            new Paragraph({
              children: runs,
              spacing: { after: 120 },
              lineSpacing: 360, // 1.5 line spacing
            })
          )
          break
      }
    }
  }

  // Create document with custom styles
  const doc = new Document({
    styles: {
      paragraphStyles: [
        {
          id: 'Code',
          name: 'Code',
          basedOn: 'Normal',
          next: 'Normal',
          run: {
            font: 'Courier New',
            size: 20,
            color: '666666',
          },
          paragraph: {
            spacing: { before: 100, after: 100 },
            shading: {
              fill: 'F5F5F5',
              color: 'auto',
            },
          },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children,
      },
    ],
  })

  // Generate blob
  const blob = await Packer.toBlob(doc)
  const buffer = await blob.arrayBuffer()

  if (onProgress) {
    onProgress({ current: total, total, currentChapter: '', status: 'complete' })
  }

  return new Uint8Array(buffer)
}
