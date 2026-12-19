@echo off
cd /d "%~dp0"
echo Subiendo ESTA carpeta a Railway (formulario de tarjeta, sin widget)...
call npm install
if errorlevel 1 (
  echo Fallo npm install.
  pause
  exit /b 1
)
npx --yes @railway/cli up --yes
echo.
echo Si pide login, entra en railway.app y vuelve a ejecutar este archivo.
pause
