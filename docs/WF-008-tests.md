# WF-008 · v0.11.4 阅读验收报告

2026-12-19，候选版，待审核。以 main 48cfc11 和策划 #18 的 011eec5 为基线。Linux，Playwright，Chromium 156.0.8078.79。使用隔离的本机数据、合成论文及模拟云端。未接触生产账号。

[手机读论文](screens/paper-390.png) · [桌面读论文](screens/paper-1366.png) · [窄屏词卡](screens/reader-320.png) · [手机词卡](screens/reader-390.png) · [桌面词卡](screens/reader-1366.png)

## 复现

在仓库根目录运行。需完整 Git 历史、Node、Playwright、Chromium、Python、ReportLab 和 Pillow。CHROMIUM 可指定浏览器路径，SHOTS 可指定截图目录。

```sh
python3 tests/paper-fixtures.py ../work/papers
node tests/reader.cjs
node tests/paper.cjs
node tests/sync.cjs
WF_BASE=48cfc11 node tests/pwa.cjs
for n in migration protect-save quiz-layout frontier-ui production-ui receipt adventure production pond energy steward
do
  node tests/$n.cjs || exit 1
done
```

本地 PWA 基线用同版 314cdc1。打开「学习 → 阅读」，可先试读，无须自带词书。若隐藏学习入口，先在设置开启背词。查词失败时可填中文后收词。切换页面可恢复当前文档，刷新后重新选择文件。

## 词典与命中

[精简脚本](../tools/build-dict.py) 校验 [ECDICT](https://github.com/skywind3000/ECDICT/tree/39cfb9672c0906b63569e0453c2e6abfb9ab182a) 的 ecdict.csv Git blob，保留常用、分级和考试词条的音标、最多四组中文及词形关系。[MIT 声明](../reader/ECDICT-LICENSE.txt)。54,243 条，加变形共 86,179 键，12 个 gzip 分片共 1,791,134 字节。按首字母取模请求同源分片，最多保留三个解压索引。页面离开清空。需要支持 DecompressionStream 的浏览器。离线未缓存时仍能用本机词书或手填。

以空个人词源调用 lookup.js 的 dictionary.find，按 tokens 逐词计有中文候选的次数。试读中的 scale 可选水垢、规模，evaporator 为蒸发器，measured 可选 measure。下列小样本只表示候选命中，不代表义项准确率。

- [验收段落](WF-008-reader.md#a4交给-codex-的验收清单) 23/23，未命中 0。postponed → postpone、was → be、studies → study、suggested → suggest、increasing → increase、costs → cost。could 同时给出 can。
- 独立短文 27/27，未命中 0。moved → move、mornings → morning、children 可选 child、carried → carry、baskets → basket、bought → buy、vegetables → vegetable。
  > A family moved into a quiet neighborhood near the railway station. On Saturday mornings the children carried baskets to the market and bought fresh vegetables for dinner.
- 追加科研词 6/10。命中 anisotropic、adsorption、thermodynamics、nanoparticles、mitochondria、microfluidics。缺 nanofluid、superhydrophobic、graphene、biocompatibility。建议后续按需增加学科分片。went → go，running → run，found 可保留或选 find。复合词和多义词仍需核对。

## 实测结果

- reader 通过。320×568、390×850 触控模拟与 1366×850 鼠标。连续点词十次，同词跨本异义、重复防写、收三词、保存失败恢复、容量、目标删除、词典不可达、TXT、整理撤销、纯文本安全、键盘查询与 Esc。未学、熟词和已答对一次的生词点击发音及收藏前后学习记录、能量及奖励相同。两词书四选项续组、保留默认偏好、退出返回，一词本看答案后进入生词，连对两次移出且保留收藏。
- sync 通过。两类同步四种组合均模拟断网收词、刷新、重连及切账号，检查词书数量、进度与文章标题未入云数据。原套件通过弱网、并发客户端、冲突、失败重试、5000 词、冒险结算、两类邀请及智能回退。未单独复现两端同时改同一阅读义项。
- migration、protect-save 通过。17 个旧版本样例加载到存档结构 17，多标签页保护新版存档。无需迁移数据库，新增本机偏好仅记录按账号隔离的目标本 ID。
- quiz-layout、receipt、frontier-ui、production-ui、adventure、production、pond、energy、steward 通过。含 105 词结算、经营挂机、管家与冒险回归。未改经营和冒险数值。
- PWA 通过。答题中由 v0.11.3 更新至 v0.11.4，当前词保留，断网重开及速刷正常。新壳 v0114-1 仅预缓存八项，未预取词典或 PDF。按白名单缓存公共模块及实际访问的分片，不缓存用户文档。未测试首次离线打开未缓存过的 PDF 模块成功，首次请联网。

## PDF 与内存

[PDF.js](https://www.npmjs.com/package/pdfjs-dist/v/5.6.205) 固定 5.6.205，主模块、worker、WASM 同源，附 [Apache-2.0](../reader/pdf/LICENSE) 与各编解码器许可。仅选择文件后加载。单文件上限 40 MiB，单主画布最多 400 万像素，单幅解码图片限制 2400 万像素。超限图像可能缺失。限制复制时不构建文字层。无 OCR，不解密受密码保护的文件。

paper 通过。自制 research.pdf 共 32 页、34,964 字节，含双栏、公式、图表与纯图第二页。点击同高左右栏 Temperature 和 Pressure，放大后再点右栏。翻至第 31 页，跳到第 9 页，复习返回页码和滚动位置通过。另测纯扫描页手动输入、禁止复制、密码提示。浏览器只允许本机静态服务请求。

数值单位 MiB，每格为页面主线程 JS 堆 / 浏览器进程 RSS 总和。检查点等待 220 ms 并通过 CDP 请求垃圾回收。峰值取翻页后逐页采样最大值，未覆盖短暂分配。RSS 可能重复计算共享内存，包含浏览器开销，无法等同设备真实独占内存。

| 阶段 | 1366×850 | 390×850 模拟 |
| --- | ---: | ---: |
| 首页 | 1.2 / 495 | 1.2 / 478 |
| 阅读入口 | 2.5 / 505 | 2.5 / 486 |
| 首次打开 | 3.4 / 550 | 3.4 / 519 |
| 查词后放大至 125% | 7.1 / 575 | 7.1 / 543 |
| 连翻 30 页采样峰值 | 9.1 / 588 | 9.2 / 562 |
| 第 31 页 | 7.4 / 580 | 7.4 / 552 |
| 首次关闭 | 7.4 / 560 | 7.4 / 536 |
| 再开关五次后 | 7.5 / 556 | 7.5 / 530 |

正文页 14 个文字 span、1 个 worker、1 张画布。桌面适宽 858×1144，放大 1072×1430。手机模拟适宽 348×463，放大 435×580。关闭后这三类资源每次均为 0。五次复开后的关闭 RSS 依次为桌面 561、561、560、558、556，手机模拟 535、533、533、531、530。未见持续增长，关闭后仍保留模块与词典等内存，未回到首页基线。样本较小，无法据此排除其他文档或长时间使用的泄漏。

## 仍待验证

真实低配手机、Safari、真实双端云同步、系统语音听感、长文复制与滚动、超大或损坏文件、真实期刊的嵌入字体与旋转页面、首次加载后完全离线的 PDF。文字层错位、缺字、连字或跨文本块断词可手动查询。高亮依赖 CSS Highlights，最多标记两万处。系统或联网发音受设备和网络影响。无整篇翻译、OCR、DOCX、浏览器扩展或 AI 分析。
