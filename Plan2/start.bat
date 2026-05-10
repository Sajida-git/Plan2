@echo off
chcp 65001 >nul

:: 切换到脚本所在目录
cd /d "%~dp0"

echo =========================================
echo    维语 ↔ 国语 实时语音翻译网站
echo =========================================
echo.
echo 正在启动本地服务器...
echo.
echo 请使用 Chrome/Edge/Safari 浏览器访问:
echo http://localhost:8080
echo.
echo 按 Ctrl+C 停止服务器
echo =========================================
echo.

:: 检查 Python 是否安装
python --version >nul 2>&1
if %errorlevel% == 0 (
    echo 使用 Python 启动服务器...
    python -m http.server 8080
    goto :end
)

:: 检查 Python3 是否安装
python3 --version >nul 2>&1
if %errorlevel% == 0 (
    echo 使用 Python3 启动服务器...
    python3 -m http.server 8080
    goto :end
)

:: 检查 Node.js 是否安装
node --version >nul 2>&1
if %errorlevel% == 0 (
    echo 使用 Node.js 启动服务器...
    npx serve -l 8080
    goto :end
)

echo.
echo [错误] 未找到 Python 或 Node.js！
echo.
echo 请安装以下任一环境：
echo   1. Python (https://www.python.org/)
echo   2. Node.js (https://nodejs.org/)
echo.
echo 或者直接在浏览器中打开 index.html 文件
echo.
pause

:end
