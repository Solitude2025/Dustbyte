# 尘境突袭 · Dustbyte V2.0

单人像素风 FPS。破坏掩体、搭建基地，在六张地图中挑战机械守卫。

**[下载 Windows 版 Dustbyte.exe](https://github.com/Solitude2025/Dustbyte/releases/download/v2.0/Dustbyte.exe)**　·　[观看 DEMO 原片](https://github.com/Solitude2025/Dustbyte/releases/download/v2.0/v2.0DEMO.mp4)　·　[历史版本](https://github.com/Solitude2025/Dustbyte/releases)

Windows 10 / 11 x64 下双击 EXE 即可离线游玩。需要 WebView2 运行时和 WebGL 2。按 F11 切换全屏，按 F1 查看键位。

也可下载[单文件网页版](https://github.com/Solitude2025/Dustbyte/releases/download/v2.0/index.html)，用 Edge 或 Chrome 打开。两个版本分别存档，可通过「存档管理」导出、导入 JSON。新版能读取旧存档，回退前请保留旧版进度备份。

## V2.0 更新

引入了光影效果，增强了动效，优化了动作和手感，优化了场景，增强了游戏沉浸感。

## 从源码构建

使用 Node.js 22 和 npm，在项目根目录运行 `npm ci`。

- Windows 版运行 `npm run build:windows`，生成 `Dustbyte.exe`。需要 Visual Studio 2022 的桌面 C++ 工具、Windows SDK、Python 3 及 Pillow。首次构建会下载并核验 WebView2 SDK。
- 网页版运行 `npm run build`，生成 `index.html`。

Three.js 和字体许可内嵌于游戏。WebView2 的[许可](WebView2-LICENSE.txt)与[第三方声明](WebView2-NOTICE.txt)随源码提供。雷雨声来自 Caesar 的公有领域录音 [Rain and thunder](https://commons.wikimedia.org/wiki/File:Rain_and_thunder.ogg)。
