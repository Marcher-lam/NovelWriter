@echo off
chcp 65001 >nul
echo ========================================
echo   NovelWriter - 小说写作工具
echo ========================================
echo.

:: 检查 Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误：未找到 Node.js
    echo 请先安装 Node.js 18+: https://nodejs.org/
    pause
    exit /b 1
)

echo ✅ Node.js 版本：
node -v
echo.

:: 检查 npm
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo 错误：未找到 npm
    pause
    exit /b 1
)

echo ✅ npm 版本：
npm -v
echo.

:: 检查 node_modules
if not exist "node_modules" (
    echo 📦 首次运行，正在安装依赖...
    call npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
    echo ✅ 依赖安装完成
    echo.
)

:: 启动 Electron
echo 🚀 启动 Electron 开发模式...
echo.
echo    提示：
echo    - 应用将在 Electron 窗口中打开
echo    - 按 Ctrl+Shift+I 打开开发者工具
echo    - 按 Alt+F4 退出应用
echo.
echo    如果看到此消息但应用窗口未打开，请检查此窗口输出
echo.

call npm run electron:dev
