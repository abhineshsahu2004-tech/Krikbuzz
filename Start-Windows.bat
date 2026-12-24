@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 and reopen this file. & pause & exit /b 1)
if not exist node_modules\wrangler\bin\wrangler.js call npm ci
if errorlevel 1 goto failed
node scripts/embed.mjs || goto failed
call node_modules\.bin\wrangler.cmd d1 execute DB --local --file scripts/local-db.sql || goto failed
echo Open http://localhost:8787 after the server starts.
call npm run dev -- --port 8787
exit /b
:failed
echo Setup failed. Check the error above.
pause
exit /b 1
