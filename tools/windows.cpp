#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <ole2.h>
#include <algorithm>
#include <shlobj.h>
#include <shlwapi.h>
#include <wrl.h>
#include <WebView2.h>
#include <string>
#include <vector>
#include "../check/fixture.h"
using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
using namespace std;
namespace {
constexpr wchar_t url[]=L"https://dustbyte.local/index.html";
constexpr wchar_t title[]=L"尘境突袭 · DUSTBYTE";
constexpr UINT closeNow=WM_APP+1;
HWND window;
ComPtr<ICoreWebView2Controller> controller;
ComPtr<ICoreWebView2> web;
bool full=false,closing=false,testing=false,probeBusy=false;
RECT normal;
int result=0;
void fail(HRESULT hr){
  if(result)return;
  result=1;
  wchar_t text[256];
  swprintf_s(text,L"游戏窗口无法启动（0x%08X）。请检查 Microsoft Edge WebView2 运行时，或直接打开网页版 index.html。",unsigned(hr));
  if(!testing)MessageBoxW(window,text,title,MB_OK|MB_ICONERROR);
  PostMessage(window,closeNow,0,0);
}
void sizeView(){
  if(!controller)return;
  RECT r;
  GetClientRect(window,&r);
  controller->put_Bounds(r);
}
void fullscreen(bool value){
  if(full==value)return;
  if(!full)GetWindowRect(window,&normal);
  full=value;
  RECT r=normal;
  if(value){
    MONITORINFO monitor={sizeof(monitor)};
    GetMonitorInfo(MonitorFromWindow(window,MONITOR_DEFAULTTONEAREST),&monitor);
    r=monitor.rcMonitor;
  }
  SetWindowLongPtr(window,GWL_STYLE,(value?WS_POPUP:WS_OVERLAPPEDWINDOW)|(GetWindowLongPtr(window,GWL_STYLE)&WS_VISIBLE)|WS_CLIPCHILDREN);
  SetWindowPos(window,nullptr,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_NOZORDER|SWP_FRAMECHANGED|SWP_NOACTIVATE);
  sizeView();
  if(web)web->PostWebMessageAsString(value?L"fullscreen":L"windowed");
}
void finish(){
  if(closing)return;
  closing=true;
  if(web&&SUCCEEDED(web->PostWebMessageAsString(L"closing"))){
    SetTimer(window,1,1700,nullptr);
  }else PostMessage(window,closeNow,0,0);
}
// Self-test uses a separate profile and an offscreen, non-activating window.
void probe(){
  if(!web||probeBusy)return;
  probeBusy=true;
  web->ExecuteScript(LR"js((()=>{
    const boot=document.getElementById('loading')
    const area=document.getElementById('area')
    const deploy=document.getElementById('deploy')
    if(!boot?.hidden||!area?.textContent||!deploy)return false
    if(!window.chrome?.webview||document.location.hostname!=='dustbyte.local')return false
    if(!document.body.classList.contains('playing')){
      const click=id=>document.querySelector('[data-do="'+id+'"]')?.click()
      if(!window.testImport){
        window.testImport=true
        click('mode');click('saves')
        const files=new DataTransfer(),field=document.querySelector('#import-save')
        const bytes=Uint8Array.from(atob(')js" LEGACY_FIXTURE LR"js('),c=>c.charCodeAt(0))
        files.items.add(new File([bytes],'previous.json',{type:'application/json'}))
        field.files=files.files
        field.dispatchEvent(new Event('change',{bubbles:true}))
      }else click('confirm')
      return false
    }
    const save=JSON.parse(localStorage.getItem('dustbyte-v1:auto2'))
    if(save?.stats?.broken!==375||area.textContent!=='空中工厂')return false
    const key=(code,on)=>document.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
    const running=!document.querySelector('#sprinting').hidden
    if(!window.testPhase){
      key('AltLeft',true);key('KeyW',true);key('KeyD',true);key('AltLeft',false)
      window.testPhase=1;return false
    }
    if(window.testPhase===1){
      if(!running)return false
      key('KeyW',false);window.testPhase=2;return false
    }
    if(window.testPhase===2){
      if(!running)return false
      key('KeyD',false);window.testPhase=3;return false
    }
    if(running)return false
    const elapsed=document.querySelector('#elapsed')?.textContent
    if(!elapsed)return false
    window.testStart??=elapsed
    return document.querySelector('#world').getContext('webgl2').getError()===0 &&
      elapsed!==window.testStart
  })())js",Callback<ICoreWebView2ExecuteScriptCompletedHandler>(
    [](HRESULT status,LPCWSTR json)->HRESULT{
      probeBusy=false;
      if(SUCCEEDED(status)&&json&&wcscmp(json,L"true")==0){
        KillTimer(window,2);
        finish();
      }
      return S_OK;
    }).Get());
}
LRESULT CALLBACK windowProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp){
  switch(msg){
    case WM_ERASEBKGND:return 1;
    case WM_GETMINMAXINFO:{
      auto limits=reinterpret_cast<MINMAXINFO*>(lp);
      limits->ptMinTrackSize={640,420};return 0;
    }
    case WM_SYSCOMMAND:if((wp&0xfff0)==SC_KEYMENU)return 0;break;
    case WM_SETFOCUS:
      if(controller&&!testing)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
      return 0;
    case WM_SIZE:
      if(controller)controller->put_IsVisible(wp!=SIZE_MINIMIZED);
      sizeView();return 0;
    case WM_MOVE:if(controller)controller->NotifyParentWindowPositionChanged();return 0;
    case WM_DPICHANGED: {
      auto r=reinterpret_cast<RECT*>(lp);
      SetWindowPos(hwnd,nullptr,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER|SWP_NOACTIVATE);
      return 0;
    }
    case WM_TIMER:
      if(wp==1){if(testing)result=3;PostMessage(hwnd,closeNow,0,0);}
      if(wp==2)probe();
      if(wp==3){result=2;PostMessage(hwnd,closeNow,0,0);}
      return 0;
    case WM_CLOSE:finish();return 0;
    case closeNow:
      if(controller)controller->Close();
      web.Reset();controller.Reset();DestroyWindow(hwnd);return 0;
    case WM_DESTROY:PostQuitMessage(result);return 0;
  }
  return DefWindowProc(hwnd,msg,wp,lp);
}
HRESULT setup(ICoreWebView2Environment* env,ICoreWebView2Controller* ctrl){
  controller=ctrl;
  if(FAILED(controller->get_CoreWebView2(&web)))return E_FAIL;
  ComPtr<ICoreWebView2Settings> base;
  web->get_Settings(&base);
  if(!base)return E_FAIL;
  base->put_AreDefaultContextMenusEnabled(FALSE);
  base->put_IsStatusBarEnabled(FALSE);
  base->put_AreDevToolsEnabled(FALSE);
  base->put_AreHostObjectsAllowed(FALSE);
  base->put_IsZoomControlEnabled(FALSE);
  ComPtr<ICoreWebView2Settings6> cfg;
  if(FAILED(base.As(&cfg)))return E_NOINTERFACE;
  cfg->put_AreBrowserAcceleratorKeysEnabled(FALSE);
  cfg->put_IsSwipeNavigationEnabled(FALSE);
  cfg->put_IsPinchZoomEnabled(FALSE);
  cfg->put_IsGeneralAutofillEnabled(FALSE);
  cfg->put_IsPasswordAutosaveEnabled(FALSE);
  EventRegistrationToken tok{};
  controller->add_AcceleratorKeyPressed(Callback<ICoreWebView2AcceleratorKeyPressedEventHandler>(
    [](ICoreWebView2Controller*,ICoreWebView2AcceleratorKeyPressedEventArgs* args)->HRESULT{
      UINT vk=0; COREWEBVIEW2_KEY_EVENT_KIND kind{};
      args->get_VirtualKey(&vk);args->get_KeyEventKind(&kind);
      if(vk==VK_F4&&kind==COREWEBVIEW2_KEY_EVENT_KIND_SYSTEM_KEY_DOWN&&(GetKeyState(VK_MENU)&0x8000)){
        args->put_Handled(TRUE);PostMessage(window,WM_CLOSE,0,0);
      }
      return S_OK;
    }).Get(),&tok);
  web->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
    [](ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* e)->HRESULT{
      e->put_Handled(TRUE);return S_OK;
    }).Get(),&tok);
  web->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
    [](ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* e)->HRESULT{
      LPWSTR uri=nullptr;e->get_Uri(&uri);
      if(!uri||wcscmp(uri,url)!=0)e->put_Cancel(TRUE);
      CoTaskMemFree(uri);return S_OK;
    }).Get(),&tok);
  // A stable private origin keeps game saves independent of the executable's path.
  // Serve exactly the embedded HTML. No local server and no filesystem mapping.
  ComPtr<ICoreWebView2Environment> environment=env;
  web->AddWebResourceRequestedFilter(L"https://dustbyte.local/*",COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
  web->add_WebResourceRequested(Callback<ICoreWebView2WebResourceRequestedEventHandler>(
    [environment](ICoreWebView2*,ICoreWebView2WebResourceRequestedEventArgs* e)->HRESULT{
      ComPtr<ICoreWebView2WebResourceRequest> request;
      ComPtr<ICoreWebView2WebResourceResponse> response;
      e->get_Request(&request);
      LPWSTR uri=nullptr;request->get_Uri(&uri);
      bool approved=uri&&wcscmp(uri,url)==0;
      CoTaskMemFree(uri);
      ComPtr<IStream> stream;
      if(approved){
        HRSRC data=FindResource(nullptr,MAKEINTRESOURCE(101),RT_RCDATA);
        auto html=static_cast<const BYTE*>(LockResource(LoadResource(nullptr,data)));
        stream.Attach(SHCreateMemStream(html,SizeofResource(nullptr,data)));
      }
      environment->CreateWebResourceResponse(stream.Get(),approved?200:404,approved?L"OK":L"Not Found",
        L"Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-ancestors 'none'", &response);
      return e->put_Response(response.Get());
    }).Get(),&tok);
  web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
    [](ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* e)->HRESULT{
      LPWSTR source=nullptr,message=nullptr;
      e->get_Source(&source);
      if(source&&wcscmp(source,url)==0&&SUCCEEDED(e->TryGetWebMessageAsString(&message))&&message){
        if(wcscmp(message,L"toggle")==0&&!testing)fullscreen(!full);
        else if(wcscmp(message,L"quit")==0)PostMessage(window,WM_CLOSE,0,0);
        else if(wcscmp(message,L"saved")==0&&closing)PostMessage(window,closeNow,0,0);
      }
      CoTaskMemFree(message);CoTaskMemFree(source);return S_OK;
    }).Get(),&tok);
  web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
    [](ICoreWebView2*,ICoreWebView2NavigationCompletedEventArgs* e)->HRESULT{
      BOOL loaded=FALSE;e->get_IsSuccess(&loaded);
      if(!loaded&&!closing)fail(E_FAIL);
      else if(testing)SetTimer(window,2,110,nullptr);
      if(loaded)web->PostWebMessageAsString(full?L"fullscreen":L"windowed");
      return S_OK;
    }).Get(),&tok);
  controller->put_IsVisible(TRUE);sizeView();
  if(!testing)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
  return web->Navigate(url);
}
}
int APIENTRY wWinMain(HINSTANCE instance,HINSTANCE,LPWSTR command,int){
  testing=wcscmp(command,L"--self-test")==0;
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  if(FAILED(OleInitialize(nullptr)))return 4;
  WNDCLASSEX cls={sizeof(cls)};
  cls.lpfnWndProc=windowProc;cls.hInstance=instance;cls.hCursor=LoadCursor(nullptr,IDC_ARROW);
  cls.hIcon=LoadIcon(instance,MAKEINTRESOURCE(1));cls.lpszClassName=L"DustbyteWindow";
  cls.hbrBackground=CreateSolidBrush(RGB(22,35,52));
  RegisterClassEx(&cls);
  RECT area; SystemParametersInfo(SPI_GETWORKAREA,0,&area,0);
  int w=min(1440L,(area.right-area.left)*9/10),h=min(900L,(area.bottom-area.top)*9/10);
  window=CreateWindowEx(testing?WS_EX_NOACTIVATE|WS_EX_TOOLWINDOW:0,cls.lpszClassName,title,WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,
    testing?-12000:(area.left+area.right-w)/2,testing?-12000:(area.top+area.bottom-h)/2,
    testing?960:w,testing?640:h,nullptr,nullptr,instance,nullptr);
  if(!window)return 5;
  if(testing){
    ShowWindow(window,SW_SHOWNOACTIVATE);
    SetTimer(window,3,30000,nullptr);
  }else if(wcscmp(command,L"--windowed")==0)ShowWindow(window,SW_SHOWNORMAL);
  else {fullscreen(true);ShowWindow(window,SW_SHOWNORMAL);}
  UpdateWindow(window);
  PWSTR local=nullptr;
  if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&local)))return 6;
  wstring path=wstring(local)+L"\\Dustbyte\\"+(testing?L"SelfTest":L"Player");
  CoTaskMemFree(local);
  HRESULT hr=CreateCoreWebView2EnvironmentWithOptions(nullptr,path.c_str(),nullptr,
    Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
      [](HRESULT status,ICoreWebView2Environment* env)->HRESULT{
        if(FAILED(status)||!env){fail(status);return S_OK;}
        ComPtr<ICoreWebView2Environment> owner=env;
        HRESULT res=env->CreateCoreWebView2Controller(window,
          Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
            [owner](HRESULT r,ICoreWebView2Controller* ctrl)->HRESULT{
              if(SUCCEEDED(r)&&ctrl)r=setup(owner.Get(),ctrl);
              if(FAILED(r)||!ctrl)fail(r);
              return S_OK;
            }).Get());
        if(FAILED(res))fail(res);
        return S_OK;
      }).Get());
  if(FAILED(hr))fail(hr);
  MSG message;
  while(GetMessage(&message,nullptr,0,0)>0){TranslateMessage(&message);DispatchMessage(&message);}
  OleUninitialize();
  return result;
}

