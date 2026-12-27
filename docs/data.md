# 选本与版面

## 字句出处

这个选本从 [gushiwen.json.gz](https://github.com/yht050511/gushiwen/blob/main/gushiwen.json.gz) 对齐诗文。核对用的压缩文件 SHA-256 为 `46f917ca6c99d767d2df0c44b034879aa2a3aaf5be5572cf8735fc19bdae4c74`。

筛选时去掉 HTML 标签、括号中的异文说明和标点，比较作者名与连续汉字。保留匹配记录中的诗句，标题和分行沿用选本。上游每条记录的 ID 及原文路径保存在 [sources.tsv](../data/sources.tsv)。不包含网页、译注、赏析或音频。匹配只作为追溯线索，不能证明作者归属和版本无误。

## 调整选本

所有文件使用 UTF-8。诗人及作品数组顺序决定索引，改动篇目时需一起更新下面四个文件。

| 文件 | 内容 |
| --- | --- |
| `books.json` | 分组内每家为 `[姓名, 作品数组, 朝代]`，每篇为 `[篇名, 诗句数组, 重点句下标数组, 下阕起点]`，后两项可省 |
| `breaks.json` | 按篇目顺序保存 `[每句末的标点数组, 各组末句下标数组]`。一组在背诵时同时揭晓 |
| `origin.json` | 横竖两套初始锚点。每套每家一项，格式为 `[[横坐标, 纵坐标, 字号, 角度, 小景横坐标, 小景宽度]]` |
| `sources.tsv` | 每首作品一条来源记录，次序与选本一致 |

下标从 0 开始。下阕起点为 0 或缺省表示不分阕。每篇最后一个分组必须包含末句。横屏以 2640 × 1360、竖屏以 1380 × 2640 为一个基本单元，13 个单元按周期拼接。句长以短分句为宜。

常规构建直接使用仓库中的布局。只有主动更新排版时才需要运行 node tools/pack.cjs，该命令会重新生成横竖两套坐标。排版工具与运行时共用 [rivers.js](../src/poetry/rivers.js) 的曲线，改动河道会同时影响留白与水纹。

## 字形缓存

`data/atlas.gz` 只保存地图字形的灰度覆盖值。图集的字体版本和校验信息见 [atlas.json](../data/atlas.json)。分层字形序列改变、排字规则版本改变或缺失缓存时，页面会用设备字体现场排字。诗页始终通过浏览器绘制。

可选的重制命令为 `python tools/prepress.py /path/to/NotoSerifSC-VF.ttf`，需要可变字体 Noto Serif SC、Python 的 fonttools 与 playwright、Chrome 和支持 8192 像素纹理的 WebGL 2。检查字体版本与 [OFL](../licenses/OFL.txt) 对应后，再运行 `python build.py`。
