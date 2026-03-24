/**
 * Electron Main Process
 * 主入口文件
 */

import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow: BrowserWindow | null = null

function createWindow() {
  console.log('[Electron] Creating window...')
  
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 16, y: 16 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  // 窗口准备好后再显示
  mainWindow.once('ready-to-show', () => {
    console.log('[Electron] Window ready, showing...')
    mainWindow?.show()
    mainWindow?.focus()
  })

  mainWindow.on('closed', () => {
    console.log('[Electron] Window closed')
    mainWindow = null
  })

  // Load the app
  const isDev = process.env.NODE_ENV === 'development'
  
  if (isDev) {
    console.log('[Electron] Starting in development mode...')
    
    // 自动检测 Vite 运行端口
    const ports = [5173, 5174, 5175, 5176, 5177]
    let loaded = false
    
    for (const port of ports) {
      const url = `http://localhost:${port}`
      console.log(`[Electron] Trying to load from ${url}...`)
      try {
        mainWindow.loadURL(url)
        console.log(`[Electron] Loaded from ${url}`)
        loaded = true
        break
      } catch (e) {
        console.log(`[Electron] Failed to load from ${url}`)
        continue
      }
    }
    
    if (!loaded) {
      console.error('[Electron] Could not find Vite server on any port')
    }
    
    mainWindow.webContents.openDevTools()
    
    // 如果 5 秒后还没显示，强制显示
    setTimeout(() => {
      if (mainWindow && !mainWindow.isVisible()) {
        console.log('[Electron] Force showing window...')
        mainWindow.show()
        mainWindow.focus()
      }
    }, 5000)
  } else {
    console.log('[Electron] Starting in production mode...')
    // Production: load from dist folder
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// IPC Handlers for file system access
ipcMain.handle('dialog:openFile', async () => {
  console.log('[Electron] Opening file dialog...')
  try {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory'],
      title: '选择小说文件夹',
      buttonLabel: '选择',
    })
    console.log('[Electron] File dialog result:', result)
    return result
  } catch (error) {
    console.error('[Electron] File dialog error:', error)
    return { canceled: true, filePaths: [] }
  }
})

ipcMain.handle('dialog:saveFile', async (event, { defaultPath, filters }) => {
  console.log('[Electron] Opening save dialog...', { defaultPath, filters })
  try {
    const result = await dialog.showSaveDialog({
      defaultPath,
      filters,
      title: '保存导出文件',
      buttonLabel: '保存',
    })
    console.log('[Electron] Save dialog result:', result)
    return result
  } catch (error) {
    console.error('[Electron] Save dialog error:', error)
    return { canceled: true, filePath: '' }
  }
})

ipcMain.handle('fs:readFile', async (event, filePath: string) => {
  const fs = await import('fs/promises')
  try {
    const content = await fs.readFile(filePath, 'utf-8')
    return { success: true, content }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:writeFile', async (event, filePath: string, content: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.writeFile(filePath, content, 'utf-8')
    return { success: true }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:writeFileBinary', async (event, filePath: string, base64Content: string) => {
  const fs = await import('fs/promises')
  try {
    const buffer = Buffer.from(base64Content, 'base64')
    await fs.writeFile(filePath, buffer)
    return { success: true }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:readdir', async (event, dirPath: string) => {
  const fs = await import('fs/promises')
  try {
    const files = await fs.readdir(dirPath, { withFileTypes: true })
    return {
      success: true,
      files: files.map(f => ({ name: f.name, isDirectory: f.isDirectory() })),
    }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:mkdir', async (event, dirPath: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.mkdir(dirPath, { recursive: true })
    return { success: true }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:rename', async (event, oldPath: string, newPath: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.rename(oldPath, newPath)
    return { success: true }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:unlink', async (event, filePath: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.unlink(filePath)
    return { success: true }
  } catch (error) {
    return { success: false, error: (error as Error).message }
  }
})

ipcMain.handle('fs:exists', async (event, filePath: string) => {
  const fs = await import('fs/promises')
  try {
    await fs.access(filePath)
    return { success: true, exists: true }
  } catch {
    return { success: true, exists: false }
  }
})
