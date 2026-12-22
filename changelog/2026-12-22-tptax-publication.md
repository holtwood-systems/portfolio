# 2026-12-22：tptax 毕业件入册与公开

- **`tptax` 转公开并入册（active）**：昇腾 HCCL 通信税成本模型 + serving 副本/TP
  决策框架，私有实验档案的第二个毕业件（继 kvtier 模式）。决策笔记：
  `.agents/notes/implemented/process/2026-12-22-tptax-publication.md`。
- **五处文档同步**：README 项目表与「先看什么」、evidence-index（证据精度分级：
  微基准数字可复核、副本扩展数字按方向性上下文口径）、repository-boundaries
  表与公开面段落、LEARNING_PATH 选修段、integration-map 排除条款。
- **v1 范围**：跨厂商 corroboration 不进 v1（所有者裁决），作为 v2 或独立深度稿
  另立轨道。
- **待办**：`portfolio-graduation-and-interview-proof.md` 的 tptax 面试答辩节
  未写——属面试准备期工作，届时按 4.6 kvtier 同款结构补；副本扩展原始 JSON
  的策展（含端点信息审计）列入 v2 候选。

## 同日晚：serving 数据策展升级

- tptax 仓策展补入 `replica-scaling-3x910b2.json` 与 `injection-tool-artifact-4x910b2.json`
  （逐字段转录、端点剥离、与私有档案逐行核对），副本扩展与注入端数字**从「方向性上下文」
  升级为可复核证据**；evidence-index 与 boundaries 同步升级。
- 策展过程发现并修正注入端叙事失真：2060/2193 是 vllm bench serve 工具天花板而非集群饱和，
  正确的最终数据为 bench_openai 单客户端 3630(c128)/5004(c256)、加客户端在 c256 反而变慢——
  此前引用的「4 客户端 +82%/+122%」框架混合了工具伪影与客户端扩展两个变量，已按源实验
  最终修正版重写。`bench_openai.py` 本身一并策展入仓。
