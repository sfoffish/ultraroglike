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

where python >nul 2>nul
if errorlevel 1 goto use_node

python serve.py 8000
goto end

:use_node
echo 未找到 python，改用 Node 启动...
node serve-node.mjs 8000

:end
pause
