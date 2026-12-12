@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul || goto :missing
where npm.cmd >nul 2>nul || goto :missing
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" || goto :missing
if not exist "node_modules\.bin\wrangler.cmd" goto :install
if not exist "node_modules\.bin\vite.cmd" goto :install
goto :start
:install
echo Installing the locked dependencies. Please wait...
call npm.cmd ci --no-fund --no-audit
if errorlevel 1 goto :failed
:start
echo Starting Hanoi Travel Note. Press Ctrl+C to stop.
call npm.cmd run dev -- --open
if errorlevel 1 goto :failed
popd
exit /b 0
:missing
echo Install Node.js 24 LTS with npm, then run this file again.
echo https://nodejs.org/
goto :failed
:failed
echo Please check the messages above or see README.md.
popd
pause
exit /b 1
