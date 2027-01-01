Unicode True
!ifndef VERSION
  !define VERSION "0.1.1"
!endif
!ifndef PAYLOAD
  !define PAYLOAD "..\..\dist\win-unpacked"
!endif
!ifndef OUTFILE
  !define OUTFILE "..\..\dist\EOSA-KOOK-Bot-Pro-${VERSION}-x64-Portable.exe"
!endif
Name "EOSA KOOK Bot Pro Portable"
OutFile "${OUTFILE}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SilentInstall silent
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "EOSA KOOK Bot Pro Portable"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "EOSA WIKI"
Section
  InitPluginsDir
  SetOutPath "$PLUGINSDIR\app"
  File /r "${PAYLOAD}\*.*"
  ExecWait "$PLUGINSDIR\app\EOSA KOOK Bot Pro.exe"
SectionEnd
