# 词野 · 科研阅读 0.1.1 候选包

[需求 #26](https://github.com/Cacpln3580/word-farm/pull/26) · [下载 word-farm.xpi](https://github.com/Cacpln3580/word-farm/raw/codex/zotero-lookup/zotero/word-farm.xpi) · [模拟选区截图](../docs/screens/zotero-contract.png)

1. 下载 XPI 文件并保留扩展名。在 Zotero「工具 → 插件」中点齿轮，选择「从文件安装插件」，选这个文件。候选包声明 7–10，安装及原生菜单兼容性尚未实测。建议先用测试配置。
2. 打开文字 PDF 选中 equations。彩色标注菜单内应出现 equation 和方程式。可换回原词、选义或修改释义，切换或新建词本，再点收藏。发音仅使用本机英语语音。没有语音时查词仍可用。同本保留原义，另义请另存一本。
3. 在「工具 → 词野 · 查词与导出」切换自动查词、手输扫描页单词或导出当前本。导出写入配置目录并定位文件。换本可先查任意词，再选目标本。将 UTF-8 TXT 导入网页**新建空词书**，每次最多 5000 行，避免覆盖旧义。这里只做本机收藏，尚无账号同步。
4. 在插件管理中停用或卸载。先逐本导出，并在退出 Zotero 后备份当前配置目录的 word-farm-reader.json。卸载保留该文件。删除文件会删除全部本地词本。

安装确认框应显示「词野 · 科研阅读」0.1.1。插件 ID 为 reader@word-farm.local。无需安装或启用 CLI Bridge for Zotero，它的版本报错与本插件无关。下载后请核对文件版本，若已保存过旧包，留意浏览器自动添加的文件名后缀。

## 0.1.1 复核范围

0.1.0 在安装清单中限制到 9.*。本版扩大到 10.*，保留插件 ID、词本路径和数据格式。核对 Zotero 10.0.11 的 [阅读选区事件](https://github.com/zotero/zotero/blob/10.0.11/chrome/content/zotero/xpcom/reader.js)、[插件运行环境](https://github.com/zotero/zotero/blob/10.0.11/chrome/content/zotero/xpcom/plugins.js) 和 [工具菜单](https://github.com/zotero/zotero/blob/10.0.11/chrome/content/zotero/zoteroPane.xhtml)。优先通过插件环境中的 PathUtils 与 IOUtils 读写词本，避免依赖主窗口对象。新增包内版本检查、无主窗口读取、菜单单次注册、手输查询与停用清理模拟。两次本地构建 SHA-256 相同，均为 9fad14030381e3593f01d44c8e31abbdc0662f97fd2fffafeafe587aa7e2f13e。

从仓库根运行 python zotero/build.py 和 node tests/zotero.cjs。构建复用 reader/lookup.js 词形规则、ECDICT 许可与 86179 个键（含变形索引），附带词野补充义项。按需解码最多缓存三片。只读当前选区，不读附件，不发网络请求。资料按 Zotero 配置隔离，同配置换账号不会换本。

已对照 Zotero.Reader.registerEventListener 的 renderTextSelectionPopup 示例。Linux Chromium 中用模拟事件、模拟配置文件接口驱动包内 bootstrap.js 和真实分片，三轮每轮跨分片 20 词循环 5 次，均 100/100 有结果。双文档交替、换词、无效选区、重启重读、加载及写入失败、重复点击、跨本异义、导出与网页解析通过。

|轮|响应中位 / P95 ms|强制 GC 后 JS 堆字节（起始 / 首查 / 100 次 / 停用）|
|---|---|---|
|1|24.8 / 52.3|1252789 / 2390984 / 2961056 / 2156108|
|2|26.5 / 58.5|1252789 / 2390984 / 2960992 / 2156108|
|3|26 / 49.5|1253005 / 2391200 / 2961320 / 2156324|

以上含测试页面与跨进程读取耗时，无法推断 Zotero 进程峰值。环境无 Zotero，官方下载请求返回 403。Windows 热键在 Zotero 取词失败的用户反馈保留。原生扩展首要验收仍待实机，用自制双栏 PDF 在 Windows 记录版本、断网取词及实际标注共存截图，复验缩放、Esc、语音、文件定位、重启和网页复习。按 #26 进行三轮同机禁用和启用对照，记录空闲 5 分钟、首查、100 次、关文档后 5 分钟的进程内存、CPU、响应及峰值。
