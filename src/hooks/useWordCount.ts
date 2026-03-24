import { useMemo } from 'react'

export interface WordCountResult {
  words: number
  characters: number
  charactersWithoutSpaces: number
}

export function useWordCount(content: string): WordCountResult {
  return useMemo(() => {
    // Count words (sequences of non-whitespace)
    const words = content.trim() === '' ? 0 : content.trim().split(/\s+/).length
    
    // Count characters
    const characters = content.length
    const charactersWithoutSpaces = content.replace(/\s/g, '').length
    
    return {
      words,
      characters,
      charactersWithoutSpaces,
    }
  }, [content])
}

/**
 * Strip Markdown syntax for cleaner word count
 */
export function stripMarkdown(markdown: string): string {
  return markdown
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '')
    // Remove inline code
    .replace(/`[^`]*`/g, '')
    // Remove images
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    // Remove links but keep text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Remove headings markers
    .replace(/^#+\s+/gm, '')
    // Remove bold/italic markers
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    // Remove strikethrough
    .replace(/~~(.*?)~~/g, '$1')
    // Remove blockquote markers
    .replace(/^>\s+/gm, '')
    // Remove list markers
    .replace(/^(\s*[-*+]|\s*\d+\.)\s+/gm, '')
    // Remove horizontal rules
    .replace(/^---$|^___$|^\*\*\*$/gm, '')
    // Clean up extra whitespace
    .replace(/\n\s*\n/g, '\n')
    .trim()
}

/**
 * Calculate word count excluding Markdown syntax
 */
export function countWordsExcludingMarkdown(markdown: string): number {
  const plainText = stripMarkdown(markdown)
  return plainText === '' ? 0 : plainText.split(/\s+/).length
}
