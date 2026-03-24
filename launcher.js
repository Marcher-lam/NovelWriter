#!/usr/bin/env node

/**
 * Electron 启动脚本
 * 自动检测 Vite 运行端口并启动 Electron
 */

import { spawn } from 'child_process'
import { join } from 'path'
import { fileURLToPath } from 'url'
import net from 'net'

const __dirname = join(fileURLToPath(import.meta.url), '..')

// 检测端口是否被占用
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close()
      resolve(true)
    })
    server.listen(port)
  })
}

// 查找可用的 Vite 端口
async function findVitePort() {
  const ports = [5173, 5174, 5175, 5176, 5177]
  
  for (const port of ports) {
    const available = await isPortAvailable(port)
    if (!available) {
      console.log(`[Launcher] Found Vite on port ${port}`)
      return port
    }
  }
  
  return 5173
}

// 启动 Electron
async function startElectron() {
  const port = await findVitePort()
  
  console.log(`[Launcher] Starting Electron with Vite on port ${port}...`)
  
  const env = { 
    ...process.env, 
    VITE_DEV_SERVER_URL: `http://localhost:${port}`,
    NODE_ENV: 'development'
  }
  
  // 使用 tsx 运行 Electron，传递正确的参数
  const electron = spawn('npx', [
    'tsx',
    '--tsconfig', 'tsconfig.electron.json',
    'electron/main.ts'
  ], {
    cwd: __dirname,
    env,
    stdio: 'inherit',
    shell: true,
  })
  
  electron.on('error', (err) => {
    console.error('[Launcher] Failed to start Electron:', err.message)
  })
  
  electron.on('exit', (code) => {
    console.log(`[Launcher] Electron exited with code ${code}`)
    process.exit(code || 0)
  })
}

startElectron()
