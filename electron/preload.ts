import { contextBridge, ipcRenderer } from 'electron'

console.log('[Preload] Preload script is running')

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Dialog methods
  openFileDialog: () => {
    console.log('[Preload] openFileDialog called')
    return ipcRenderer.invoke('dialog:openFile')
  },
  saveFileDialog: (options: { defaultPath?: string; filters?: any[] }) => {
    console.log('[Preload] saveFileDialog called', options)
    return ipcRenderer.invoke('dialog:saveFile', options)
  },

  // File system methods
  readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath: string, content: string) =>
    ipcRenderer.invoke('fs:writeFile', filePath, content),
  writeFileBinary: (filePath: string, base64Content: string) =>
    ipcRenderer.invoke('fs:writeFileBinary', filePath, base64Content),
  readdir: (dirPath: string) => ipcRenderer.invoke('fs:readdir', dirPath),
  mkdir: (dirPath: string) => ipcRenderer.invoke('fs:mkdir', dirPath),
  rename: (oldPath: string, newPath: string) =>
    ipcRenderer.invoke('fs:rename', oldPath, newPath),
  unlink: (filePath: string) => ipcRenderer.invoke('fs:unlink', filePath),
  exists: (filePath: string) => ipcRenderer.invoke('fs:exists', filePath),
})

console.log('[Preload] electronAPI exposed to window')

// Type declarations for the exposed API
export interface ElectronAPI {
  openFileDialog: () => Promise<{ canceled: boolean; filePaths: string[] }>
  saveFileDialog: (options: { defaultPath?: string; filters?: any[] }) => Promise<{ canceled: boolean; filePath: string }>
  readFile: (filePath: string) => Promise<{ success: boolean; content?: string; error?: string }>
  writeFile: (filePath: string, content: string) => Promise<{ success: boolean; error?: string }>
  writeFileBinary: (filePath: string, base64Content: string) => Promise<{ success: boolean; error?: string }>
  readdir: (dirPath: string) => Promise<{ success: boolean; files?: { name: string; isDirectory: boolean }[]; error?: string }>
  mkdir: (dirPath: string) => Promise<{ success: boolean; error?: string }>
  rename: (oldPath: string, newPath: string) => Promise<{ success: boolean; error?: string }>
  unlink: (filePath: string) => Promise<{ success: boolean; error?: string }>
  exists: (filePath: string) => Promise<{ success: boolean; exists: boolean }>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
