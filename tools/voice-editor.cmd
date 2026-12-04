@echo off
rem Opens the voice editor: a small local web server (browsers cannot load the recordings from file://) and the page in your browser. Close the server window when done.
cd /d "%~dp0.."
start "Voice editor server (close when done)" /min python -m http.server 8124
timeout /t 2 /nobreak >nul
start "" http://localhost:8124/tools/voice-editor.html
