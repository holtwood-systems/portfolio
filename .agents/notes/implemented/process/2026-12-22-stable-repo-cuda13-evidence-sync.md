# Agent Note: stable 仓 CUDA 13 证据同步进公开索引

Status: implemented

## Problem

cuda-foundations、trifuse 与 cuflash 已在当前 RTX 5070 Ti / CUDA 13.3
环境产生新的 correctness/compatibility 证据，但 portfolio 的公开证据索引仍只
呈现旧 CUDA 12.x / RTX 4090 快照。尤其 trifuse 的 `torch.compile` strict xfail
容易被旧“pytest 133/133”表述误读为当前 compile 覆盖通过；cuflash 的 sm_120
native 验证和 cuda-foundations 的 CUDA 13 构建修复也无法从 meta 仓导航。

## Decision

只更新 `docs/evidence-index.md` 中三个 stable 仓的导航行：cuflash 增加
sm_120/CUDA 13 兼容性结果包，trifuse 增加上游 Inductor strict xfail 笔记并把
旧 pytest 133/133 明确为历史 RTX 4090 快照，cuda-foundations 增加 CUDA 13
构建/发现修复笔记。portfolio 不复制原始日志或重新汇总结论；证明力与不能证明
的内容仍由技术仓原始报告承载。

## Alternatives considered

- **只在 career-prep 私有进度记录这些 lane** — 能服务个人复盘；但公开 portfolio
  是证据导航唯一入口，不更新会让面试官看到旧口径，否决。
- **把日志或测试输出复制进 portfolio** — 点击路径更短；但违背“原始数据由
  产生证据的技术仓维护，不在 meta 仓复制第二份结果”的边界，否决。
- **等所有技术仓 push 后再改 portfolio** — 可以避免临时死链；但 portfolio 自身
  也未 push，且同批推送后链接即有效。先落地能保持事实同步，但推送顺序必须让
  技术仓不落后于 portfolio，记录为边界而非否决。

## Consequences

- **收益**：公开索引不再把 trifuse strict xfail 误读为 compile 通过，也能导航到
  cuflash native sm_120 与 cuda-foundations CUDA 13 的最新 correctness 证据。
- **代价与已知上限**：索引行进一步变长；这些链接依赖对应技术仓同批 push，
  单独 push portfolio 会短暂产生死链。portfolio 仍不验证原始证据本身，只承担
  导航与边界提示。

## Verification

`npm run verify-notes` 与 `git diff --cached --check` 通过；链接路径按本地
cuflash `d71fd90`/`bc4fc8e`、trifuse `fe27c81`、cuda-foundations `a5528a8`
中的实际文件核对。
