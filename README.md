# 字里山河

一张可以漫游的中国古典诗词地图。拉远看诗人和篇目的分布，点开一句诗，全文在原处展开。这个选本收录 181 家、1,189 篇作品，共 11,042 个诗句片段。

![诗词地图](docs/map.jpg)

## 打开

[下载单文件版](https://github.com/qinggudao-yang/shanshui-poetry/releases/latest/download/shanshui-poetry.html)　·　[版本记录](https://github.com/qinggudao-yang/shanshui-poetry/releases)

下载后用浏览器打开 `shanshui-poetry.html`。

从源码构建可在项目根目录运行 `python build.py`，再打开 `dist/index.html`。构建只依赖 Python 3 标准库，生成的 HTML 可离线单独使用。已提供布局和字形缓存，无须安装前端框架。默认优先使用 WebGL 2，正文依赖设备上的中文字体。

## 从一句诗走到另一句诗

按 `/` 找到《静夜思》，再打开《江雪》。按 `Y` 展开回游小卷，选择《静夜思》，点「与当前并读」。两首诗会一起展开。用 `J` 回到之前的位置，`K` 向前重访。

![回游](docs/trail.jpg)

| 操作 | 用途 |
| --- | --- |
| 滚轮、双指 | 地图上自由缩放，最高 12 倍。进入诗页后继续放大可静读 |
| 单击、轻触 | 打开指向的诗集、篇名或诗句 |
| Shift + 向前滚 | 直接打开指针对准的文字 |
| 拖动、鼠标贴边 | 漫游，`T` 切换贴边移动 |
| 空格、`G` | 暂时扫视、切换远景 |
| `Y` | 回游，左右选择，回车抵达，`C` 与当前并读 |
| `J`、`K` | 上一处、下一处 |
| `←`、`→` | 换篇 |
| `[`、`]` | 长诗翻叠 |
| 回车、`C`、`X` | 静读、并读、背诵 |
| `I`、`H` | 切换纸色、隐藏界面 |
| `A`、`B` | 收藏当前作品、查看收藏 |
| `Esc`、`?` | 逐层返回、完整帮助 |

游踪最多保留 40 处，存放在页面内存中。刷新会清空游踪。收藏、画笔、连线、阅读位置和设置由浏览器本地保存，文件位置、选本或浏览器变化会影响这些记录的读取。

![诗页](docs/poem.jpg)

## 工程

- `src/index.html` 定义页面和工具栏。构建脚本按顺序合入各个源文件。
- `catalog.js`、`glyphs.js`、`engravings.js` 处理语料、字形和地图小景。
- `water.js`、`currents.js`、`landscape.js` 绘制水纹、流线和诗页山水。
- `world.js`、`navigation.js`、`folio.js` 负责相机、视口裁剪、分叠和竖排。
- `controls.js`、`trail.js`、`ridge.js`、`main.js` 处理输入、回游、山脊和主循环。
- [选本、排版和字形](docs/data.md) 说明如何替换数据、重排和更新缓存。

在仓库根目录运行 `python -m unittest discover -s tests -v` 验证来源清单、排版数据和独立构建。安装 Python Playwright 和 Chrome 后，可以再运行 `python tests/reader.py` 检查桌面和窄屏回游、并读与悬停恢复。

## 来源与许可

应用代码采用 [MIT](LICENSE)。古典诗词选本的字句核对来源为 [yht050511/gushiwen](https://github.com/yht050511/gushiwen)，附[逐篇记录](data/sources.tsv)及[上游许可](licenses/gushiwen.txt)。地图预制字形使用 [Noto Serif SC](https://github.com/notofonts/noto-cjk/tree/main/Serif)，附 [SIL OFL 1.1](licenses/OFL.txt)。不同作品可能存在异文，欢迎附篇名、具体字句和版本出处提出校订。
