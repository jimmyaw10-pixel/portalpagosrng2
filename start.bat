@echo off
cd /d "%~dp0"
echo Instalando dependencias...
call npm install
if errorlevel 1 (
  echo No se pudo instalar. Abre esta carpeta en cmd e intenta npm install.
  pause
  exit /b 1
)
echo.
echo.
echo Abre http://localhost:3000
echo Debes ver campos de NUMERO DE TARJETA, VENCE y CVC.
echo Si se abre una ventana de Wompi, no es esta version.
echo.
call npm run dev
