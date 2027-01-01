Unicode True
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!ifndef VERSION
  !define VERSION "0.1.1"
!endif
!ifndef PAYLOAD
  !define PAYLOAD "..\..\dist\win-unpacked"
!endif
!ifndef OUTFILE
  !define OUTFILE "..\..\dist\EOSA-KOOK-Bot-Pro-${VERSION}-x64-Setup.exe"
!endif
Name "EOSA KOOK Bot Pro"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\EOSA KOOK Bot Pro"
; 更新时复用上次安装路径（原路径覆盖，不弹目录选择）
InstallDirRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "EOSA KOOK Bot Pro"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "CompanyName" "EOSA WIKI"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\EOSA KOOK Bot Pro.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"
; 软件内一键更新静默：electron-updater 必传 --updated，认到就整程静默（不只靠 /S，防提权转发丢参数弹 Setup）
Function .onInit
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "--updated" $R1
  IfErrors +2 0
    SetSilent silent
  ClearErrors
  ${GetOptions} $R0 "/S" $R1
  IfErrors +2 0
    SetSilent silent
FunctionEnd
Section "Install"
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*.*"
  CreateShortcut "$DESKTOP\EOSA KOOK Bot Pro.lnk" "$INSTDIR\EOSA KOOK Bot Pro.exe"
  CreateDirectory "$SMPROGRAMS\EOSA KOOK Bot Pro"
  CreateShortcut "$SMPROGRAMS\EOSA KOOK Bot Pro\EOSA KOOK Bot Pro.lnk" "$INSTDIR\EOSA KOOK Bot Pro.exe"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "DisplayName" "EOSA KOOK Bot Pro"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "Publisher" "EOSA WIKI"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "InstallLocation" "$INSTDIR"
  ${If} ${Silent}
    ; 静默更新：装完直接拉起新版，全程不弹 Setup 窗口
    Sleep 800
    Exec '"$INSTDIR\EOSA KOOK Bot Pro.exe"'
  ${EndIf}
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro" "UninstallString" "$\"$INSTDIR\Uninstall.exe$\""
SectionEnd
Section "Uninstall"
  Delete "$DESKTOP\EOSA KOOK Bot Pro.lnk"
  Delete "$SMPROGRAMS\EOSA KOOK Bot Pro\EOSA KOOK Bot Pro.lnk"
  RMDir "$SMPROGRAMS\EOSA KOOK Bot Pro"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\EOSA KOOK Bot Pro"
SectionEnd
