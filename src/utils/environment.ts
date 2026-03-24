/**
 * 环境检测工具
 */

/**
 * 检测是否在 Tauri 环境中
 */
export function isTauri(): boolean {
  return '__TAURI_INTERNALS__' in window
}

/**
 * 检测是否在 Electron 环境中
 */
export function isElectron(): boolean {
  return !!(window as any).electronAPI
}

/**
 * 检测是否在浏览器环境中（非桌面应用）
 */
export function isBrowser(): boolean {
  return !isTauri() && !isElectron()
}

/**
 * 获取当前环境信息
 */
export function getEnvironmentInfo(): {
  isTauri: boolean
  isElectron: boolean
  isBrowser: boolean
  userAgent: string
} {
  return {
    isTauri: isTauri(),
    isElectron: isElectron(),
    isBrowser: isBrowser(),
    userAgent: navigator.userAgent,
  }
}
