# NovelWriter - 构建说明

## 开发模式

```bash
# 安装依赖
npm install

# 以 Electron 开发模式运行
npm run electron:dev

# 仅运行 Vite 开发服务器
npm run dev
```

## 构建

### 构建当前平台
```bash
npm run electron:build
```

### 构建特定平台

```bash
# macOS (DMG + ZIP)
npm run electron:build:mac

# Windows (NSIS + 便携版)
npm run electron:build:win

# Linux (AppImage + DEB)
npm run electron:build:linux
```

## 输出文件

构建完成的应用在 `dist-electron/` 目录：

- **macOS**: `NovelWriter-{版本}.dmg`, `NovelWriter-{版本}.zip`
- **Windows**: `NovelWriter-{版本}-win-x64.exe`, `NovelWriter-{版本}-win-x64-portable.exe`
- **Linux**: `NovelWriter-{版本}.AppImage`, `NovelWriter-{版本}.deb`

## 前置要求

### macOS
- Xcode 命令行工具
- 签名需要：Apple Developer ID（本地开发可选）

### Windows
- [Windows Build Tools](https://github.com/felixrieseberg/windows-build-tools)
```bash
npm install --global windows-build-tools
```

### Linux
```bash
# Debian/Ubuntu
sudo apt-get install --no-install-recommends -y icns-utils graphicsmagick

# 构建 Electron 应用
sudo apt-get install --no-install-recommends -y electron-builder
```

## 项目结构

```
novel-writer-app/
├── src/              # React 应用源码
├── electron/         # Electron 主进程
│   ├── main.ts       # 主入口
│   └── preload.ts    # 预加载脚本（上下文桥接）
├── build/            # 构建资源（图标、权限配置）
├── dist/             # 构建后的 React 应用（Vite 输出）
├── dist-electron/    # 打包后的 Electron 应用
└── package.json      # 依赖和构建配置
```

## 功能特性

### 已实现
- ✅ TipTap 富文本编辑器（所见即所得）
- ✅ CodeMirror 源码编辑器（Markdown）
- ✅ 拖拽章节重排序
- ✅ DOCX 导出（带格式）
- ✅ TXT 导出
- ✅ Electron 桌面应用
- ✅ 跨平台构建（macOS、Windows、Linux）

### 编辑器模式
- **源码模式**: CodeMirror 原始 Markdown 编辑
- **富文本模式**: TipTap 所见即所得编辑
- **预览模式**: 渲染后的 Markdown 预览

### 键盘快捷键
- `Ctrl/Cmd + S`: 保存当前章节
- `Ctrl/Cmd + E`: 切换编辑/预览模式
- `Ctrl/Cmd + M`: 切换源码/富文本模式

## 常见问题

### macOS 构建失败
确保安装了最新的 Xcode 命令行工具：
```bash
xcode-select --install
```

### Electron 无法启动
尝试清除缓存：
```bash
rm -rf node_modules dist dist-electron
npm install
```

### DOCX 导出失败
`docx` 库需要 Node.js 18+，请确保使用兼容版本。

### 打包后应用打不开（macOS）
macOS Gatekeeper 可能会阻止未签名的应用。解决方法：
1. 右键点击应用，选择"打开"
2. 或在系统偏好设置 → 安全性与隐私 中允许

### 构建体积过大
- 使用 `electron-builder` 的 `files` 配置排除不必要的文件
- 考虑使用 `electron-updater` 进行增量更新
