# zsxq-desktop

知识星球桌面客户端。基于 PyWebView 嵌入真实 wx.zsxq.com，注入 JS 实现单篇 MD/PDF 导出和批量导出，PyInstaller 打包为单文件 exe。

## 目录结构

```
zsxq-desktop/
├── main.py                  # 入口：PyWebView 窗口，loaded 事件注入 JS/CSS
├── bridge.py                # JS↔Python Bridge（导出逻辑）
├── src/
│   ├── injected/
│   │   ├── inject.js        # 注入脚本：导航条、导出按钮、批量导出面板、API 缓存
│   │   └── inject.css       # 注入样式
│   └── exporter/
│       ├── api.py           # 知识星球 API 调用（分页拉取话题）
│       └── markdown.py      # HTML → Markdown（markdownify）
├── assets/
│   └── icon.ico
├── build.spec               # PyInstaller 单文件配置
└── requirements.txt
```

## 技术栈

- `pywebview>=5.0` — 嵌入 WebView2（Edge Chromium 内核）
- `markdownify` — HTML 转 Markdown
- `requests` — 批量导出分页拉取
- `pyinstaller` — 打包 exe
- Python 3.11+

## 核心设计

### 注入时机

`main.py` 监听 `window.events.loaded`，每次触发重新注入 inject.js（重置 `window.__zsxqInjected = false`）。SPA 路由切换不触发 loaded，MutationObserver 负责修复链接（`fixBlankLinks`）。

### JS Bridge 约定

`Bridge` 类的 public 方法自动暴露给 JS，JS 调用方式：

```js
window.pywebview.api.export_markdown(html, filename)   // 单篇导出 MD
window.pywebview.api.export_pdf('')                    // 触发打印对话框
window.pywebview.api.batch_export(group_id, group_name, mode, start_date, end_date, menu, split_by_date)
```

批量导出进度回调：Python 调 `window.updateBatchProgress(current, total, msg)`。

### API 缓存机制

inject.js 拦截页面自身的 XHR 和 fetch 请求，缓存到 `window.__zsxqCache`：

- `/v2/groups` 响应 → `__zsxqCache.groups`
- `/v2/groups/{id}/menus` 响应 → `__zsxqCache.menus[id]`

批量导出面板打开时直接读缓存，**不发额外请求**，避免触发知识星球反爬检测（"不支持非官方工具访问"）。缓存未命中时 fallback 到 fetch。

### 批量导出流程

1. JS 端从 `__zsxqCache` 加载星球列表和菜单
2. 用户选择星球、菜单、时间范围、导出方式（单文件 / 按日期分文件）
3. JS 调 `bridge.batch_export()`，在 daemon 线程执行
4. Python 用 `_get_full_cookie()` 取完整 Cookie，调 `api.iter_topics` 或 `api.iter_hashtag_topics` 分页拉取
5. 按时间倒序排列，弹出保存对话框，写 MD 文件

### PDF 导出

调用 `window.print()`，用系统打印对话框，用户选"Microsoft Print to PDF"。

### fetch 拦截注意事项

inject.js 顶部有 `'use strict'`，替换 `window.fetch` 时必须 `bind(window)`，否则严格模式下 `this` 为 `undefined`，原生 fetch 报 `Illegal invocation`：

```js
const _fetch = window.fetch.bind(window);
window.fetch = function(input, init) { return _fetch(input, init); };
```

### bridge 方法不可嵌套 evaluate_js

从 JS 触发的 bridge 方法在 PyWebView bridge 线程执行，若内部再调 `evaluate_js` 会竞争 WebView2 UI 线程，导致偶发失败。需要从浏览器发请求时，在 inject.js 侧直接用 fetch，不走 bridge。

## 命名规范

- Python 文件：snake_case
- JS/CSS 文件：kebab-case
- 导出文件名：`{星球名}-{菜单名}-{时间范围}.md`，非法字符替换为 `_`

## 打包规则

```bash
pyinstaller build.spec --clean
# 产物：dist/知识星球.exe（约 36 MB，单文件）
```

打包前运行 `python main.py` 手动验证功能。

## 红线

- Cookie/Token 只存内存，不写磁盘
- 不绕过知识星球的付费墙
