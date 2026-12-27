# 空间引擎与架构

## 分层与依赖方向

全仓共 **135 个源码模块、747 条依赖边、0 个循环强连通分量（纯 DAG）**，全仓启用 TypeScript 7.1.2 `strict: true` 与 `checkJs: true`（0 错误、0 类型抑制指令、0 导出 `any`）。所有架构规则均由 [architecture.test.mjs](../tests/architecture.test.mjs) 在 `npm test` 中自动强制校验。

| 层 | 目录 | 允许依赖 | 职责 |
| --- | --- | --- | --- |
| 基础 | [src/shared](../src/shared) | 无（纯模块） | 数学、几何、版本号、非空断言 |
| 空间引擎 | [src/engine](../src/engine) | `engine`, `shared` | 视口/相机（[stage.ts](../src/engine/stage.ts)）、13 区域斜周期环面索引（[space.ts](../src/engine/space.ts)）、滚轮状态机、帧调度、开卷平滑曲线 |
| 渲染内核 | [src/render](../src/render) | `render`, `engine`, `shared` | WebGL2 静态词海图集、流脉 VBO + `multi_draw` 河段剔除、周期纹理 1 层/帧烘焙、纸面/大气着色器、缩放画布池、Canvas 2D 回退 |
| 主题真源 | [src/theme](../src/theme) | `theme`, `shared`（纯模块） | 八套馆藏纸墨色板唯一真源（[registry.js](../src/theme/registry.js)） |
| 雕版绘画 | [src/art](../src/art) | `art`, `theme`, `shared` | 绘图原语、变宽刀笔、木刻建筑/十竹斋折枝与 Worker 离屏版画（[river-print.js](../src/art/river-print.js)、[plate-worker.js](../src/art/plate-worker.js)） |
| 排印引擎 | [src/press](../src/press) | 受控白名单 | 字体按需加载与闲时预热、字形布局、离线预排与工坊选字 |
| 季候特效 | [src/winter](../src/winter) | 受控白名单 | 冬景底纹、440 枚 GPU 六瓣飘雪（[snow.js](../src/winter/snow.js)）与星流漫游 |
| 诗词主题 | [src/poetry](../src/poetry) | 受控白名单 | 选本适配、章法、诗页（`folio*`）、流线（`flow*`）、缩略舆图与木刻母题映射 |
| 应用壳层 | [src/app](../src/app) | 组合根 [main.js](../src/app/main.js) 接线 | 会话状态、失效中心（[invalidation.js](../src/app/invalidation.js)）、合成入口（[compositor.js](../src/app/compositor.js)）、输入/交互/回游/本地存档 |

关键工程约束：

- **0 循环 DAG**：包含 Worker、`.d.ts` 与 JSDoc `import("...")` 边，禁止动态 `import()` 与未声明全局写入（含解构、成员链与 `delete`）。
- **单模块行数上限**：逻辑源码文件上限 **480 物理行**（仅白名单内的程序化矢量绘图 `art/architecture.js`、`art/sprig.js` 与声明式色板表 `theme/registry.js` 例外）。
- **应用叶节点收口**：`session.js`、`depth-state.js`、`trail-state.js`、`feedback.js`、`commands.js`、`records.js`、`viewState.js` 均受出边白名单保护，禁止反向拉入控制器。

## 渲染管线与无尖峰机制

- **纸墨与周期烘焙**：[periodic.js](../src/render/periodic.js) 维护 17 个 `1024×1024 RGBA8` 不可变 mipmap 纹理槽（8 套地图双层 + 1 个共享冬景阅读底纹槽，约 90.67 MiB），冷未命中时每帧最多烘焙 1 层；通过 `WeakSet<WebGLTexture>` 记录已校验纹理，仅在首次分配挂载时做 `checkFramebufferStatus`，避免重复同步 GPU IPC 刷新。
- **闲时分步预热**：[compositor.js](../src/app/compositor.js) 在首帧后错峰完成非冬景纸面/流脉着色器并行编译（`KHR_parallel_shader_compile`）与 26 MB 静态水脉 VBO 分块上传；[main.js](../src/app/main.js) 在空闲片串行预热 DirectWrite 字形（[faces.js](../src/press/faces.js)）、页缘渐变（[page-art.js](../src/poetry/page-art.js)）、双舟（[imprint.js](../src/poetry/imprint.js)）与缩略舆图（[overview.js](../src/poetry/overview.js)）。
- **低抖动与零功耗休眠**：[detail.js](../src/render/detail.js) 使用 24 画布对象池与每帧 `0.85 ms` / 最多 2 瓦片预算；[signs.js](../src/poetry/signs.js) 按主题建 4 MiB LRU 且禁止覆盖同帧画布；静读稳态后帧循环完全休眠（0 帧 / 0 ms），后台 GPU 预热与无关字体加载均不打破休眠。
- **上下文恢复与 Canvas 2D 回退**：上下文丢失时取消全部预热定时器并释放旧引用，恢复后重建管线并解冻回游背景；WebGL2 不可用或超限时自动切至纯 Canvas 2D 绘制，保留前景交互。

## 诗页与存档

- **目录与正文**：[catalogue.js](../src/poetry/catalogue.js) 按宽屏 28 篇 / 窄屏 14 篇分卷；[verse-layout.js](../src/poetry/verse-layout.js) 优先一屏排满，超出后转为单轴连续长卷；[folio-proof.js](../src/poetry/folio-proof.js) 为过渡帧复用左右页紧贴包围盒位图；[input-wheel.js](../src/app/input-wheel.js) 与 [reading.js](../src/app/reading.js) 按内容是否溢出动态分区——单屏诗页与单页目录全屏任意处均可滚轮进退/静读，仅溢出长卷（`limit > 0`）或多页诗人目录（`pages > 1`）将内区锁定给滑动/翻卷、外区留给进退与静读。
- **字体与补字**：[font.js](../src/poetry/font.js) 与 [extra-fonts/manifest.json](../src/poetry/extra-fonts/manifest.json) 统一管理 15 套内嵌 WOFF2 与系统宋体，构建时由 [audit-fonts.py](../tools/audit-fonts.py) 核验覆盖，缺失字形按链回退不丢原文。
- **本地存档**：[records.js](../src/app/records.js) 在读写边界兼容第一版键名与旧坐标，隔离坏存档与多标签覆盖；收藏与连线跨横竖排共用，笔迹与镜头按布局区分。

## 验证命令

| 命令 | 检查范围 |
| --- | --- |
| `npm run check` | 全仓 135 个 JS/TS 源码严格 `checkJs` 类型检查 |
| `npm test` | 51 项单元测试与 [architecture.test.mjs](../tests/architecture.test.mjs) 永久架构护栏 |
| `python -m unittest tests/test_build.py` | 选本计数、确定性双构建、内嵌资源与测试入口隔离 |
| `python tools/audit-fonts.py` | 15 套内嵌字库缺字与覆盖率审计 |
| `python build.py --test -o dist/diagnostic.html` | 生成带只读诊断接口的验收构建 |
| `python tests/reader.py dist/diagnostic.html` | 13 项 WebGL2 + Canvas 2D 全交互端到端回归 |
| `python tools/verify-m2.py` / `verify-m3.py` / `verify-m4.py --extended` / `verify-m5.py` | 入卷防穿层、字体与长卷排版、八境木刻与八色纸墨视觉回归 |

浏览器自动化测试统一使用 Python Playwright 自带的 `chromium-headless-shell`（`headless=True, chromium_sandbox=True`），单进程复用并按用例隔离 `BrowserContext`，不调用系统 Chrome。
