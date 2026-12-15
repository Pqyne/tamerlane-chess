@echo off
cd /d "%~dp0"
node scripts\train_stockcamel.mjs --games 2000 --endgames 400
pause
