# NovelWriter - 构建说明

## 开发模式

```bash
# 安装前端依赖
npm install

# 以 Tauri 桌面应用开发模式运行（包含完整核心功能）
npm run tauri:dev

# 仅运行 Vite 前端开发服务器（不支持本地文件/数据库等功能）
npm run dev
```

## 构建

### 构建当前平台
```bash
npm run tauri:build
```

### 构建特定的 macOS 平台版本

```bash
# 构建 macOS 等平台通用版本（统一支持 Intel 芯片与 Apple Silicon 芯片）
npm run tauri:build:mac
```

## 输出文件

构建完成的应用将被统一放置在 `src-tauri/target/release/bundle/` 目录下，包含但不限于 `.dmg`、`.app`、`.deb`、`.msi` 或 `.exe`，具体取决于你编译所在的宿主平台。

- **macOS**: `NovelWriter_0.1.0_x64.dmg`, `NovelWriter.app` 等
- **Windows**: `NovelWriter_0.1.0_x64_en-US.msi`
- **Linux**: `novelwriter_0.1.0_amd64.deb`

## 前置要求

由于底层由 Rust 提供，需要配置 Tauri 开发环境。

### 安装 Node.js 和 Rust
- Node.js >= 18.x
- Rust >= 1.77.2 安装: `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`

### macOS
- Xcode 命令行工具: `xcode-select --install`
- 签名需要：Apple Developer ID（本地分发与开发可选，跳过即可）

### Windows
- [C++ 构建工具 / Visual Studio 2022 Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- 确保勾选 C++ 桌面开发工作负载。

### Linux
```bash
# Ubuntu/Debian 必需依赖
sudo apt update
sudo apt install libwebkit2gtk-4.0-dev \
    build-essential \
    curl \
    wget \
    file \
    libssl-dev \
    libgtk-3-dev \
    libayatanappindicator3-dev \
    librsvg2-dev
```

## 项目结构

```
novel-writer-app/
├── src-tauri/        # Tauri (Rust) 后端主进程与服务
│   ├── src/          # Rust 源代码 (IPC 处理)
│   ├── build.rs      # Rust 编译脚本
│   ├── Cargo.toml    # Rust 依赖声明
│   └── tauri.conf.json # Tauri 应用配置文件
├── src/              # React 应用源码
├── build/            # 预编译资源图标与权限配置文件
├── dist/             # 构建后的纯前端静态资源
├── package.json      # Node.js 脚本、Vite 和开发依赖
```

## 功能特性

### 已实现
- ✅ TipTap 富文本编辑器（WYSIWYG 模式）
- ✅ CodeMirror 源码编辑器（原生 Markdown 渲染）
- ✅ 目录导航树及拖拽章节重排功能
- ✅ DOCX 与 TXT 格式全覆盖导出（带渲染格式）
- ✅ Tauri 轻量桌面级驱动，极低的运行内存
- ✅ 跨平台支持（macOS、Windows、Linux）
- ✅ 大语言模型 (LLM) 赋能的辅助写作面板（跨域支持）

### 编辑器模式切换
- **源码模式**: CodeMirror 原生 Markdown 标记编辑
- **富文本模式**: TipTap 所见即所得编辑
- **预览模式**: 渲染后的实时 Markdown 预览

### 键盘快捷键
- `Ctrl/Cmd + S`: 保存当前正在编辑的章节到文件
- `Ctrl/Cmd + E`: 切换 编辑/只读预览 模式
- `Ctrl/Cmd + M`: 切换 源码/富文本 (Markdown/WYSIWYG) 模块

## 常见问题

### macOS 打包应用打不开？
macOS Gatekeeper 系统为了防范未知来源软件可能会阻止未签名的应用。解决方法：
1. 找到对应的 `.app`，右键点击，按住 `Option` 键，点击**打开**。
2. 或前往机器**系统偏好设置** → **隐私与安全性**，点击 "仍要打开" NovelWriter。

### Linux 上没有 libwebkit2gtk 的构建问题？
可能因为不同的系统代号采用了高版本的库，可以通过 `apt search libwebkit2gtk` 寻找最新的类似开发库，如 `libwebkit2gtk-4.1-dev`。

### Rust 或者 Tauri 编译失败
如果你遇到依赖错误或者 Rust 链无法下载包，考虑以下方案：
```bash
# 将 Rust 镜像换至国内代理加速 (在 ~/.cargo/config 中配置)
rustup update stable
rm -rf src-tauri/target
npm run tauri:dev
```
