Unicode true
!include "MUI2.nsh"
Name "Cayea’s Game Clubhouse"
OutFile "../out/Cayeas-Game-Clubhouse-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\CayeaDigital\GameClubhouse"
InstallDirRegKey HKCU "Software\CayeaDigital\GameClubhouse" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "../build/clubhouse.ico"
!define MUI_UNICON "../build/clubhouse.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "Install Cayea’s Game Clubhouse for Windows.$\r$\n$\r$\nThis online desktop client uses Microsoft Edge or Google Chrome for its app window. Your normal browser is the fallback.$\r$\n$\r$\nAn internet connection and authorized private sign-in are required. This preview installer is unsigned. No payments are enabled."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\CayeasGameClubhouse.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section "Cayea’s Game Clubhouse (required)" Core
 SectionIn RO
 SetShellVarContext current
 SetOutPath "$INSTDIR"
 File "../build/CayeasGameClubhouse.exe"
 File "../build/clubhouse.ico"
 File "../README.txt"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateDirectory "$SMPROGRAMS\Cayea Digital"
 CreateShortcut "$SMPROGRAMS\Cayea Digital\Cayea’s Game Clubhouse.lnk" "$INSTDIR\CayeasGameClubhouse.exe" "" "$INSTDIR\clubhouse.ico"
 WriteRegStr HKCU "Software\CayeaDigital\GameClubhouse" "InstallDir" "$INSTDIR"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "DisplayName" "Cayea’s Game Clubhouse"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "DisplayVersion" "0.2.0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "Publisher" "Cayea Digital"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "DisplayIcon" "$INSTDIR\clubhouse.ico"
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "NoModify" 1
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse" "NoRepair" 1
SectionEnd
Section /o "Desktop shortcut" Desktop
 CreateShortcut "$DESKTOP\Cayea’s Game Clubhouse.lnk" "$INSTDIR\CayeasGameClubhouse.exe" "" "$INSTDIR\clubhouse.ico"
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 Delete "$DESKTOP\Cayea’s Game Clubhouse.lnk"
 Delete "$SMPROGRAMS\Cayea Digital\Cayea’s Game Clubhouse.lnk"
 RMDir "$SMPROGRAMS\Cayea Digital"
 Delete "$INSTDIR\CayeasGameClubhouse.exe"
 Delete "$INSTDIR\clubhouse.ico"
 Delete "$INSTDIR\README.txt"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "Software\CayeaDigital\GameClubhouse"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CayeasGameClubhouse"
SectionEnd
