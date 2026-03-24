/**
 * Tauri File System API
 * 替换 Electron 的 fileSystem 服务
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
  filePaths: string[]
}

export interface SaveDialogResult {
  canceled: boolean
  filePath: string
}

export const tauriFileSystem = {
  /**
   * 读取文件内容
   */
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

  /**
   * 写入文件内容
   */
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

  /**
   * 写入二进制文件内容（base64 编码）
   */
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

  /**
   * 读取目录
   */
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

  /**
   * 创建目录
   */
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

  /**
   * 重命名/移动文件
   */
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

  /**
   * 删除文件
   */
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

  /**
   * 检查文件/目录是否存在
   */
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

  /**
   * 打开文件夹选择对话框
   */
  async openFileDialog(): Promise<OpenDialogResult> {
    try {
      return await invoke<OpenDialogResult>('open_file_dialog')
    } catch (error) {
      return {
        canceled: true,
        filePaths: [],
      }
    }
  },

  /**
   * 打开保存文件对话框
   */
  async saveFileDialog(options: { defaultPath?: string; filters?: any[] }): Promise<SaveDialogResult> {
    try {
      return await invoke<SaveDialogResult>('save_file_dialog', {
        defaultPath: options.defaultPath,
        filters: options.filters,
      })
    } catch (error) {
      return {
        canceled: true,
        filePath: '',
      }
    }
  },
}

// 导出兼容接口（与原来的 electron API 保持一致）
export const fileSystem = tauriFileSystem
