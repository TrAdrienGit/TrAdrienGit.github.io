@echo off
rem Opens the window that starts and stops the local site. Headless: no console stays on the screen.
start "" /D "%SystemRoot%" conhost.exe --headless powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -File "%~dp0tools\site-button.ps1"
