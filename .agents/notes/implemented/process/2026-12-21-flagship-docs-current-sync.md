# Agent Note: 旗舰系统公开叙事与架构图同步到 batch decode 当前态

Status: implemented

## Problem

portfolio 的 evidence-index 已陆续收录 2026-11-29/30 的 batch decode
与 permuted vec4 证据，但其他公开叙事仍停留在旧状态：审计路线把
direct/split-KV 说成默认关闭、把核心 layer forward 说成逐序列；系统
集成图和面试证明文档也把 direct 当作 opt-in。最严重的是“当前”交互
架构图仍展示逐序列 layer forward，只承认末端后处理批量化。公开入口
内部互相矛盾，会削弱所有性能证据的可信度。

## Decision

把公开叙事改成“受限批量 decode 已实现，但不是完整 ragged batch”的
当前口径，并补齐最新 attention K-row vec8 证据索引。保留原
batch-postprocess 图源作为冻结历史快照，新增一份当前 batch-decode
图源，而不是改写历史图源；Pages workflow 同步生成新 HTML。审计与面试
文档只调整 live 事实，不把单模型、单硬件、closed-loop 结果外推成生产
SLO 或通用容量。

## Verification

- `git diff --check` 无输出。
- `npm run verify-notes` 通过：22 篇笔记的树结构、格式和相对链接均有效。
- 新架构图源通过 `python3 -m json.tool` 语法校验；使用 workflow 固定的
  archify commit `c826e6c3a7abad19c0f3cd1ca57207d54b1ad8de` 本地执行
  `validate --quality showcase` 与 `deliver` 均通过，并生成约 704 KiB HTML。

## Alternatives considered

- **覆盖原 batch-postprocess 图源** — 文件更少；但该图记录的是曾经真实
  的 P2 阶段，覆盖会损失历史演进证据，违背冻结快照原则，否决。
- **只改文字不改图** — 成本最低；但交互图恰恰是面试展示入口，图文矛盾
  会比没有图更糟，否决。
- **把当前能力泛化成完整 ragged batch layer** — 叙事更完整；但 prefill、
  logprobs、非目标行数仍有逐序列 fallback，且非默认 attention 模式会退化为逐行 attention，
  源码追问下过度概括会被证伪，否决。

## Consequences

- **收益**：portfolio 首页、证据索引、审计路线、面试脚本和架构图首次
  对齐到同一当前态；历史 P2 图仍可追溯，当前图可公开 Pages 发布。
- **代价**：Pages workflow 多生成一份 artifact，JSON 图源仍需随架构
  演进维护。本次不建立自动图文一致性检查；跨仓事实仍需按证据索引复核。
