@echo off
setlocal

echo Starting ZhiFrame Workbench...
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-local-services.ps1"
if errorlevel 1 goto startup_failed

start "" "http://127.0.0.1:3000/"
if errorlevel 1 goto browser_failed
exit /b 0

:startup_failed
echo ZhiFrame could not start. Check the message above.
pause
exit /b 1

:browser_failed
echo ZhiFrame is ready. Open http://127.0.0.1:3000/ in your browser.
pause
exit /b 1
