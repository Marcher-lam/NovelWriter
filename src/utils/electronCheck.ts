/**
 * Electron 环境检测工具
 */

export function isElectron(): boolean {
  // 检测是否在 Electron 渲染进程中
  return !!(window && window.electronAPI)
}

export function checkElectronAPI(): { available: boolean; missing: string[] } {
  const missing: string[] = []
  
  if (!window.electronAPI) {
    return { available: false, missing: ['electronAPI (未检测到 Electron 环境)'] }
  }
  
  const requiredAPIs = [
    'openFileDialog',
    'saveFileDialog',
    'readFile',
    'writeFile',
    'writeFileBinary',
    'readdir',
    'mkdir',
    'rename',
    'unlink',
    'exists',
  ]
  
  for (const api of requiredAPIs) {
    if (!(api in window.electronAPI)) {
      missing.push(api)
    }
  }
  
  return {
    available: missing.length === 0,
    missing,
  }
}

export function getEnvironmentInfo(): string {
  const isElectronEnv = isElectron()
  const userAgent = navigator.userAgent
  
  return {
    isElectron: isElectronEnv,
    userAgent,
    platform: navigator.platform,
  }.toString()
}
