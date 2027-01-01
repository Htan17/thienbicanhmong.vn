; Bộ cài Windows: tạo lối tắt mở app trong cửa sổ riêng bằng Microsoft Edge (có sẵn trên Windows 10/11) hoặc Chrome.
; Nhờ chạy bằng trình duyệt thật: đăng nhập Google/X/Yahoo và thông báo đẩy hoạt động như trên web.
; Build: python3 art.py ../../icons art && makensis -INPUTCHARSET UTF8 setup.nsi
Unicode true
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!ifndef APP_URL
  !define APP_URL "https://htan17.github.io/thienbicanhmong.vn/app.html?source=exe"
!endif
!define NAME "Thiên Kiêu Bí Cảnh"
!define VER "1.0.1"
!define PUBLISHER "DTX Studio"
!define UNKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\TKBC"
Name "${NAME}"
OutFile "TKBC-Setup-${VER}.exe"
InstallDir "$LOCALAPPDATA\TKBC"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${PUBLISHER} · ${NAME} ${VER}"
VIProductVersion "${VER}.0"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "Bộ cài ${NAME}"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "LegalCopyright" "© 2026 Trieu Quoc Doan"

!define MUI_ICON "art\app.ico"
!define MUI_UNICON "art\app.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "art\side.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "art\side.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "art\header.bmp"
!define MUI_BGCOLOR "FFFFFF"

!define MUI_WELCOMEPAGE_TITLE "Chào mừng đạo hữu đến Bí Cảnh"
!define MUI_WELCOMEPAGE_TEXT "Bộ cài sẽ đưa ${NAME} lên laptop của bạn, chạy trong cửa sổ riêng.$\r$\n$\r$\n•  Đăng nhập Google, X, Yahoo như trên web$\r$\n•  Hỗ trợ thông báo khi đã đóng cửa sổ$\r$\n•  Không cần quyền quản trị, chiếm rất ít dung lượng$\r$\n$\r$\nCần có mạng ở lần mở đầu tiên.$\r$\nNhà phát triển: ${PUBLISHER}"
!insertmacro MUI_PAGE_WELCOME
Page custom OptionsPage OptionsLeave
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Cài đặt xong"
!define MUI_FINISHPAGE_TEXT "Mở app, đăng nhập rồi bấm “Bật thông báo”.$\r$\n$\r$\nĐể nhận tin cả khi đóng cửa sổ: mở Edge › Cài đặt › Hệ thống, bật “Tiếp tục chạy ứng dụng nền khi Edge đóng”."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Mở ${NAME} ngay"
!define MUI_FINISHPAGE_RUN_FUNCTION RunApp
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Vietnamese"

Var Browser
Var ChkDesk
Var ChkBoot
Var Desk
Var Boot

Function .onInit
  StrCpy $Desk ${BST_CHECKED}
  StrCpy $Boot ${BST_UNCHECKED}
  StrCpy $Browser ""
  ${ForEach} $0 1 6 + 1
    ${Select} $0
      ${Case} 1
        StrCpy $1 "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
      ${Case} 2
        StrCpy $1 "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
      ${Case} 3
        StrCpy $1 "$LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
      ${Case} 4
        StrCpy $1 "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
      ${Case} 5
        StrCpy $1 "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
      ${Case} 6
        StrCpy $1 "$LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
    ${EndSelect}
    ${If} $Browser == ""
    ${AndIf} ${FileExists} $1
      StrCpy $Browser $1
    ${EndIf}
  ${Next}
FunctionEnd

Function OptionsPage
  !insertmacro MUI_HEADER_TEXT "Tuỳ chọn cài đặt" "Chọn cách mở app trên máy này"
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 24u "Thư mục cài:$\r$\n$INSTDIR"
  Pop $0
  ${NSD_CreateCheckbox} 0 34u 100% 12u "Tạo biểu tượng ngoài màn hình chính"
  Pop $ChkDesk
  ${NSD_SetState} $ChkDesk $Desk
  ${NSD_CreateCheckbox} 0 52u 100% 12u "Mở app cùng Windows"
  Pop $ChkBoot
  ${NSD_SetState} $ChkBoot $Boot
  ${If} $Browser == ""
    StrCpy $1 "Không tìm thấy Edge/Chrome: app sẽ mở bằng trình duyệt mặc định."
  ${Else}
    StrCpy $1 "App sẽ mở trong cửa sổ riêng bằng trình duyệt đã có trên máy."
  ${EndIf}
  ${NSD_CreateLabel} 0 82u 100% 24u $1
  Pop $0
  nsDialogs::Show
FunctionEnd
Function OptionsLeave
  ${NSD_GetState} $ChkDesk $Desk
  ${NSD_GetState} $ChkBoot $Boot
FunctionEnd

!macro Link PATH
  ${If} $Browser == ""
    CreateShortcut "${PATH}" "$WINDIR\explorer.exe" '"${APP_URL}"' "$INSTDIR\app.ico"
  ${Else}
    CreateShortcut "${PATH}" "$Browser" '--app="${APP_URL}"' "$INSTDIR\app.ico"
  ${EndIf}
!macroend

Section "Cài đặt"
  SetOutPath "$INSTDIR"
  File "art\app.ico"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateDirectory "$SMPROGRAMS\${NAME}"
  !insertmacro Link "$SMPROGRAMS\${NAME}\${NAME}.lnk"
  CreateShortcut "$SMPROGRAMS\${NAME}\Gỡ cài đặt.lnk" "$INSTDIR\uninstall.exe"
  ${If} $Desk == ${BST_CHECKED}
    !insertmacro Link "$DESKTOP\${NAME}.lnk"
  ${EndIf}
  ${If} $Boot == ${BST_CHECKED}
    !insertmacro Link "$SMSTARTUP\${NAME}.lnk"
  ${EndIf}
  WriteRegStr HKCU "${UNKEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNKEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UNKEY}" "DisplayIcon" "$INSTDIR\app.ico"
  WriteRegStr HKCU "${UNKEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${UNKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNKEY}" "NoRepair" 1
SectionEnd

Function RunApp
  ExecShell "open" "$SMPROGRAMS\${NAME}\${NAME}.lnk"
FunctionEnd

Section "Uninstall"
  Delete "$DESKTOP\${NAME}.lnk"
  Delete "$SMSTARTUP\${NAME}.lnk"
  Delete "$SMPROGRAMS\${NAME}\${NAME}.lnk"
  Delete "$SMPROGRAMS\${NAME}\Gỡ cài đặt.lnk"
  RMDir "$SMPROGRAMS\${NAME}"
  Delete "$INSTDIR\app.ico"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNKEY}"
SectionEnd
