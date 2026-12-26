# 词野 · 科研阅读 0.1.3 候选包

[需求 #26](https://github.com/Cacpln3580/word-farm/pull/26) · [下载 word-farm.xpi](https://github.com/Cacpln3580/word-farm/raw/codex/zotero-lookup/zotero/word-farm.xpi) · [模拟选区截图](../docs/screens/zotero-contract.png)

1. 下载 XPI 文件并保留扩展名。在 Zotero「工具 → 插件」中点齿轮，选择「从文件安装插件」，选这个文件。候选包声明 7–10，安装及原生菜单兼容性尚未实测。建议先用测试配置。
2. 打开文字 PDF 选中 equations。彩色标注菜单内应出现 equation 和方程式。可换回原词、切换词本、直接收藏。展开「更多释义与编辑」可选义、修改中文和新建词本。点右上角的减号可收起词卡。发音仅使用本机英语语音。没有语音时查词仍可用。同本保留原义，另义请另存一本。
3. 在「工具 → 词野 · 查词与导出」切换自动查词、手输扫描页单词或导出当前本。导出写入配置目录并定位文件。换本可先查任意词，再选目标本。将 UTF-8 TXT 导入网页**新建空词书**，每次最多 5000 行，避免覆盖旧义。这里只做本机收藏，尚无账号同步。
4. 在插件管理中停用或卸载。先逐本导出，并在退出 Zotero 后备份当前配置目录的 word-farm-reader.json。卸载保留该文件。删除文件会删除全部本地词本。

安装确认框应显示「词野 · 科研阅读」0.1.3。插件 ID 为 reader@word-farm.local。无需安装或启用 CLI Bridge for Zotero，它的版本报错与本插件无关。下载后请核对文件版本，若已保存过旧包，留意浏览器自动添加的文件名后缀。

## 0.1.3 查词与菜单修复

用户在 Windows Zotero 10.0.11 实测旧包能取到 Sketch，但显示词典加载失败，且卡片超出菜单。此前模拟替代了资源读取，漏测了实际宿主读取 XPI 内文件的差异。具体失败的宿主调用仍未在本机复现。

- 新版把 64 个分片作为分开的字符串封装进 bootstrap.js，按查词需要解析，最多保留 3 个解析结果。去掉对 XPI 内资源 URL、网络和插件文件接口的词典读取依赖。逐条核对 86,179 个原始键和记录一致。Sketch 首选示意图、草图，保留通用义项。
- 旧版宽度 310px 超过[阅读器菜单](https://github.com/zotero/reader/blob/master/src/common/stylesheets/components/_view-popup.scss)的 198px 上限。新版使用原生 section 内的可收起卡片，宽度含内边距，长文本换行。验证 168 和 198px 模拟菜单以及 100%、150%、200% 缩放，保留高亮点击、其他菜单区和编辑入口。
- 升级时在插件管理器里直接从文件安装，保留原插件 ID 和本机词本。新版 2,293,028 字节，SHA-256 为 e3f590347782effd730169dbfd0fba2d2a127480916750e86f39b48459a07ad8。

## 0.1.2 安装修复

Windows 用户在 Zotero 10.0.11 安装旧包时出现通用兼容性错误。核对 [官方安装器构建脚本](https://github.com/zotero/zotero/blob/10.0.11/app/scripts/fetch_xulrunner#L246-L254)，针对两个 XPI 根目录的 manifest.json 运行其中的三个必填字段判断。0.1.1 报 applications.zotero.update_url not provided，0.1.2 通过。保留原插件 ID、版本范围和词本格式。该版用户实机已能打开选区卡。

更新地址指向本仓库固定提交的 [空更新清单](https://github.com/Cacpln3580/word-farm/blob/68367587134f43c07218cf2d14f12ea226cf4f36/zotero/updates.json)。Zotero 自身检查插件更新时可能访问 GitHub，候选版不提供自动升级。查词和收藏继续离线运行。下载的 0.1.2 应为 2,292,016 字节，SHA-256 为 3c50f7156dda0e58da0538342b1a9dadcccbbd7f1de9648f03904bcd9607f6a7。

构建增加字段检查，先生成临时包并验证 CRC，再整体替换。解决本地测试并行重建时读到未完成 ZIP 的问题。最终重建期间连续读取 21 次均通过。

## 模拟验收

从仓库根运行 python zotero/build.py 和 node tests/zotero.cjs。构建复用 reader/lookup.js 词形规则、ECDICT 许可与 86179 个键（含变形索引），附带词野补充义项。按需解码最多缓存三片。查词只读当前选区，不读附件，不发网络请求。资料按 Zotero 配置隔离，同配置换账号不会换本。

已对照 Zotero.Reader.registerEventListener 的 renderTextSelectionPopup 示例。Linux Chromium 中用模拟事件、模拟配置文件接口驱动包内 bootstrap.js 和真实分片，三轮每轮跨分片 20 词循环 5 次，均 100/100 有结果。双文档交替、换词、无效选区、重启重读、加载及写入失败、重复点击、跨本异义、导出与网页解析通过。

|轮|响应中位 / P95 ms|强制 GC 后 JS 堆字节（起始 / 首查 / 100 次 / 停用）|
|---|---|---|
|1|8.7 / 29.8|5769692 / 6839016 / 9963552 / 9159632|
|2|10.7 / 26.9|5769692 / 6839016 / 9973548 / 9169596|
|3|9.5 / 21.2|5769692 / 6839016 / 9963680 / 9159632|

模拟时禁用词典 URL 读取。内嵌数据增加脚本常驻成本，100 次后测试页 JS 堆约 9.5 MiB（0.1.2 约 2.8 MiB）。停用后测试页仍持有脚本，无法代表真实插件卸载或进程峰值。当前环境没有 Zotero，官方下载请求返回 403。待 Windows 10.0.11 实测新版的 Sketch、equations、断网查词、其他插件共存、缩放、Esc、语音、收藏、重启、导出和网页复习。按 #26 进行三轮同机禁用和启用对照，记录空闲 5 分钟、首查、100 次、关文档后 5 分钟的进程内存、CPU、响应及峰值。
