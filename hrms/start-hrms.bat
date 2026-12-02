@echo off
rem Double-click to start everything: Docker, the database and the app.
cd /d "%~dp0"
echo Starting the HRMS. Keep this window open. Close it to stop.
rem The fast version: pages open in a fraction of a second. (npm run dev is the slow development mode.)
call npm run serve
pause
