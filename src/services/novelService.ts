import { fileSystem } from './fileSystem'
import type { NovelMetadata, NovelProject, ChapterNode } from '@/stores/types'

/**
 * Novel Service
 * Handles novel project operations
 */

const NOVEL_METADATA_FILE = 'novel.yaml'

/**
 * Simple path join function (cross-platform)
 */
export function joinPath(...parts: string[]): string {
  return parts
    .filter(p => p && p !== '.')
    .map((p, i) => {
      if (i === 0) return p
      return p.startsWith('/') ? p : '/' + p
    })
    .join('')
    .replace(/\/+/g, '/')
}

/**
 * Get parent directory
 */
export function dirname(path: string): string {
  const parts = path.split('/')
  return parts.slice(0, -1).join('/') || '/'
}

/**
 * Get file name from path
 */
export function basename(path: string): string {
  const parts = path.split('/')
  return parts[parts.length - 1] || ''
}

/**
 * Parse YAML content (simple parser for basic key-value pairs)
 */
function parseYaml(content: string): Record<string, any> {
  const result: Record<string, any> = {}
  const lines = content.split('\n')
  
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    
    const colonIndex = trimmed.indexOf(':')
    if (colonIndex === -1) continue
    
    const key = trimmed.slice(0, colonIndex).trim()
    let value = trimmed.slice(colonIndex + 1).trim()
    
    // Remove quotes
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    
    result[key] = value
  }
  
  return result
}

/**
 * Convert object to YAML string
 */
function toYaml(obj: Record<string, any>): string {
  return Object.entries(obj)
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? `"${value}"` : value}`)
    .join('\n')
}

/**
 * Load a novel from disk
 */
export async function loadNovel(novelPath: string): Promise<NovelProject | null> {
  try {
    // Read metadata
    const metadataPath = joinPath(novelPath, NOVEL_METADATA_FILE)
    const metadataResult = await fileSystem.readFile(metadataPath)

    if (!metadataResult.success || !metadataResult.content) {
      console.error('Failed to read novel metadata')
      return null
    }

    const metadata = parseYaml(metadataResult.content) as NovelMetadata

    // Read chapter structure
    const chapters = await loadChapterTree(novelPath)

    return {
      path: novelPath,
      metadata,
      chapters,
    }
  } catch (error) {
    console.error('Failed to load novel:', error)
    return null
  }
}

/**
 * Create a new novel project
 */
export async function createNovel(
  novelPath: string,
  title: string,
  author: string
): Promise<NovelProject | null> {
  try {
    // Create directory
    await fileSystem.mkdir(novelPath)

    // Create metadata
    const metadata: NovelMetadata = {
      title,
      author,
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    }

    // Write metadata file
    const metadataPath = joinPath(novelPath, NOVEL_METADATA_FILE)
    await fileSystem.writeFile(metadataPath, toYaml(metadata as Record<string, any>))

    // Create assets folder
    await fileSystem.mkdir(joinPath(novelPath, 'assets'))

    return {
      path: novelPath,
      metadata,
      chapters: [],
    }
  } catch (error) {
    console.error('Failed to create novel:', error)
    return null
  }
}

/**
 * Load chapter tree from file system
 */
async function loadChapterTree(novelPath: string, parentPath = ''): Promise<ChapterNode[]> {
  const result = await fileSystem.readdir(novelPath)
  if (!result.success || !result.files) return []

  const chapters: ChapterNode[] = []

  // Filter and sort entries
  const entries = result.files
    .filter(f => f.isDirectory || f.name.endsWith('.md'))
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const entry of entries) {
    if (entry.isDirectory) {
      // Volume folder
      const volumePath = joinPath(novelPath, entry.name)
      const children = await loadChapterTree(volumePath, entry.name)

      chapters.push({
        id: `${parentPath}/${entry.name}`,
        title: entry.name.replace(/^\d+-/, '').replace(/-/g, ' '),
        filePath: volumePath,
        type: 'volume',
        children,
        expanded: true,
      })
    } else if (entry.name.endsWith('.md') && !entry.name.startsWith('_')) {
      // Chapter file
      const chapterName = entry.name
        .replace(/^\d+-/, '')
        .replace(/\.md$/, '')
        .replace(/-/g, ' ')

      chapters.push({
        id: `${parentPath}/${entry.name}`,
        title: chapterName,
        filePath: joinPath(novelPath, entry.name),
        type: parentPath ? 'section' : 'chapter',
      })
    }
  }
  
  return chapters
}

/**
 * Create a new chapter file
 */
export async function createChapter(
  novelPath: string,
  chapterPath: string,
  title: string
): Promise<boolean> {
  try {
    const content = `# ${title}\n\n`
    await fileSystem.writeFile(chapterPath, content)
    return true
  } catch (error) {
    console.error('Failed to create chapter:', error)
    return false
  }
}

/**
 * Create a new volume folder
 */
export async function createVolume(novelPath: string, volumeName: string): Promise<boolean> {
  try {
    const volumePath = joinPath(novelPath, volumeName)
    await fileSystem.mkdir(volumePath)
    return true
  } catch (error) {
    console.error('Failed to create volume:', error)
    return false
  }
}

/**
 * Update novel modified timestamp
 */
export async function updateNovelModifiedTime(novelPath: string): Promise<void> {
  const metadataPath = joinPath(novelPath, NOVEL_METADATA_FILE)
  const result = await fileSystem.readFile(metadataPath)

  if (result.success && result.content) {
    const metadata = parseYaml(result.content)
    metadata.modifiedAt = new Date().toISOString()
    await fileSystem.writeFile(metadataPath, toYaml(metadata))
  }
}

/**
 * Load a single file (txt, md, docx) as a novel project
 */
export async function loadFileAsNovel(filePath: string): Promise<NovelProject | null> {
  try {
    const fileName = basename(filePath)
    const fileExt = filePath.split('.').pop()?.toLowerCase()
    
    // Read file content
    const result = await fileSystem.readFile(filePath)
    if (!result.success || !result.content) {
      console.error('Failed to read file:', filePath)
      return null
    }

    let content = result.content

    // For docx files, we would need special handling
    // For now, just use the raw content
    if (fileExt === 'docx') {
      // TODO: Proper docx parsing
      content = `[DOCX File] ${fileName}\n\n${content}`
    }

    // Create a virtual novel structure
    const metadata: NovelMetadata = {
      title: fileName.replace(/\.[^.]+$/, ''),
      author: 'Unknown',
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    }

    const chapters: ChapterNode[] = [{
      id: 'file-' + Date.now(),
      title: fileName,
      filePath,
      type: 'chapter',
    }]

    return {
      path: filePath,
      metadata,
      chapters,
    }
  } catch (error) {
    console.error('Failed to load file as novel:', error)
    return null
  }
}

/**
 * Load a folder as a simple novel (scan for txt/md files recursively)
 */
export async function loadFolderAsNovel(folderPath: string): Promise<NovelProject | null> {
  try {
    const result = await fileSystem.readdir(folderPath)
    if (!result.success || !result.files) {
      console.error('[loadFolderAsNovel] Failed to read folder:', folderPath, result)
      return null
    }

    console.log('[loadFolderAsNovel] folderPath:', folderPath)
    console.log('[loadFolderAsNovel] files:', result.files)

    const metadata: NovelMetadata = {
      title: basename(folderPath) || 'Untitled',
      author: 'Unknown',
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    }

    const chapters = await loadFolderTree(folderPath)

    console.log('[loadFolderAsNovel] chapters:', chapters)

    if (chapters.length === 0) {
      return null
    }

    return {
      path: folderPath,
      metadata,
      chapters,
    }
  } catch (error) {
    console.error('Failed to load folder as novel:', error)
    return null
  }
}

/**
 * Load folder tree recursively (files and subfolders)
 */
async function loadFolderTree(folderPath: string): Promise<ChapterNode[]> {
  const result = await fileSystem.readdir(folderPath)
  if (!result.success || !result.files) return []

  console.log('[loadFolderTree] folderPath:', folderPath)
  console.log('[loadFolderTree] files:', result.files)

  const nodes: ChapterNode[] = []

  // Sort: folders first, then files
  const sorted = result.files.sort((a, b) => {
    if (a.isDirectory && !b.isDirectory) return -1
    if (!a.isDirectory && b.isDirectory) return 1
    return a.name.localeCompare(b.name)
  })

  for (const file of sorted) {
    console.log('[loadFolderTree] file:', file.name, 'isDirectory:', file.isDirectory)
    if (file.isDirectory) {
      // Subfolder - create volume node with children
      const subFolderPath = joinPath(folderPath, file.name)
      const children = await loadFolderTree(subFolderPath)

      nodes.push({
        id: 'folder-' + file.name,
        title: file.name,
        filePath: subFolderPath,
        type: 'volume',
        children,
        expanded: true,
      })
    } else {
      // File - check if it's a supported format
      const ext = file.name.split('.').pop()?.toLowerCase()
      if (['txt', 'md'].includes(ext || '')) {
        nodes.push({
          id: 'file-' + file.name,
          title: file.name.replace(/\.[^.]+$/, ''),
          filePath: joinPath(folderPath, file.name),
          type: 'chapter',
        })
      }
    }
  }

  console.log('[loadFolderTree] nodes:', nodes)
  return nodes
}

/**
 * Create an empty novel project from a folder (no novel.yaml)
 */
export async function createEmptyNovelProject(folderPath: string): Promise<NovelProject> {
  const metadata: NovelMetadata = {
    title: basename(folderPath) || 'Untitled',
    author: 'Unknown',
    createdAt: new Date().toISOString(),
    modifiedAt: new Date().toISOString(),
  }

  return {
    path: folderPath,
    metadata,
    chapters: [],
  }
}
