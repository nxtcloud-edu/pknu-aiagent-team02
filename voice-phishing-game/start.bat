@echo off
cd /d "%~dp0"
curl -s -o nul http://localhost:8080 && (start http://localhost:8080 & exit /b)
if not exist node_modules call npm install --omit=dev
start "" /min cmd /c "for /l %%i in (1,1,60) do curl -s -o nul http://localhost:8080 && (start http://localhost:8080 & exit) || timeout /t 1 >nul"
call npm run dev
pause
