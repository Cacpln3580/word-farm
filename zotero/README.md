# 词野 · 科研阅读 0.1.2 候选包

[需求 #26](https://github.com/Cacpln3580/word-farm/pull/26) · [下载 word-farm.xpi](https://github.com/Cacpln3580/word-farm/raw/codex/zotero-lookup/zotero/word-farm.xpi) · [模拟选区截图](../docs/screens/zotero-contract.png)

1. 下载 XPI 文件并保留扩展名。在 Zotero「工具 → 插件」中点齿轮，选择「从文件安装插件」，选这个文件。候选包声明 7–10，安装及原生菜单兼容性尚未实测。建议先用测试配置。
2. 打开文字 PDF 选中 equations。彩色标注菜单内应出现 equation 和方程式。可换回原词、选义或修改释义，切换或新建词本，再点收藏。发音仅使用本机英语语音。没有语音时查词仍可用。同本保留原义，另义请另存一本。
3. 在「工具 → 词野 · 查词与导出」切换自动查词、手输扫描页单词或导出当前本。导出写入配置目录并定位文件。换本可先查任意词，再选目标本。将 UTF-8 TXT 导入网页**新建空词书**，每次最多 5000 行，避免覆盖旧义。这里只做本机收藏，尚无账号同步。
4. 在插件管理中停用或卸载。先逐本导出，并在退出 Zotero 后备份当前配置目录的 word-farm-reader.json。卸载保留该文件。删除文件会删除全部本地词本。

安装确认框应显示「词野 · 科研阅读」0.1.2。插件 ID 为 reader@word-farm.local。无需安装或启用 CLI Bridge for Zotero，它的版本报错与本插件无关。下载后请核对文件版本，若已保存过旧包，留意浏览器自动添加的文件名后缀。

## 0.1.2 安装修复

Windows 用户在 Zotero 10.0.11 安装旧包时出现通用兼容性错误。核对 [官方安装器构建脚本](https://github.com/zotero/zotero/blob/10.0.11/app/scripts/fetch_xulrunner#L246-L254)，针对两个 XPI 根目录的 manifest.json 运行其中的三个必填字段判断。0.1.1 报 applications.zotero.update_url not provided，0.1.2 通过。保留原插件 ID、版本范围和词本格式。仅验证安装前置条件，尚未在 Windows 完成安装。

更新地址指向本仓库固定提交的 [空更新清单](https://github.com/Cacpln3580/word-farm/blob/68367587134f43c07218cf2d14f12ea226cf4f36/zotero/updates.json)。Zotero 自身检查插件更新时可能访问 GitHub，候选版不提供自动升级。查词和收藏继续离线运行。下载的 0.1.2 应为 2,292,016 字节，SHA-256 为 3c50f7156dda0e58da0538342b1a9dadcccbbd7f1de9648f03904bcd9607f6a7。

构建增加字段检查，先生成临时包并验证 CRC，再整体替换。解决本地测试并行重建时读到未完成 ZIP 的问题。最终重建期间连续读取 21 次均通过。

## 模拟验收

从仓库根运行 python zotero/build.py 和 node tests/zotero.cjs。构建复用 reader/lookup.js 词形规则、ECDICT 许可与 86179 个键（含变形索引），附带词野补充义项。按需解码最多缓存三片。查词只读当前选区，不读附件，不发网络请求。资料按 Zotero 配置隔离，同配置换账号不会换本。

已对照 Zotero.Reader.registerEventListener 的 renderTextSelectionPopup 示例。Linux Chromium 中用模拟事件、模拟配置文件接口驱动包内 bootstrap.js 和真实分片，三轮每轮跨分片 20 词循环 5 次，均 100/100 有结果。双文档交替、换词、无效选区、重启重读、加载及写入失败、重复点击、跨本异义、导出与网页解析通过。

|轮|响应中位 / P95 ms|强制 GC 后 JS 堆字节（起始 / 首查 / 100 次 / 停用）|
|---|---|---|
|1|22.7 / 48.2|1252789 / 2390984 / 2960992 / 2156108|
|2|25.5 / 53.3|1252789 / 2390984 / 2960992 / 2156108|
|3|33.3 / 130.3|1252789 / 2390948 / 2960992 / 2156108|

第三轮与构建校验并行。以上含测试页面与跨进程读取耗时，无法推断 Zotero 进程峰值。环境无 Zotero，官方下载请求返回 403。Windows 热键在 Zotero 取词失败的用户反馈保留。原生扩展首要验收仍待实机，用自制双栏 PDF 在 Windows 记录版本、断网取词及实际标注共存截图，复验缩放、Esc、语音、文件定位、重启和网页复习。按 #26 进行三轮同机禁用和启用对照，记录空闲 5 分钟、首查、100 次、关文档后 5 分钟的进程内存、CPU、响应及峰值。
