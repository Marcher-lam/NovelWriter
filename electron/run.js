#!/usr/bin/env node

/**
 * Electron 启动器 - 使用 tsx 运行 TypeScript
 */

import { spawn } from 'child_process'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = join(__dirname, '..')

// 设置环境变量
process.env.NODE_ENV = 'development'

// 使用 npx tsx 运行 electron
const args = [
  'tsx',
  '--watch',
  'electron/main.ts'
]

console.log('[Launcher] Starting Electron with tsx...')
console.log('[Launcher] Working directory:', rootDir)
console.log('[Launcher] Args:', args)

const child = spawn('npx', args, {
  cwd: rootDir,
  env: { ...process.env, NODE_ENV: 'development' },
  stdio: 'inherit',
  shell: true,
})

child.on('error', (err) => {
  console.error('[Launcher] Failed to start Electron:', err.message)
})

child.on('exit', (code) => {
  console.log(`[Launcher] Electron exited with code ${code}`)
  process.exit(code || 0)
})
