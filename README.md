# NovelWriter - 小说写作工具

一个专注、优雅的小说写作环境，基于 Tauri 构建。

## ⚠️ 重要提示

**必须使用 Tauri 模式运行才能使用完整功能！**

```bash
# ✅ 正确：Tauri 模式（完整功能）
npm run tauri:dev

# ❌ 错误：浏览器模式（文件功能不可用）
npm run dev
```

在 Tauri 应用中运行时，以下功能**可用**：
- ✅ 打开本地文件夹
- ✅ 创建新小说
- ✅ 导出为 TXT/DOCX
- ✅ 保存章节

## 快速开始

### 前置要求

- **Node.js 18+** 和 npm
- **Rust 1.77.2+** (安装：https://rustup.rs/)

### 安装

```bash
# 1. 安装依赖
npm install

# 2. 启动 Tauri 应用
npm run tauri:dev

# 或使用启动脚本
./start.sh  # macOS/Linux
.\start.bat # Windows
```

应用将在 Tauri 桌面窗口中打开，所有功能都可用。

### 构建生产版本

```bash
# 构建当前平台
npm run tauri:build

# 构建 macOS 通用版本（支持 Intel 和 Apple Silicon）
npm run tauri:build:mac
```

构建完成后，应用位于 `src-tauri/target/release/bundle/` 目录。

## 项目结构

```
novel-writer-app/
├── src-tauri/       # Tauri (Rust) 后端
│   ├── src/
│   │   ├── main.rs  # 主入口
│   │   └── lib.rs   # 核心逻辑和 IPC 处理
│   ├── tauri.conf.json  # Tauri 配置
│   └── Cargo.toml   # Rust 依赖
├── src/             # React 前端
│   ├── components/  # React 组件
│   ├── services/    # 业务逻辑服务
│   └── stores/      # Zustand 状态管理
└── package.json     # 前端依赖
```

## 技术栈

- **前端**: React 18 + TypeScript + Vite
- **后端**: Tauri 2.x (Rust)
- **样式**: Tailwind CSS
- **状态管理**: Zustand
- **富文本编辑器**: TipTap
- **源码编辑器**: CodeMirror 6
- **DOCX 生成**: docx

## 功能特性

### 编辑器
- ✅ TipTap 富文本编辑器（所见即所得）
- ✅ CodeMirror 源码编辑器（Markdown）
- ✅ 编辑器模式无缝切换
- ✅ 富文本格式气泡菜单

### 组织管理
- ✅ 层级章节树（卷 → 章 → 节）
- ✅ 拖拽章节重排序
- ✅ 右键菜单快速操作
- ✅ 创建/删除卷和章节

### 导出
- ✅ TXT 导出，支持扉页和目录
- ✅ DOCX 导出，支持完整格式
- ✅ 导出整部小说、当前章节或选定章节

## 键盘快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl/Cmd + S` | 保存当前章节 |
| `Ctrl/Cmd + E` | 切换编辑/预览模式 |
| `Ctrl/Cmd + M` | 切换源码/富文本模式 |

## 常见问题

### Q: Rust 安装失败？
A: 访问 https://rustup.rs/ 下载安装 rustup，然后运行 `rustup install stable`

### Q: Tauri 编译失败？
A: 确保 Rust 版本 >= 1.77.2，运行 `rustup update` 更新

### Q: macOS 应用无法打开？
A: 右键点击应用，选择"打开"，或在系统偏好设置中允许

## 许可证

MIT
