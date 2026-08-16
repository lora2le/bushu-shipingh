@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo 未找到 Node.js，请先安装 Node.js 20 或更高版本：
  echo https://nodejs.org/zh-cn/download
  echo.
  pause
  exit /b 1
)

node src\launcher.js
set "EXIT_CODE=%ERRORLEVEL%"

echo.
echo 执行结束。
pause
exit /b %EXIT_CODE%

