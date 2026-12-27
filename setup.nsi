Unicode true
!include MUI2.nsh
!include x64.nsh
Name "もっちゃん"
OutFile "dist/omochi-setup.exe"
InstallDir "$LOCALAPPDATA\Programs\omochi"
RequestExecutionLevel user
SetCompressor /SOLID zlib
ShowInstDetails nevershow
AutoCloseWindow true
VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1041 "ProductName" "もっちゃん"
VIAddVersionKey /LANG=1041 "FileDescription" "もっちゃん セットアップ"
VIAddVersionKey /LANG=1041 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1041 "LegalCopyright" "-"
!define MUI_ICON "assets/icon.ico"
!define MUI_UNICON "assets/icon.ico"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Japanese"
!define UK "Software\Microsoft\Windows\CurrentVersion\Uninstall\omochi"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "このパソコンでは使えません（64ビットのWindowsが必要です）。"
    Abort
  ${EndIf}
FunctionEnd
Section
  nsExec::Exec 'taskkill /F /IM omochi.exe'
  Pop $0
  Sleep 700
  SetOutPath "$INSTDIR"
  File /r "dist/win-unpacked/*.*"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\RunOnce" "MocchanRepair"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  Delete "$DESKTOP\おもち.lnk" ; its name in 0.1.0
  Delete "$SMPROGRAMS\おもち.lnk"
  CreateShortCut "$DESKTOP\もっちゃん.lnk" "$INSTDIR\omochi.exe"
  CreateShortCut "$SMPROGRAMS\もっちゃん.lnk" "$INSTDIR\omochi.exe"
  WriteRegStr HKCU "${UK}" "DisplayName" "もっちゃん"
  WriteRegStr HKCU "${UK}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UK}" "DisplayIcon" "$INSTDIR\omochi.exe"
  WriteRegStr HKCU "${UK}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${UK}" "NoModify" 1
  WriteRegDWORD HKCU "${UK}" "NoRepair" 1
  Exec '"$INSTDIR\omochi.exe"'
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM omochi.exe'
  Pop $0
  Sleep 700
  ; only the files that were put there, never a folder's other contents
!include "dist/files.nsh"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\もっちゃん.lnk"
  Delete "$SMPROGRAMS\もっちゃん.lnk"
  DeleteRegKey HKCU "${UK}"
SectionEnd
