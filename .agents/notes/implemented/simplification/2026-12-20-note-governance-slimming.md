# Agent Note: 笔记治理工具全面瘦身——单脚本零依赖、归档去封印、skill 减薄

Status: implemented

## Problem

跨仓对抗性审查（2026-12-20）确认：笔记治理 machinery 自身已成为工作区最大的
重复面与漂移源。按仓内实例计，8 个仓复制了 62 个 TS 脚本约 7,553 行加 105 个
skill 文件约 6,158 行；`write-notes-like-deepseek` SKILL.md 与归档脚本在
kvtier/cuda-foundations 已分叉出不同版本；归档封印机制（archive CLI 209 行 +
测试 206 行 + manifest 校验 117 行/仓）在全工作区只服务过 2 篇归档笔记；
所有仓靠 `npx tsx` 临场解析运行校验，tsx 未写入任何 devDependencies、无锁，
可复现性依赖 npx 缓存与网络。

流程投入与实际使用严重错配：最重的机制（归档封印）服务最少的使用场景，
而格式校验本体（真正有日常价值的部分）被绑在一个未锁定的 TS 运行时上。

## Decision

每仓治理工具瘦身为以下形态，8 个仓（portfolio、tiny-llm、paged-serving、
kvtier、cuflash、trifuse、cuda-foundations、cpp-high-performance-guide）
同批推广同一版本：

1. **校验合并为单脚本零依赖**：`scripts/verify-notes.mjs`（Node >=18 直跑，
   无 tsx、无 npm 依赖、无 lock 需求）合并原 tree + format + 相对链接三项检查，
   检查规则逐条移植不变，全部存量笔记（8 仓 141 篇活跃笔记）原样通过。
2. **删除归档 machinery**：`archive-agent-note.ts`、`verify-archived-agent-notes.ts`、
   `test-agent-note-archive.ts`、`agent-note-archive-manifest.ts`、
   `check-note-anchors.ts` 全部删除；`archived/manifest.json` 封印删除。
   归档降级为手工操作：`git mv` 到 `archived/<class>/` 即冻结，互链写在新笔记，
   无封印无 manifest，归档内容不参与日常校验。已有的 2 篇归档笔记保留为普通
   冻结文件。源码锚点（`// Note:`）保留为纯文本惯例，不再有体检脚本。
3. **skill 减薄**：SKILL.md 从 176 行压缩到约 100 行；删除 `references/archiving.md`
   与 `references/verification.md`（随机制消亡）；`when-to-write.md`、模板与
   `simplification-checklist.md` 中的归档/锚点脚本引用改写为手工惯例。
   classification/note-format/prose/quality-gate 等写作纪律文档保留——它们是
   笔记质量的载体，按需加载，不属于 machinery。
4. **package.json** 只保留 `"verify-notes": "node scripts/verify-notes.mjs"`；
   CI workflow 改调同一命令，删除 archive base-ref 环境变量逻辑。
5. **笔记格式与目录纪律不变**：lifecycle/class 封闭集、头块、必备节、
   Alternatives 必写等核心契约全部保留——瘦身对象是 machinery，不是纪律。

本决定部分取代 [笔记工具只暴露完整交付的命令](../process/2026-10-04-delivered-note-commands.md)
中「verify-notes 串跑封印+归档 CLI 回归」的部分；该篇的核心原则
（只暴露已交付、可验证的命令）仍然成立，且正是本次瘦身的依据。

## Alternatives considered

- **最小修复（tsx 入 devDependencies + lock，对齐分叉脚本）**——能解决未锁定
  问题，但保留了 982 行/仓的脚本体量与几乎无人使用的归档封印机制；
  对齐分叉意味着把更重版本扩散到更多仓，与轻量目标背道而驰，否决。
- **集中治理（单一 canonical 仓/npm 包分发，其余仓不持副本）**——能根除
  多仓复制漂移，但引入分发机制本身的新维护面（版本同步、跨仓依赖、
  离线可用性），且各仓独立 clone 后无法自足校验；对单人工作区过度工程，否决。
- **彻底废弃笔记体系**——最轻，但笔记本身是这套工作流里被反复验证有价值的
  资产（143 篇、跨仓决策可追溯）；瘦身的依据恰恰是保留纪律、砍掉 machinery，否决。
- **保留归档封印但改为可选**——封印机制的成本（每仓 500+ 行脚本与测试）
  不随可选性下降，而其实际使用率低（2/143），可选保留等于死代码，否决。

## Consequences

- **收益**：每仓脚本从 982 行 TypeScript（8 个文件）降到约 230 行零依赖
  JavaScript（1 个文件），降幅约 77%；tsx/npx 未锁定问题整体消失——不再
  需要 devDependencies、lock 或网络；校验可离线、可复现；skill 总量同步下降。
  分叉面从 8 个文件收缩到 1 个文件，人工对齐成本大幅降低。
- **代价与已知上限**：
  - 归档失去机械封印，冻结靠纪律而非哈希校验。若未来出现归档被篡改的
    实际事故或协作者增多，应重访机械保护（届时优先用 git 历史而非重建
    manifest 机制）。
  - 脚本仍是每仓一份复制，漂移风险未根除只是缩小；若 `verify-notes.mjs`
    再次出现版本分叉，应重访集中分发方案。
  - 存量 141 篇笔记格式不变、零迁移成本；但 archved/ 的 2 篇笔记的
    manifest 删除后，其历史 sha256 封印值只存在于 git 历史中。
- **信号重访条件**：协作者加入、归档篡改事故、脚本再次分叉、或笔记规模
  翻倍导致单脚本检查明显变慢时，重访本决定。

## Verification

- `node scripts/verify-notes.mjs` 在 8 个仓全部通过：portfolio 18、tiny-llm 44、
  paged-serving 31、kvtier 9、cuflash 12、trifuse 12、cuda-foundations 8、
  cpp-high-performance-guide 7，合计 141 篇活跃笔记（archived 不参与校验）。
- 检查规则与原版逐项对齐（结构/头块/必备节/禁用标题/Alternatives/相对链接），
  未放宽任何存量约束。
- 各仓 `npm run verify-notes` 在无 node_modules、无网络的干净检出下可直接运行。
