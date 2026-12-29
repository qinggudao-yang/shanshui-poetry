# 引擎复用与新主题开发指南

诗歌版在 `poetry-v2.0-m8` 里程碑完成架构去环、全仓严格类型检查与真机零尖峰优化。本文档记录哪些模块可以直接作为新主题底座复用、当前耦合边界在哪里，以及开启下一个主题的推荐路径。

## 一、可直接复用的纯净底座（38 文件 / ~6,400 行）

以下目录在 [architecture.test.mjs](../tests/architecture.test.mjs) 中被强制限制为**零 `poetry/` 与零 `app/` 依赖**，可直接原样复用：

| 模块 / 工具 | 规模 | 提供的核心能力 | 新主题改动量 |
| --- | --- | --- | --- |
| `src/shared/` | 5 文件 / 76 行 | 数学、几何、版本号、非空断言 | 0 |
| `src/engine/` | 5 文件 / 495 行 | 相机阻尼与缩放锚点、13 区域斜周期环面空间索引、滚轮分层状态机、零功耗休眠帧循环、开卷平滑曲线 | 0 |
| `src/render/` | 16 文件 / 2,572 行 | WebGL2 万字静态词海图集、流脉 VBO + `multi_draw` 剔除、周期底纹 1 层/帧缓存烘焙、高分缩放画布池、Canvas 2D 回退 | 0 |
| `src/theme/` | 1 文件 / 711 行 | 八套馆藏纸墨色板唯一真源 | 按需替换或增减主题表 |
| `src/art/` | 7 文件 / 2,150 行 | 绘图原语、变宽刀笔、Worker 离屏版画管线 | 保留管线；仅替换 `architecture.js`、`sprig.js` 等具象插图母题 |
| `src/types/` | 4 文件 / 389 行 | 渲染、交互、主题类型定义 | 仅调整 `env.d.ts` 中的领域节点结构 |
| `tests/architecture.test.mjs` | 1 文件 | 0 环 DAG、≤480 行、严格 `checkJs`、0 抑制、0 导出 `any`、纯模块与全局写入拦截 | 仅按新主题目录名调整 `appImports` 白名单 |
| `build.py` + `tools/bundle.mjs` | 2 文件 | 单文件离线 HTML 打包、esbuild 打包压缩、WOFF2 内嵌、Worker 源码内联、确定性构建 | 按新主题调整数据注入入口 |

## 二、当前耦合边界（开启第二个共享底座主题时的抽取清单）

目前 `press/`、`winter/`、`app/` 中约 70% 的交互与排版逻辑具有通用价值（漫游、搜索、回游、并读、收藏、批画、缩放尺、本地存档、字体加载），它们通过以下 **5 组接口** 依赖 `src/poetry/`：

1. **世界节点与索引**（`poetry/library.js`、`poetry/cadence.js`、`poetry/currents.js`、`poetry/rivers.js`）
   - 被 `app/` 16 个文件与 `press/` 2 个文件引用。新主题只需提供等价的三级/多级节点树（例如「作家 / 作品 / 片段」或「流派 / 人物 / 词条」）、空间布局与背景流线几何。
2. **字库与角色定义**（`poetry/font.js`、`poetry/typography.js`）
   - 被 `press/` 9 个文件与 `app/` 6 个文件引用。只需提供 `fontLibrary`、`pressRoles`、`pairings` 与默认字体表。
3. **正文排印与目录分卷**（`poetry/verse-layout.js`、`poetry/catalogue.js`、`poetry/legacy-position.js`）
   - 若新主题为短句/词条/诗词，可直接沿用现有排印；若为长文章节（如文学史/哲学导读），可替换为段落/注释排版模块。
4. **阅读页绘制与配图**（`poetry/folio.js`、`poetry/scenery.js`、`poetry/page-art.js`、`poetry/imprint.js`、`poetry/overview.js`、`poetry/signs.js`）
   - 负责展卷界面、插图母题分发、缩略舆图与地标印记。
5. **纸墨钩子与特效联动**（`poetry/palettes.js`、`poetry/specimens.js`、`poetry/flow.js`、`poetry/gloss.js`、`poetry/strokes.js`、`poetry/washes.js`）
   - 将 `src/theme/registry.js` 接入界面控件、流脉与季候特效。

## 三、新主题开坑操作路径

### 路径 A：立即开新主题（推荐，先跑通第二个真实主题）

1. **从封版里程碑切分支或独立仓库**：以 `poetry-v2.0-m8` 为起点（避免从过旧提交分叉而丢失 M6–M8 的 GPU 管线、0 环 DAG 与严格类型护栏）。
2. **保留底座不动**：原样保留 `src/shared/`、`src/engine/`、`src/render/`、`src/theme/`、`tools/bundle.mjs` 与 `tests/architecture.test.mjs`。
3. **替换领域层**：
   - 替换 `data/` 语料与 `build.py` 的数据打包段；
   - 将 `src/poetry/` 替换为新主题目录（如 `src/literature/` 或 `src/topic/`），保持相同的入口签名；
   - 按新主题视觉语言替换 `src/art/architecture.js`、`src/art/sprig.js` 与 `src/theme/registry.js` 配色；
   - 替换 `records.js` 的本地存储键前缀，避免与诗歌版浏览器存档互相覆盖。
4. **保持全量门禁常绿**：每次迭代都要求 `npm run check`（0 错）、`npm test`（含 0 环与 ≤480 行检查）、`test_build.py` 与浏览器端到端回归全部通过。

### 路径 B：选本接缝与第二套内容

`src/app/`、`src/press/`、`src/winter/` 只通过 `src/edition/` 读取选本。默认 `src/edition/copy.js` 是诗词文案与存档前缀；`python build.py --edition keywords` 改用 `src/edition/keywords.js` 和 `editions/keywords/books.json`，八套纸墨与漫游、查找、回游、并读、收藏保持不变。

关键词选本仍走「主题 / 词条 / 短句」三级短句模型。`python build.py --edition wenlun` 读取 `editions/wenlun/handout.md`：地图只放条目和短线索，点开后按段落排出讲义正文。长文和任意关系网还要改排印与节点类型。共享内核包可以等这套接缝在更多选本上稳定后再拆。
