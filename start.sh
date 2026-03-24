#!/bin/bash

# NovelWriter Tauri 启动脚本

echo "========================================"
echo "  NovelWriter - 小说写作工具 (Tauri)"
echo "========================================"
echo ""

# 检查 Rust
if ! command -v cargo &> /dev/null; then
    echo "❌ 错误：未找到 Rust/Cargo"
    echo "   请先安装 Rust: https://rustup.rs/"
    exit 1
fi

echo "✅ Rust 版本：$(rustc --version)"
echo "✅ Cargo 版本：$(cargo --version)"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 错误：未找到 Node.js"
    exit 1
fi

echo "✅ Node.js 版本：$(node -v)"
echo ""

# 检查 node_modules
if [ ! -d "node_modules" ]; then
    echo "📦 首次运行，正在安装依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
    echo "✅ 依赖安装完成"
    echo ""
fi

# 启动 Tauri 开发模式
echo "🚀 启动 Tauri 开发模式..."
echo ""
echo "   提示："
echo "   - 应用将在 Tauri 窗口中打开"
echo "   - 按 Cmd+Option+I (macOS) 或 Ctrl+Shift+I (Linux/Windows) 打开开发者工具"
echo "   - 按 Cmd+Q (macOS) 或 Alt+F4 (Linux/Windows) 退出应用"
echo ""

npm run tauri:dev
