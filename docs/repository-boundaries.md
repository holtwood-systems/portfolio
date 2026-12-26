# 仓库职责与内容边界

本文定义 `holtwood-systems` 组织、个人求职仓与上游社区之间的内容归属。目标是让面试官
打开任意仓库时都能快速判断：它解决什么问题、证据在哪里、哪些内容不属于这里。

## 1. 组织 meta 仓：`holtwood-systems/portfolio`

保留以下公开、稳定、跨项目内容：

- 组织 landing 页、技术仓导航与状态注册表；
- `LEARNING_PATH.md` 组织级学习顺序；
- `docs/cross-repo-contracts.md` 跨仓语义契约；
- 可复现证据索引与仓库治理记录；
- 明确标注只读的历史计划、历史面试材料与组织审计快照。

不再新增活跃简历、投递状态、公司清单、每日打卡或上游评论草稿。历史档案不因边界调整
而改写；它们记录的是当时事实。

## 2. 技术仓：只承载可运行的技术作品或可审计研究

| 仓库 | 唯一主责 | 不承载 |
|------|----------|--------|
| `cuda-foundations` | CUDA 基础、SGEMM 阶梯、通用推理组件教学 | 完整推理引擎、求职计划 |
| `cpp-high-performance-guide` | C++20 高性能工程教学：内存、SIMD、并发、NUMA、GEMM 案例 | GPU/CUDA 内容、求职计划 |
| `parakit` | C++20 并行脚手架：有界队列、背压、保序提交、parallel_reduce | 通用 DAG 调度器、GPU/分布式运行时、lock-free MPMC |
| `trifuse` | Triton 算子与 `torch.library` 集成对照 | CUDA 专项实现的重复副本 |
| `cuflash` | FlashAttention/FlashDecoding CUDA 专项深挖 | `tiny-llm` 的 generate 路径 |
| `tiny-llm` | 真实权重加载、量化、decode、KV 与端到端推理加速 | HTTP 调度控制面 |
| `paged-serving` | Paged KV、continuous batching、调度、HTTP/SSE 与 serving 评测 | 重复实现模型算子与权重加载 |
| `kvtier` | SGLang HiCache/KV tiering 上游研究和可审计复现实验 | 自研生产 tiering engine 的虚假声明 |
| `tptax` | 昇腾 HCCL 通信成本模型与 serving 副本/TP 并行决策框架（可重跑微基准） | 引擎定制 allreduce 实测结论、跨节点 RoCE 系统测量 |

`tiny-llm` 与 `paged-serving` 只通过受测试的 C ABI 集成；`cuflash` 不接入
`tiny-llm` generate 路径。技术仓名称已经被简历和证据引用，保持冻结，不做大规模重命名。

## 3. 个人执行仓（个人私有仓，名称不公开列举）

集中维护所有仍会快速变化的个人执行材料（2026-10-25 由旧面试材料仓迁入并转为私有，
现为本组织下的 private 仓）：

- 准备计划与周复盘、能力判断记录；
- 脱敏简历草稿、目标公司清单、投递模板；
- 面试问题矩阵与讲述练习；
- 上游 issue 筛选脚本、复现器和评论/PR 草稿。

真实联系方式、联系人、内推关系、薪资和投递状态只放 Git 忽略的 `.local` 文件，不提交到仓库。

组织仓自 2026-10-25 起以公开为原则；例外是登记在 README「私有仓登记」表中的
私有仓（脚手架/学习/实验档案类），名称公开、内容不公开。`kvtier` 已登记入状态注册表（`active`；已有
2026-10-26 WSL2/3060 与 2026-11-05 原生 Linux/4090 两份完成审计的单卡结果包，
仍无已合入上游 PR，不作为简历主项目，见其 README「公开门槛与现状」）；
`ai-infra-radar` 为公开生态工作台（每日扫描暂停中，恢复 triage 时
再启用 cron），按定位不列入注册表。`tptax` 于 2026-12-22 入册（`active`）：
昇腾 HCCL 通信税成本模型毕业件，微基准证据链完整可复核；serving 实验数字
2026-12-22 完成策展转录（逐字段核对、端点剥离）升级为可复核证据，其级别为
「转录保真」而非原机可复测（见 evidence-index 对应行边界）。

## 4. 上游社区贡献：以上游仓库为最终证据

复现脚本和调查草稿可以先在个人执行仓孵化；一旦形成评论或 PR，最终可验证证据应指向
上游 issue、PR、commit 和 CI。不要为每个 KV Cache、调度或 kernel 想法新建一个玩具仓：
先在现有技术仓使用 `experiments/`、benchmark 或测试夹具形成闭环；只有受众、依赖、发布
周期和维护边界都明显独立时才新建仓库。

## 5. 面试叙事边界

- 旗舰系统：`tiny-llm + paged-serving`，分别作为数据面与控制面；
- CUDA 专项深度：`cuflash`；
- 基础与跨语言对照：`cuda-foundations`、`trifuse`；
- CPU 侧 C++ 教学与并行脚手架：`cpp-high-performance-guide`、`parakit`（只在技能或 GitHub 导航中出现）；
- 上游研究与测量专题：`kvtier`、`tptax`。

上述 9 个公开技术仓共同组成能力链，但简历不要把全部仓库平铺成同等重要项目。旗舰系统讲深，
`cuflash` 根据 CUDA 岗位作为专项证据，基础、对照与研究仓只在技能或 GitHub 导航中出现。
