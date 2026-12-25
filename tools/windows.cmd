@echo off
setlocal
pushd "%~dp0.."
if not defined VSCMD_VER (
  for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VSROOT=%%i"
)
if not defined VSCMD_VER if defined VSROOT call "%VSROOT%\VC\Auxiliary\Build\vcvars64.bat"
if not defined VSCMD_VER exit /b 1
node tools\build.mjs
if errorlevel 1 exit /b 1
python tools\windows.py
if errorlevel 1 exit /b 1
popd
endlocal

