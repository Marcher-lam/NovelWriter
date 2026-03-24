/**
 * File System Service - Tauri 实现
 */

import { invoke } from '@tauri-apps/api/core'

export interface FileEntry {
  name: string
  isDirectory: boolean
}

export interface ReadResult {
  success: boolean
  content?: string
  error?: string
}

export interface WriteResult {
  success: boolean
  error?: string
}

export interface ReaddirResult {
  success: boolean
  files?: FileEntry[]
  error?: string
}

export interface ExistsResult {
  success: boolean
  exists: boolean
}

export interface OpenDialogResult {
  canceled: boolean
  file_paths: string[]
}

export interface SaveDialogResult {
  canceled: boolean
  file_path: string
}

export const fileSystem = {
  async readFile(filePath: string): Promise<ReadResult> {
    try {
      return await invoke<ReadResult>('read_file', { path: filePath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async writeFile(filePath: string, content: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('write_file', { path: filePath, content })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async writeFileBinary(filePath: string, base64Content: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('write_file_binary', { path: filePath, base64Content })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async readdir(dirPath: string): Promise<ReaddirResult> {
    try {
      return await invoke<ReaddirResult>('readdir', { path: dirPath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async mkdir(dirPath: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('mkdir', { path: dirPath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async rename(oldPath: string, newPath: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('rename', { oldPath, newPath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async unlink(filePath: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('unlink', { path: filePath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async rmdir(dirPath: string): Promise<WriteResult> {
    try {
      return await invoke<WriteResult>('rmdir', { path: dirPath })
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  },

  async exists(filePath: string): Promise<ExistsResult> {
    try {
      return await invoke<ExistsResult>('exists', { path: filePath })
    } catch (error) {
      return {
        success: false,
        exists: false,
      }
    }
  },

  async openFileDialog(): Promise<OpenDialogResult> {
    try {
      return await invoke<OpenDialogResult>('open_file_dialog')
    } catch (error) {
      console.error('[FileSystem] openFileDialog error:', error)
      return {
        canceled: true,
        file_paths: [],
      }
    }
  },

  async openFilesDialog(): Promise<OpenDialogResult> {
    try {
      return await invoke<OpenDialogResult>('open_files_dialog')
    } catch (error) {
      console.error('[FileSystem] openFilesDialog error:', error)
      return {
        canceled: true,
        file_paths: [],
      }
    }
  },

  async saveFileDialog(options: { defaultPath?: string; filters?: any[] }): Promise<SaveDialogResult> {
    try {
      return await invoke<SaveDialogResult>('save_file_dialog', {
        defaultPath: options.defaultPath,
        filters: options.filters,
      })
    } catch (error) {
      console.error('[FileSystem] saveFileDialog error:', error)
      return {
        canceled: true,
        file_path: '',
      }
    }
  },
}
