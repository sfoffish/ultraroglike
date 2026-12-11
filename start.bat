@echo off
chcp 65001 >nul
cd /d "%~dp0"

rem 想换端口只改这一行（比如被占用时改成 8010）
set "PORT=17321"

echo ==========================================
echo   迪迦 . 光之继承者
echo   本地地址: http://127.0.0.1:%PORT%
echo   关闭本窗口即可停止服务器
echo ==========================================
echo.

rem 依次尝试 Python / Node / PowerShell，谁先能用就用谁
python -c "import sys" >nul 2>nul
if not errorlevel 1 goto use_python
where node >nul 2>nul
if not errorlevel 1 goto use_node
where powershell >nul 2>nul
if not errorlevel 1 goto use_ps
goto no_runtime

:use_python
call :openbrowser 1
echo 使用 Python 启动...
python serve.py %PORT%
goto end

:use_node
call :openbrowser 1
echo 使用 Node 启动...
node serve-node.mjs %PORT%
goto end

:use_ps
call :openbrowser 3
echo 使用 PowerShell 启动（无需安装 Python 或 Node）...
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1 %PORT%
goto end

:openbrowser
start "" /b cmd /c "timeout /t %1 >nul & start http://127.0.0.1:%PORT%"
goto :eof

:no_runtime
echo.
echo [错误] 没有找到可用的 Python / Node / PowerShell，无法启动本地服务器。
echo 这个游戏需要 Windows 10 / 11，请把整个文件夹解压后双击 开始游戏.bat。
echo.

:end
pause