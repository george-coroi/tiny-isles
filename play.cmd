@echo off
rem Double-click to play Tiny Isles. Close the black window to stop.
cd /d "%~dp0"
start "" http://localhost:8123/
node tools\serve.mjs
pause
