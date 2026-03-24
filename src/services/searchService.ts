/**
 * Search Service
 * Provides full-text search across novel chapters
 */

export interface SearchResult {
  chapterId: string
  chapterTitle: string
  chapterPath: string
  matches: SearchMatch[]
}

export interface SearchMatch {
  text: string
  position: number
  context: string
}

export interface SearchOptions {
  caseSensitive?: boolean
  wholeWord?: boolean
  inCurrentChapter?: boolean
  currentChapterId?: string | null
}

/**
 * Simple search implementation (Fuse.js can be added later)
 */
export class SearchService {
  private index: Map<string, { content: string; title: string; path: string }> = new Map()

  /**
   * Add or update a chapter in the search index
   */
  indexChapter(chapterId: string, content: string, title: string, path: string) {
    this.index.set(chapterId, { content, title, path })
  }

  /**
   * Remove a chapter from the search index
   */
  removeChapter(chapterId: string) {
    this.index.delete(chapterId)
  }

  /**
   * Search across all indexed chapters
   */
  search(query: string, options: SearchOptions = {}): SearchResult[] {
    const {
      caseSensitive = false,
      wholeWord = false,
      inCurrentChapter = false,
      currentChapterId = null,
    } = options

    if (!query.trim()) return []

    const results: SearchResult[] = []
    const searchQuery = caseSensitive ? query : query.toLowerCase()

    for (const [chapterId, chapter] of this.index) {
      // Filter by current chapter if specified
      if (inCurrentChapter && currentChapterId && chapterId !== currentChapterId) {
        continue
      }

      const content = caseSensitive ? chapter.content : chapter.content.toLowerCase()
      const matches: SearchMatch[] = []

      let position = 0
      while ((position = this.findIndex(content, searchQuery, position, wholeWord)) !== -1) {
        const context = this.getContext(content, position, query.length)
        matches.push({
          text: query,
          position,
          context,
        })
        position += query.length
      }

      if (matches.length > 0) {
        results.push({
          chapterId,
          chapterTitle: chapter.title,
          chapterPath: chapter.path,
          matches,
        })
      }
    }

    // Sort by number of matches (descending)
    results.sort((a, b) => b.matches.length - a.matches.length)

    return results
  }

  private findIndex(
    content: string,
    query: string,
    fromPosition: number,
    wholeWord: boolean
  ): number {
    const position = content.indexOf(query, fromPosition)

    if (position === -1 || !wholeWord) {
      return position
    }

    // Check word boundaries
    const beforeChar = position > 0 ? content[position - 1] : ' '
    const afterChar = position + query.length < content.length ? content[position + query.length] : ' '

    const isWordBoundary = (char: string) => /\s/.test(char) || /[.,!?;:'"()[\]{}]/.test(char)

    if (isWordBoundary(beforeChar) && isWordBoundary(afterChar)) {
      return position
    }

    // Continue searching after this position
    return this.findIndex(content, query, position + 1, wholeWord)
  }

  private getContext(content: string, position: number, matchLength: number): string {
    const contextSize = 50
    const start = Math.max(0, position - contextSize)
    const end = Math.min(content.length, position + matchLength + contextSize)

    let context = content.slice(start, end)

    // Add ellipsis if truncated
    if (start > 0) context = '...' + context
    if (end < content.length) context = context + '...'

    // Clean up line breaks for display
    context = context.replace(/\n/g, ' ').replace(/\s+/g, ' ')

    return context
  }

  /**
   * Highlight matches in text
   */
  static highlightText(text: string, query: string, caseSensitive = false): string {
    if (!query) return text

    const flags = caseSensitive ? 'g' : 'gi'
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(${escapedQuery})`, flags)

    return text.replace(regex, '<mark class="bg-yellow-200 dark:bg-yellow-800">$1</mark>')
  }
}

// Export singleton instance
export const searchService = new SearchService()
