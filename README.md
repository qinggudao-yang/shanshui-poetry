# 云深知处

一张可以漫游的中国古典诗词地图。拉远看诗人和篇目的分布，点开一句诗，全文在原处展开。选本收录 **181 家、1,189 篇作品，共 11,042 个诗句片段**。

![诗词地图](docs/map.jpg)

## 构建与运行

本地开发使用 Node.js 24、npm 与 Python 3.11 或更新版本：

```bash
npm ci
npm run check
npm test
python build.py
python build.py --edition keywords
python build.py --edition wenlun
```

用浏览器直接打开 `dist/index.html`（或同步副本 `dist/云深知处.html`），整张地图、八色纸墨、诗页排印与木刻版画工作线程全部离线运行，零外链依赖。关键词选本写到 `dist/keywords.html`，文论讲义写到 `dist/wenlun.html`，都沿用同一套纸墨和交互。

[下载最新版 v2.0.0-m8](https://github.com/qinggudao-yang/shanshui-poetry/releases/download/v2.0.0-m8/shanshui-poetry.html)

[第一版 v1.0.0](https://github.com/qinggudao-yang/shanshui-poetry/releases/tag/v1.0.0) 保留原发布文件。当前主干（里程碑 `poetry-v2.0-m8`）在完整保留原选本与空间地图的基础上，提供：

- **八套馆藏纸墨**：星汉（金银错彩）、飞雪（白茫茫真干净，含 GPU 飘雪）、云笺（雪纸松烟）、玄墨（乌金碑拓）、天青（汝窑雨过）、敦煌（藏经壁彩）、青绿（千里石青）、泥金（乌漆描金）。底色可选纯色或烟岚，减少动态时直接定位到全文。
- **五套字库搭配与六位独立选字**：内置 15 款全量内嵌 WOFF2 字库与系统宋体，默认「墨韵」搭配，按 `?` 可切换墨韵、刻本、行书、正楷、重宋五套搭配，或为诗人、篇名、诗句、题签、署名、正文分别选字与试排。
- **八境木刻版画与拨开字海**：开卷时四周诗海柔和退让，按诗境自动配绘平江月舟、临江重阁、城阙策马、江南曲桥、溪山草堂、十竹斋折枝花笺、寒林独钓与长卷低汀，底附双舟翻篇。

## 画中拾景

| 位置 | 直接点按 | 展开 |
| --- | --- | --- |
| 左上 | 点题款回全景，在诗页返回上层。点飞雁随卷 | 诗集、并读、静读、收藏 |
| 右上 | 月换纸墨，灯下查找 | 偏好、声音、全屏 |
| 左下 | 展卷回游，点笔批画 | 背诵、撤笔、收回对照、贴边移动 |
| 右下 | 点山看远景，点亭开索引 | 放大、还原、缩小 |

默认移到屏幕角尖展开工具，移开收起；触屏点角落墨点。按 `?` 可改为仅文字或常驻，调节图案大小与触发范围。地图上按住山峰，上拖放大，左拖缩小；点开山亭可在索引小卷上拖动定位。

## 从一句诗走到另一句诗

按 `/` 找到《静夜思》，再打开《江雪》。按 `Y` 展开回游小卷，选择《静夜思》，点「与当前并读」，两首诗一起展开。用 `J` 回到之前的位置，`K` 向前重访。

打开诗人，目录从右往左读，先上栏，后下栏。指向篇名可预览诗句，整列都能点。点篷舟读上一篇，点帆船读下一篇；点落款处的印章收藏。从目录进入作品后，按 `Esc` 回到刚读的篇目。

![回游](docs/trail.jpg)

| 操作 | 用途 |
| --- | --- |
| 滚轮、双指 | 地图上自由缩放，最高 12 倍 |
| 单击、轻触 | 打开指向的诗集、篇名或诗句。诗页内点一联可圈记，再点收起 |
| 地图上按住 Shift 滚动 | 指向篇名或诗句，向前开卷、向后回收，停滚即停，松键读全文 |
| 诗页上 Shift + 滚轮 | 正文字号按 5% 调整（75%–135%），长句自动适配版心 |
| 单屏诗页 / 单页目录滚轮 | 一页可完整显示时不分区，屏幕任意处（含正中）均可向上进入/静读、向下逐层退出 |
| 溢出长卷 / 多页目录滚轮 | 仅一页放不下时分区：内区专用于长卷滑动或目录前后翻卷（首尾停住），外区留白用于进退与静读 |
| 偏好中滚轮 | 指向搭配、字体或字号即时试排 |
| `V` | 横竖换排，地图和诗页分别记忆 |
| 拖动、鼠标贴边 | 漫游，`T` 切换贴边移动 |
| 空格、`G` | 暂时扫视、切换远景 |
| `Y` | 回游，左右选择，回车抵达，`C` 与当前并读 |
| `J`、`K` | 上一处、下一处 |
| `←`、`→` | 换篇 |
| `[`、`]` | 沿长卷前后移动，或翻阅诗人目录 |
| 回车、`C`、`X` | 静读、并读、背诵 |
| `I`、`H` | 切换纸墨、隐藏界面 |
| `A`、`B` | 收藏当前作品、查看收藏 |
| `Esc`、`?` | 逐层返回、完整帮助 |

游踪最多保留 40 处，存放在页面内存中。收藏、画笔、连线、阅读位置和设置由浏览器本地保存。

![诗页](docs/poem.jpg)

## 工程与复用

- [空间与镜头](src/engine/stage.ts)：视口、相机、13 区域斜周期环面空间索引、滚轮分层状态机与零功耗休眠帧循环。
- [WebGL2 渲染管线](src/render/)：静态词海字形图集、流脉 VBO 与 `multi_draw` 河段剔除、周期底纹 1 层/帧缓存烘焙、高分缩放画布池与 Canvas 2D 回退。
- [八色真源](src/theme/registry.js) 与 [木刻工作线程](src/art/plate-worker.js)：唯一纸墨定义表与主/工作线程共用的雕版绘制内核。
- [合成入口](src/app/compositor.js) 与 [诗词表现](src/poetry/)：将渲染与排印内核接入古典诗词选本。
- [架构门禁](tests/architecture.test.mjs)：永久强制 0 循环依赖 DAG、单逻辑模块 ≤ 480 行、全仓 135 文件严格 `checkJs` 零报错、0 抑制指令、0 导出 `any` 与分层纯度。
- 文档索引：[架构与验证](docs/engine.md) · [数据与排版](docs/data.md) · [引擎复用与新主题指南](docs/reuse-guide.md)。

## 来源与许可

应用代码采用 [MIT](LICENSE)。古典诗词选本的字句核对来源为 [yht050511/gushiwen](https://github.com/yht050511/gushiwen)，附[逐篇记录](data/sources.tsv)及[上游许可](licenses/gushiwen.txt)。地图预制字形与诗页内嵌字库子集均采用 SIL OFL 1.1，保留各自许可。

| 部位 | 字体来源 | 子集许可 |
| --- | --- | --- |
| 共用 | [朱雀仿宋 v0.212](https://github.com/TrionesType/zhuque/releases/tag/v0.212) | [Shanshui Fang](licenses/fang-OFL.txt) |
| 共用 | [龙藏](https://github.com/google/fonts/tree/main/ofl/longcang) | [Shanshui Hand](licenses/hand-OFL.txt) |
| 共用 | [志莽行](https://github.com/google/fonts/tree/main/ofl/zhimangxing) | [Shanshui Script](licenses/script-OFL.txt) |
| 共用 | [马善政](https://github.com/google/fonts/tree/main/ofl/mashanzheng) | [Shanshui Brush](licenses/brush-OFL.txt) |
| 共用 | [霞鹜文楷](https://github.com/lxgw/LxgwWenKai) | [Shanshui Kai](licenses/kai-OFL.txt) |
| 共用 | [站酷小薇](https://github.com/google/fonts/tree/main/ofl/zcoolxiaowei) | [Shanshui Wei](licenses/wei-OFL.txt) |
| 共用 | [Noto Serif SC Medium](https://github.com/notofonts/noto-cjk/tree/main/Serif) | [Shanshui Noto](licenses/noto-OFL.txt) |
| 共用 | [刘建毛草](https://github.com/google/fonts/tree/main/ofl/liujianmaocao) | [Shanshui Mao](licenses/mao-OFL.txt) |
| 共用 | [齐伋](https://github.com/LingDong-/qiji-font) | [Shanshui Qiji](licenses/qiji-OFL.txt) |
| 共用 | [霞鹜臻楷 Slab GB v0.828](https://github.com/lxgw/LxgwZhenKai/releases/tag/v0.828) | [Shanshui Zhen](licenses/zhen-OFL.txt) |
| 共用 | [Noto Serif SC Black 900](https://github.com/notofonts/noto-cjk/tree/main/Serif) | [Shanshui Heavy](licenses/heavy-OFL.txt) |
| 刻本/仿宋 | [活字仿宋 v0.100](https://github.com/Warren2060/ChillMovableType/releases/tag/HuoFangSongv0.100) | [JSHuo](licenses/huotype-OFL.txt) |
| 刻本/康熙 | [康熙字典体 v0.100](https://github.com/fangquinlan/kangxi-1716/releases/tag/v0.100) | [JSKe](licenses/kxi-OFL.txt) |
| 刻本/正楷 | [寒蝉正楷 v2.000](https://github.com/Warren2060/Chillkai/releases/tag/v2.000) | [JSChan](licenses/chankai-OFL.txt) |
| 补字 | [霞鹜文楷 Regular v1.530](https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530) | [Shanshui Verse](licenses/verse-OFL.txt) |
