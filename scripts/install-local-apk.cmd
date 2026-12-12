@echo off
setlocal
cd /d %~dp0..
set ADB=C:\Users\tobia\Downloads\sdk\platform-tools\adb.exe
if not exist "%ADB%" set ADB=adb
set APK=android\app\build\outputs\apk\release\app-release.apk
if not exist "%APK%" (
  echo APK not found: %APK%
  echo Run the local build first, then run this script again.
  pause
  exit /b 1
)
echo Devices:
"%ADB%" devices
echo.
echo Installing %APK% ...
"%ADB%" install -r "%APK%"
if errorlevel 1 (
  echo.
  echo Install failed. Is the phone connected by USB with USB debugging on?
  pause
  exit /b 1
)
echo Launching SEEK ...
"%ADB%" shell monkey -p app.seek.mobile -c android.intent.category.LAUNCHER 1
echo.
echo Done. You can unplug the phone.
pause
