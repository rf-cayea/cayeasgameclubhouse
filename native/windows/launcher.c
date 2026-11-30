#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <shellapi.h>
#include <wchar.h>
static const wchar_t *CLUBHOUSE_URL=L"https://cayeasgameclubhouse.site/";
static int open_browser(const wchar_t *file) {
 if(GetFileAttributesW(file)==INVALID_FILE_ATTRIBUTES)return 0;
 wchar_t args[2048];swprintf(args,2048,L"--app=%ls",CLUBHOUSE_URL);
 return (INT_PTR)ShellExecuteW(NULL,L"open",file,args,NULL,SW_SHOWNORMAL)>32;
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE previous,PWSTR command,int show) {
 const wchar_t *names[]={L"msedge.exe",L"chrome.exe"};wchar_t key[256],path[2048];
 for(int n=0;n<2;n++)for(int hive=0;hive<2;hive++) {
  swprintf(key,256,L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\%ls",names[n]);
  DWORD size=sizeof(path);if(RegGetValueW(hive?HKEY_LOCAL_MACHINE:HKEY_CURRENT_USER,key,NULL,RRF_RT_REG_SZ,NULL,path,&size)==ERROR_SUCCESS&&open_browser(path))return 0;
 }
 const wchar_t *roots[]={L"ProgramFiles(x86)",L"ProgramFiles",L"LOCALAPPDATA"};
 const wchar_t *suffixes[]={L"\\Microsoft\\Edge\\Application\\msedge.exe",L"\\Google\\Chrome\\Application\\chrome.exe"};
 for(int r=0;r<3;r++)for(int s=0;s<2;s++){DWORD length=GetEnvironmentVariableW(roots[r],path,1700);if(length&&length<1700){wcscat(path,suffixes[s]);if(open_browser(path))return 0;}}
 if((INT_PTR)ShellExecuteW(NULL,L"open",CLUBHOUSE_URL,NULL,NULL,SW_SHOWNORMAL)>32)return 0;
 MessageBoxW(NULL,L"Connect to the internet and install Microsoft Edge or Google Chrome, then open Cayea’s Game Clubhouse again.",L"Cayea’s Game Clubhouse",MB_OK|MB_ICONINFORMATION);return 1;
}
