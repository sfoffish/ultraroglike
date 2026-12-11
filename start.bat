@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   迪迦 . 光之继承者
echo   本地地址: http://127.0.0.1:8000
echo   关闭本窗口即可停止服务器
echo   已禁用缓存：改完代码刷新即可看到
echo ==========================================
echo.
start "" /b cmd /c "timeout /t 1 >nul & start http://127.0.0.1:8000"

rem 实测 python 是否真能执行：Windows 应用商店的 python.exe 只是占位符，会以 9009 退出
python -c "import sys" >nul 2>nul
if errorlevel 1 goto use_node

python serve.py 8000
goto end

:use_node
where node >nul 2>nul
if errorlevel 1 goto no_runtime
echo 未找到可用的 Python，改用 Node 启动...
node serve-node.mjs 8000
goto end

:no_runtime
echo.
echo [错误] 没有找到可用的 Python 或 Node.js，无法启动本地服务器。
echo 安装其中一个即可：Node.js https://nodejs.org/  或  Python https://www.python.org/
echo.

:end
pause
