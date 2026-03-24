import { useState, useEffect, useRef } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { searchService, SearchResult } from '@/services/searchService'
import { fileSystem } from '@/services/fileSystem'

export function SearchBar() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)

  const activeNovelPath = useProjectStore((state) => state.activeNovelPath)
  const activeNovel = useProjectStore((state) =>
    state.openNovels.find((n) => n.path === activeNovelPath)
  )
  const setCurrentChapter = useProjectStore((state) => state.setCurrentChapter)
  const setEditorContent = useProjectStore((state) => state.setEditorContent)

  // Rebuild search index when novel changes
  useEffect(() => {
    if (!activeNovel) {
      searchService.index.clear()
      return
    }

    // Index all chapters
    const indexChapters = async (chapters: any[]) => {
      for (const chapter of chapters) {
        if (chapter.type !== 'volume') {
          const result = await fileSystem.readFile(chapter.filePath)
          if (result.success && result.content) {
            searchService.indexChapter(
              chapter.id,
              result.content,
              chapter.title,
              chapter.filePath
            )
          }
        }
        if (chapter.children) {
          await indexChapters(chapter.children)
        }
      }
    }

    indexChapters(activeNovel.chapters)
  }, [activeNovel])

  // Search on query change
  useEffect(() => {
    if (query.trim().length >= 2) {
      const searchResults = searchService.search(query)
      setResults(searchResults)
      setSelectedIndex(-1)
    } else {
      setResults([])
    }
  }, [query])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault()
        setIsOpen(true)
        setTimeout(() => inputRef.current?.focus(), 0)
      }
      if (e.key === 'Escape') {
        setIsOpen(false)
        setQuery('')
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleSelectResult = async (result: SearchResult) => {
    const fileResult = await fileSystem.readFile(result.chapterPath)
    if (fileResult.success && fileResult.content) {
      setCurrentChapter(result.chapterId)
      setEditorContent(fileResult.content)
    }
    setIsOpen(false)
    setQuery('')
  }

  const totalMatches = results.reduce((sum, r) => sum + r.matches.length, 0)

  return (
    <div className="relative">
      {/* Search button in header */}
      <button
        onClick={() => setIsOpen(true)}
        className="p-1.5 rounded hover:bg-accent transition-colors"
        title="Search (Ctrl+F)"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </button>

      {/* Search panel */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-96 bg-popover border border-border rounded-md shadow-lg z-50">
            <div className="p-3 border-b border-border">
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-muted-foreground"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search in novel... (Ctrl+F)"
                  className="flex-1 bg-transparent focus:outline-none text-sm"
                  autoFocus
                />
                {query && (
                  <button
                    onClick={() => setQuery('')}
                    className="p-1 hover:bg-accent rounded"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 hover:bg-accent rounded text-xs text-muted-foreground"
                >
                  Esc
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-auto">
              {results.length === 0 && query.trim().length >= 2 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No results found
                </div>
              )}

              {results.length === 0 && query.trim().length < 2 && (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  Type at least 2 characters to search
                </div>
              )}

              {results.length > 0 && (
                <div className="p-2 text-xs text-muted-foreground border-b border-border">
                  {totalMatches} matches in {results.length} chapters
                </div>
              )}

              {results.map((result) => (
                <div key={result.chapterId} className="border-b border-border last:border-0">
                  <div className="px-3 py-2 font-medium text-sm hover:bg-accent/50 cursor-pointer">
                    📖 {result.chapterTitle}
                  </div>
                  {result.matches.slice(0, 3).map((match, i) => (
                    <button
                      key={i}
                      onClick={() => handleSelectResult(result)}
                      className="w-full text-left px-6 py-1.5 text-xs text-muted-foreground hover:bg-accent/50 transition-colors"
                    >
                      <span dangerouslySetInnerHTML={{
                        __html: searchService.highlightText(match.context, query)
                      }} />
                    </button>
                  ))}
                  {result.matches.length > 3 && (
                    <div className="px-6 py-1 text-xs text-muted-foreground">
                      +{result.matches.length - 3} more matches
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
