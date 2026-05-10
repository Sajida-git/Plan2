# 维语 ↔ 国语 实时语音翻译网站启动脚本

# 切换到脚本所在目录
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptPath

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "   维语 ↔ 国语 实时语音翻译网站" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "项目路径: $scriptPath" -ForegroundColor Gray
Write-Host ""

$port = 8080
$url = "http://localhost:$port"

# 检查 Python
$python = Get-Command python -ErrorAction SilentlyContinue
$python3 = Get-Command python3 -ErrorAction SilentlyContinue
$node = Get-Command node -ErrorAction SilentlyContinue

Write-Host "正在启动本地服务器..." -ForegroundColor Yellow
Write-Host ""

if ($python) {
    Write-Host "使用 Python 启动服务器..." -ForegroundColor Green
    Start-Process $python.Source -ArgumentList "-m", "http.server", $port -NoNewWindow
}
elseif ($python3) {
    Write-Host "使用 Python3 启动服务器..." -ForegroundColor Green
    Start-Process $python3.Source -ArgumentList "-m", "http.server", $port -NoNewWindow
}
elseif ($node) {
    Write-Host "使用 Node.js 启动服务器..." -ForegroundColor Green
    Start-Process $node.Source -ArgumentList "npx", "serve", "-l", $port -NoNewWindow -Wait
}
else {
    Write-Host "[错误] 未找到 Python 或 Node.js！" -ForegroundColor Red
    Write-Host ""
    Write-Host "请安装以下任一环境：" -ForegroundColor Yellow
    Write-Host "  1. Python (https://www.python.org/)" -ForegroundColor White
    Write-Host "  2. Node.js (https://nodejs.org/)" -ForegroundColor White
    Write-Host ""
    Write-Host "或者直接在浏览器中打开 index.html 文件" -ForegroundColor White
    Read-Host "按 Enter 键退出"
    exit 1
}

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "服务器已启动！" -ForegroundColor Green
Write-Host ""
Write-Host "请在浏览器中访问:" -ForegroundColor Yellow
Write-Host $url -ForegroundColor Cyan
Write-Host ""
Write-Host "提示：" -ForegroundColor Yellow
Write-Host "  - 推荐使用 Chrome、Edge 或 Safari 浏览器" -ForegroundColor White
Write-Host "  - 首次使用请允许麦克风权限" -ForegroundColor White
Write-Host "  - 按 Ctrl+C 停止服务器" -ForegroundColor White
Write-Host "=========================================" -ForegroundColor Cyan

# 自动打开浏览器
Start-Sleep -Seconds 2
try {
    Start-Process $url
}
catch {
    # 浏览器打开失败，不报错
}

Write-Host ""
Read-Host "按 Enter 键停止服务器"

# 清理进程
Get-Process | Where-Object { $_.ProcessName -match "python|node" } | Stop-Process -Force -ErrorAction SilentlyContinue
Write-Host "服务器已停止" -ForegroundColor Green
