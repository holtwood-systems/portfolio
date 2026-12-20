# 2026-12-20：笔记治理瘦身、证据 schema 降级与 open-infra-ai 本地收口

- **笔记治理全面瘦身**（commit `91d5b76`）：8 个 TS 校验脚本合并替换为单个零依赖
  `scripts/verify-notes.mjs`，归档 machinery 与 manifest 封印删除，skill 减薄；
  同批推广到全部 8 个采用仓。决策与边界见
  `.agents/notes/implemented/simplification/2026-12-20-note-governance-slimming.md`。
- **语义漂移修正**：`docs/cross-repo-contracts.md` §10.1 与 `docs/evidence-index.md`
  同步 tiny-llm decode 行批量前向（默认启用、B∈{2,4,8} graph 分桶）的现行行为；
  direct/split-KV 默认状态同步为 direct+8 路。
- **证据 schema 降级**：`evidence-artifact-lifecycle.md` 与
  `evidence-manifest.schema.json` 标注为 experimental/未采用；现行证据事实源为
  evidence-index + 各结果包报告。见
  `.agents/notes/implemented/simplification/2026-12-20-evidence-schema-demotion.md`。
- **open-infra-ai 本地 clone 删除**（2026-12-20，所有者再次确认）：删除前核验
  工作区干净、`HEAD == origin/master == f799a1b440eedfc27b17232e5ce58643349a60d6`。
  该 clone 在 2026-11-29 首次删除后曾被不明方式重新克隆（疑似工作区同步机制），
  本次删除后若再次出现，应排查同步来源而非反复删除；远端 archived private
  快照保留为唯一权威历史副本。
