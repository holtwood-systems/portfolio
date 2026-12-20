# Agent Note: Archify 图源入库、HTML 改由 Pages 生成发布

Status: implemented

## Problem

`docs/` 中 3 个 Archify 交互式架构图 HTML 共 2.05 MiB，而对应
`.architecture.json` 源规格各只有约 5–6 KiB。HTML 全部由 `archify 2.16.0`
生成，不是手写文档；GitHub blob 页面只展示 HTML 源码，当前“打开交互式
架构图”链接并不能直接交互阅读。也就是说，仓库同时承担了生成物存放
成本，却没有得到在线发布价值。

2026-12-20 用 Archify v2.16.0 固定提交
`c826e6c3a7abad19c0f3cd1ca57207d54b1ad8de` 本地重放三份 JSON，得到的
HTML 与仓内 artifact 字节完全一致。因此冻结性来自 JSON 源规格与固定
generator 版本，不要求把生成 HTML 本身纳入 git。

## Decision

1. `.architecture.json` 是入库事实源；3 个生成 HTML 从 git 工作树移除。
2. 新增 GitHub Pages workflow：只在图源、说明页或 workflow 变化时，克隆
   Archify 固定 commit，执行 `deliver --quality showcase` 生成 3 个 HTML，
   并发布到 `https://holtwood-systems.github.io/portfolio/`。
3. `docs/serving-control-data-plane.md` 的交互图链接改为 Pages 绝对 URL；
   JSON 源规格继续用相对链接入库。
4. 不 vendored Archify，不引入 npm 依赖，也不把 generator 复制进本仓；
   CI 每次按固定 commit 获取上游工具并核验 commit。
5. 两个历史快照的“冻结”含义改为冻结对应 JSON 与 generator 版本；不再
   通过保存生成 HTML 表达冻结。

## Alternatives considered

- **继续把 HTML 作为仓内发布 artifact** — 最简单、无 CI，也保留精确
  历史字节；但 GitHub blob 并不交互渲染，2.05 MiB checkout 只换来一个
  需要下载后本地打开的文件，发布价值弱，否决。
- **上传 release artifact 后从仓库删除** — 能让 git 更轻且保留下载；
  但 release 资产仍需手工上传/维护，点击后通常也是下载而不是在线交互，
  对面试展示没有 Pages 直接，否决。
- **vendor Archify 或接入 npm/skills installer** — 构建自包含性更强；
  但 vendor 会把远大于 HTML 的工具链引入仓库，而 upstream 目前没有正式
  npm 包，skills installer 反而增加供应链层，否决。
- **改存静态 SVG/PNG 截图** — 文件更小、GitHub 可直接预览；但丢失
  Archify 的交互导览/聚焦视图，而这些图本来就是为系统讲述设计的交互
  artifact，否决。

## Consequences

- **收益**：语义源与生成物边界清楚；checkout 少 2.05 MiB 生成 HTML；
  交互图第一次有公开在线入口；重生成已被验证为字节可复现。
- **代价**：发布依赖 GitHub Pages、Actions 与上游 Archify 仓库可用性；
  CI 每次生成都要访问第三方源码。commit 固定降低了版本漂移，但不能
  消除外部可用性风险。
- **已知上限**：公开 git 历史仍含旧 HTML blob，本决定不缩小 clone pack；
  收益只在当前 checkout、生成物纪律与在线发布。Pages 若未启用或部署
  失败，GitHub 上的 JSON 仍可审计，但交互阅读暂时退化。
- **重访条件**：Archify 上游不可达/不再兼容、Pages 成为更宽文档站、或
  架构图数量增加到手工 URL 维护困难时，重访是否 vendored 工具、迁移到
  统一 docs 站或改为 release artifact。

## Verification

- 本地克隆 Archify v2.16.0 固定 commit 后，`deliver` 重放 3/3 JSON；
  生成 HTML 与仓内 artifact 字节一致：
  - `serving-control-data-plane.html` SHA-256
    `3d0f1fd03f50d4dc93ea3072a4ff017acd0b42b3da49bafae461a2615a60f37c`
  - `serving-control-data-plane-p2-greedy.html` SHA-256
    `609bc95da97aa76faf7ab11e5d0346861cc9fd000179281b4fd429383988ee15`
  - `serving-control-data-plane-p2-batch-postprocess.html` SHA-256
    `6d4525812b8759e289194829ad4edad7f587632d18ea6608c4adc10ae251a1b5`
- `npm run verify-notes` 通过。
- Pages workflow 首次运行后应验证 3 个公开 URL 均返回 200；该结果记录
  在交付报告中。
