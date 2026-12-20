# Agent Note: 证据 manifest 全量 schema 降级为 experimental，停止正式契约宣传

Status: implemented

## Problem

`docs/evidence-artifact-lifecycle.md`（305 行）与 `docs/evidence-manifest.schema.json`
（509 行）定义了完整的证据状态机、晋级门禁与机器可读 manifest。但 2026-12-20
对抗性审查确认：技术仓活跃证据目录中 `manifest.json` 数量为 0，没有任何校验
脚本引用该 schema；真实证据包继续使用各自 ad-hoc 的报告/JSON/日志结构。
与此同时 git 中跟踪了 1,040 个 `.log/.jsonl/.out/.err` 共约 70 MiB 无统一
元数据的原始证据。文档以正式契约口径宣传一个零采用的规范，属于典型的
投机性通用性：为尚未到来的使用场景预先设计了完整状态机。

## Decision

`evidence-artifact-lifecycle.md` 与 `evidence-manifest.schema.json` 降级为
**experimental / 未采用的设计参考**：文首与 schema `$comment` 明确标注当前
不作为正式契约、不应被整体实施。现行证据实践的唯一事实源是
`docs/evidence-index.md` 加各结果包自带的 README/报告——这一实践维持不变。

若未来确需机器可读 manifest，从最小字段起步
（`id / commit / hardware / status / artifact_path / claim_boundary`），
只对新增证据强制执行，选择性回填高价值结果包；禁止直接实施 509 行全量 schema。

## Alternatives considered

- **物理删除两份文件**——最轻量，但状态机与失效触发条件的分析本身有设计
  参考价值（哪些情况应判 stale、失败样本不得删除等纪律已被实际证据包沿用）；
  删除会把这些思考一并丢弃，而降级标注的成本只是文首一段警告，否决。
- **补齐实施全量 schema**——按现状需要先给 70 MiB 存量证据回填 manifest 并
  编写校验脚本，是把更多投入堆在已被证明无人使用的方向上，否决。
- **立即实施最小 manifest**——在没有任何新证据待产出的时点设计最小字段集，
  仍是同一种投机；把启动条件挂到未来的真实证据产出上，否决。

## Consequences

- **收益**：文档口径与现实一致——读者不会再把 509 行 schema 当作必须遵守的
  正式契约；证据工作的实际入口（evidence-index + 结果包报告）被明确为唯一
  事实源；未来若启用 manifest 有明确的最小化启动路径，防止全量实施回潮。
- **代价与已知上限**：证据元数据继续以 ad-hoc 形式存在，机器可检索性不改善；
  若结果包数量继续增长导致人工审计困难，应重访最小 manifest 而非全量 schema。
  schema 文件保留在仓库中，仍占用文档面，但其危害在于被误读为现行契约，
  降级标注后该风险封闭。

## Verification

`evidence-artifact-lifecycle.md` 文首、`evidence-manifest.schema.json` 的
`$comment` 与 README/evidence-index 的引用口径一致声明 experimental 状态；
`rg` 检查全仓无「正式契约」口径的残留宣传。
