@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Unicorns vs Dragons
echo.
echo  Unicorns vs Dragons
echo  Starting the game...
echo.

set "LOG=%TEMP%\uvd-play.log"
set "PORTFILE=%TEMP%\uvd-port.txt"
>>"%LOG%" echo ---- %DATE% %TIME% ----
>>"%LOG%" echo folder %CD%

call :findnode
if defined NODE goto havenode

call :findpython
if defined PY goto havepython

echo Node.js was not found, and neither was Python.
echo.
echo Install Node.js from https://nodejs.org
echo Use the default settings, then double-click this again.
echo.
>>"%LOG%" echo no node and no python
pause
exit /b 1

:havenode
>>"%LOG%" echo node %NODE%
call :probe 8765
if "%PROBE%"=="0" (
  set "PORT=8765"
  goto openbrowser
)
del "%PORTFILE%" 2>nul
echo Starting the game server...
>>"%LOG%" echo starting node
set "UVD_PORTFILE=%PORTFILE%"
set "UVD_PORT=8765"
REM Relative script name on purpose: the folder path contains a space,
REM and a quoted full path is split before Node ever sees it.
start "Unicorns vs Dragons server" /min "%NODE%" scripts\static-server.mjs
goto waitport

:havepython
>>"%LOG%" echo python %PY%
call :probepy 8765
if "%PROBE%"=="0" (
  set "PORT=8765"
  goto openbrowser
)
del "%PORTFILE%" 2>nul
echo Starting the game server...
>>"%LOG%" echo starting python
set "UVD_PORTFILE=%PORTFILE%"
set "UVD_PORT=8765"
start "Unicorns vs Dragons server" /min "%PY%" scripts\static-server.py
goto waitport

:waitport
set /a N=0
:waitloop
if exist "%PORTFILE%" goto readport
set /a N+=1
if %N% GEQ 20 goto serverfail
ping 127.0.0.1 -n 2 >nul
goto waitloop

:readport
set "PORT="
set /p PORT=<"%PORTFILE%"
if not defined PORT goto serverfail
REM The port file is written only after the server is actually listening.
REM Do not probe it again: a second check can fail even when the browser
REM would connect, and then the game never opens.
goto openbrowser

:openbrowser
>>"%LOG%" echo opened http://127.0.0.1:%PORT%/
echo.
echo  The game is opening in your browser.
echo  A minimized window named "Unicorns vs Dragons server"
echo  stays running while you play. Closing it stops the game.
echo  You can close this window.
echo.
start "" "http://127.0.0.1:%PORT%/"
ping 127.0.0.1 -n 4 >nul
exit /b 0

:serverfail
echo.
echo  The game server did not start.
echo  If a window named "Unicorns vs Dragons server" is open,
echo  read what it says.
echo  A note was saved here:
echo    %LOG%
echo.
>>"%LOG%" echo server did not start
pause
exit /b 1

:findnode
set "NODE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%LocalAppData%\Programs\nodejs\node.exe" set "NODE=%LocalAppData%\Programs\nodejs\node.exe"
if not defined NODE call :findnode86
if defined NODE goto :eof
for /f "delims=" %%N in ('where node 2^>nul') do call :keepnode "%%N"
goto :eof

:findnode86
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE=%ProgramFiles(x86)%\nodejs\node.exe"
goto :eof

:keepnode
set "CAND=%~1"
echo "%CAND%" | findstr /i "WindowsApps" >nul
if errorlevel 1 if not defined NODE set "NODE=%CAND%"
goto :eof

:findpython
set "PY="
for /f "delims=" %%P in ('where py 2^>nul') do call :keeppy "%%P"
if defined PY goto :eof
for /f "delims=" %%P in ('where python 2^>nul') do call :keeppy "%%P"
goto :eof

:keeppy
set "CAND=%~1"
echo "%CAND%" | findstr /i "WindowsApps" >nul
if errorlevel 1 if not defined PY set "PY=%CAND%"
goto :eof

:probe
set "PROBE=1"
"%NODE%" "%~dp0scripts\play-ready.mjs" %1
if %ERRORLEVEL%==0 set "PROBE=0"
goto :eof

:probepy
set "PROBE=1"
"%PY%" -c "import sys,urllib.request; u='http://127.0.0.1:'+sys.argv[1]+'/'; t=urllib.request.urlopen(u, timeout=1).read().decode('utf-8','replace'); sys.exit(0 if 'Unicorns vs Dragons' in t else 2)" %1
if %ERRORLEVEL%==0 set "PROBE=0"
goto :eof
