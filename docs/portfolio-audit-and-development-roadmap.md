# AI Infra 作品集审计与技术开发路线

> 审计日期：2026-09-13；阶段复核：2026-10-26；**2026-12-26 起定位为静态参考快照**，
> 不再与代码同步逐条维护。当前仓级状态、证据与跨仓契约统一以 [`../README.md`](../README.md)、
> [`evidence-index.md`](evidence-index.md) 和 [`cross-repo-contracts.md`](cross-repo-contracts.md)
> 三份 live 文档为准。
>
> 2026-11-10 状态说明：本文 P0–P2 是能力差距地图与验收标准库，不是排期
> 承诺；同一时间只推进一条深改造，活跃任务以各仓当前计划与实际授权为准。
>
> 范围：审计时点的七个技术仓（`cuda-foundations`、`cpp-high-performance-guide`、`cuflash`、
> `trifuse`、`tiny-llm`、`paged-serving`、`kvtier`）与本组织总仓；后续入册仓（`parakit`、
> `tptax`）见 [`../README.md`](../README.md)。

## 1. 结论

这组项目已经明显超过“只跟教程写 demo”的阶段，足以支持以下方向的初级到初中级面试：

- LLM Inference Runtime；
- CUDA / Triton Kernel；
- 单机 AI Serving；
- GPU Performance Engineering。

但它们目前证明的是：

1. 仓库存在 kernel、Runtime、KV Cache、调度和 HTTP/SSE 的真实闭环；
2. 正确性测试、资源不变量和部分原始 benchmark 可以定位；
3. 负结果与适用边界有记录。上述工程证据不自动证明本人能独立解释或现场实现，
   个人能力以执行仓的闭卷诊断和有评分模拟为准。

它们还不能证明：

- 生产级 vLLM / TensorRT-LLM 等价实现；
- FA2/FA3、Hopper TMA/WGMMA 或 Tensor Core INT8 的成熟实现；
- 完整 ragged batch layer execution，或跨模型、到达模式和硬件都成立的 Serving 容量结论；
- 多机多卡、Tensor Parallel、故障恢复等分布式经验；
- 跨 GPU、跨模型、跨引擎都成立的性能优势；
- 高级或 Staff 级 AI Infra 资历。

因此，最准确的作品集定位是：

> **可审计的单机 AI Infra 学习型系统：从 CUDA/Triton 算子、真实权重 Runtime 到 Rust
> Serving 控制面，具备深入面试价值，但尚未达到生产级或分布式系统标准。**

## 2. 作品集不应按七个平级项目展示

### 旗舰一：单 GPU LLM Runtime + Serving

组合：

- [`tiny-llm`](https://github.com/holtwood-systems/tiny-llm)：数据面；
- [`paged-serving`](https://github.com/holtwood-systems/paged-serving)：控制面。

这条主线证明：

- GGUF、量化、Tokenizer、Transformer、KV Cache、采样和 CUDA Graph；
- C ABI、调度状态机、Paged KV block accounting、准入/429、取消入口和 SSE；
- 从请求进入到 token 流出的端到端状态变化；
- Runtime 正确性与 Serving 资源生命周期。

面试时必须主动说明：

- 当前为单 GPU；两种真实 GGUF 模型只构成本地正确性证据，不代表完整架构兼容矩阵；
- paged decode 当前默认 direct + split-KV=8，显式 legacy 可回退；prefill 仍保留
  gather，split>1 不承诺与旧单遍路径逐位相同；
- 默认分支已通过 [PR #24](https://github.com/holtwood-systems/paged-serving/pull/24)
  合入可靠终态、取消与 Serving 证据门禁（merge `e60a315`，2026-10-05 北京时间）；
  旧 [PR #23](https://github.com/holtwood-systems/paged-serving/pull/23) 于 2026-10-25
  以 superseded 关闭，其取消所有权设计已由 master 实现吸收。整改批次包含有界
  mailbox/带外终态、多候选合并和类型化指标，HTTP 错误按请求去重、不乘候选数；
  未验证真实 CUDA 取消/网络压力，不称生产保障；
- 调度层有 continuous batching；tiny-llm 对受限 decode-only 行集合（策略 1、`logprobs_k == 0`、
  通过校验的 decode 行数 B∈{2,4,8}）已默认执行行批量前向，其他行集合仍回退逐序列，
  不能称为完整 ragged batch；
- 没有分布式执行和生产 SLO。

### 旗舰二：CUDA / Triton Attention 与融合算子

组合：

- [`cuflash`](https://github.com/holtwood-systems/cuflash)：CUDA C++ 深挖；
- [`trifuse`](https://github.com/holtwood-systems/trifuse)：Triton 与 PyTorch 集成对照；
- [`cuda-foundations`](https://github.com/holtwood-systems/cuda-foundations)：基础学习档案。

这条主线证明：

- online softmax、causal mask、tiling、WMMA 和 Split-KV；
- CUDA 与 Triton 的线程/块表达差异；
- 数值稳定性、边界 shape、动态 shape 和差分测试；
- custom op 与 `torch.library` 接口意识。

面试时不得将这条主线包装成：

- 生产级 FlashAttention-2/3；
- 已完成 Hopper TMA/WGMMA/FP8；
- 已在所有 shape 上超过 PyTorch、cuBLAS 或官方 FlashAttention；
- 已接入旗舰 Runtime 的生产请求路径。

### 辅助证据

- `kvtier`（[公开孵化](https://github.com/holtwood-systems/kvtier)，2026-10-25 入册 active）：KV offload 源码研究、实验编排和
  telemetry 门禁；2026-10-26 已有一份经审计的单卡 L2 回载基线与 WSL2 host
  指针根因证据；2026-11-05 原生 Linux/RTX 4090 完成 8 轮基线，kernel IO
  后端无需补丁（反向证实 WSL2 问题为平台特有），torch 2.11+cu128 与源码
  sgl-kernel 等 toolchain 偏离逐项记录。结果限于单模型、本地补丁和配对轮次，
  不作为简历主项目或通用性能声明。
- `cpp-high-performance-guide`（2026-10-25 入册 stable）：CPU 侧 C++20 性能工程
  教学线，独立于 GPU 旗舰与系统集成图；以可复跑基准和 sanitizer/CI 门禁为证据，
  不与 GPU 线争夺叙事中心。
- 本仓：状态、证据与跨仓契约入口，不作为独立技术项目计数。

## 3. 技术仓审计摘要（七技术仓 + 总仓）

| 仓库 | 当前价值 | 主要硬伤 | 建议 |
|------|----------|----------|------|
| `tiny-llm` | 真实模型、W8A16、Graph、C ABI；direct+split-KV8 为 paged decode 默认，受限 decode 行批量、批量 scatter/attention 与 permuted vec4 已有 FFI/serving 闭环证据 | 持续 GPU/Sanitizer 门禁、通用 ragged prefill、多 GPU、长上下文/动态行数、可打开 profiler 报告与 nsys timeline 仍有缺口 | 旗舰主打，不重复实现 direct kernel |
| `paged-serving` | 调度、资源不变量、准入/429、SSE、正式负载结果；取消、背压与类型化指标已随 PR #24 合入 master；真实后端本地测试 8/8、0 ignored；RTX 4090 batch decode closed-loop 有 c2 +40.2%、c4 +63.5%、c8 +88.3% 的配对证据 | 持续真实 backend 门禁、网络故障、Poisson/外部 baseline、容量调优与持续观测待补；控制面 batch 不等于完整 ragged GPU batch | 与 `tiny-llm` 联合主打 |
| `cpp-high-performance-guide` | 9 个 C++20 教学模块；CMake preset、GTest/RapidCheck 与 Google Benchmark；CI 覆盖格式、GCC debug/release 与 asan/tsan/ubsan | 跨平台/编译器矩阵、基准方差元数据与 profiler 原始包待补；CPU 微基准不代表 GPU 或端到端收益 | CPU 侧教学线，不占旗舰叙事 |
| `cuflash` | online-softmax forward、WMMA、backward、Split-KV 有源码和追问价值；decode scratch 已迁移为 stream-ordered `cudaMallocAsync` | GPU CI 与 profiler 证据不足；调用方显式 workspace 与 Graph capture 契约未补全；不是 FA2/FA3 | Kernel 岗第二旗舰 |
| `trifuse` | Triton kernel 和 `torch.library`；两投影指标与正确性拒绝计时有回归测试 | 尚缺逐次 raw timing/provenance、公平 baseline 和 profiler；不引用缺原始样本的旧延迟 | 与 `cuflash` 合并展示 |
| `cuda-foundations` | 适合证明 CUDA 基础、优化阶梯和负结果纪律 | 高级术语中存在 placeholder/fallback；系统深度不足 | 学习档案，不占主项目位 |
| `kvtier` | 实验污染控制、上游阅读、CPU-only CI；单卡 L2 回载结果有逐请求 host 命中、counter 与审计证据；WSL2/原生 Linux 双平台包，后者证实 kernel IO 无补丁可用 | 跨 IO/KV dtype、硬件/模型泛化、核心实现改动和闭环优化仍缺；本地未合入上游补丁不是自有 runtime 优化 | 研究辅助，保留 active 与单包边界 |
| 总仓 | 证据治理与跨仓导航 | 本身没有新增数据面实现 | 只作入口 |

## 4. 仓库证据矩阵（不是本人能力评分）

| 能力 | 已有证据 | 下一层关键缺口 |
|------|----------|----------------|
| CUDA / Triton Kernel | online softmax、WMMA、Split-KV、W8A16、融合算子、custom op | 架构特化、持续 GPU 门禁 |
| GPU 性能分析 | CUDA Event、配对 A/B、raw JSONL；tiny-llm decode 有 ncu 报告与汇总 CSV | 可打开的 profiler 原始报告、端到端 timeline、更多采样窗口和归因复核 |
| LLM Runtime | GGUF → Transformer → KV → sampling → Graph → C ABI；两个真实模型与不同 GQA 几何的本地非 skip 门禁；受限 decode 行批量已默认启用 | 通用 ragged batching、多 GPU、workspace 合约、跨架构/Sanitizer |
| KV Cache | 连续/分页 KV、direct paged decode、split-KV、资源回收；direct+split-KV8 默认化和批量 scatter/attention 有闭环证据；kvtier 单卡 L2 回载有逐请求与 counter 证据 | prefix cache、preemption、长上下文/动态行数、并发压力、kvtier 配置矩阵 |
| Serving | 调度、准入/429、SSE、真实 CUDA closed-loop/Poisson 结果；取消/背压/指标、CLI 与结果语义回归已合入 master；batch decode 有 RTX 4090 配对 serving 证据 | 持续真实后端门禁、CUDA/网络回收、Poisson/外部 baseline、稳定 SLO、持续观测 |
| 分布式系统 | 理论和接口边界 | 真实 NCCL、TP/PP、路由与故障恢复实验 |
| 测试与工程 | reference、属性/边界测试、资源不变量、CI；tiny-llm 与 paged-serving 有本地真实 GPU 非 skip 证据 | 持续 GPU 强制门禁、sanitizer/fuzz、兼容矩阵 |
| 可复现 benchmark | 部分项目有精确 commit、模型 hash、raw 和重算工具；kvtier 基线保留成功与失败包 | 公平外部 baseline、跨架构与统计收敛 |

## 5. 开发原则

后续开发不再以“增加仓库、代码量或技术名词”为目标。每个改动必须形成：

```text
问题 → 正确性基线 → 性能/系统假设 → 单变量改动 → 原始结果 → 结论与边界
```

任何性能任务必须先回答：

1. 基线是谁？
2. 输入、dtype、layout、模型和硬件是什么？
3. 什么结果会推翻假设？
4. 如何确认输出没有错？
5. 原始结果存在哪里？
6. 哪些 shape 或负载更慢？

## 6. P0：先修可信度和自动验证

P0 完成前，不应继续扩大功能面。

### P0.1 统一术语、源码和性能口径

已落实的局部项：`trifuse` 两次 GEMM/FLOPs、无 down projection、墙钟均值与
正确性失败拒绝计时；`tiny-llm` v1/v2 raw 汇总 CLI。未完成各仓全部术语与 artifact
审计前，P0.1 整体保持未完成。

重点：

- 将 `cuda-foundations` 中的 TMA、Cluster、FP8、Winograd、PTX MMA
  明确区分为真实实现、兼容 fallback、演示或 roadmap；
- 统一 `trifuse` Gated MLP 的实际 GEMM 数、FLOPs、输出语义和计时统计；
- 禁止把 `tiny-llm` W8A16 写成 Tensor Core INT8；
- 禁止把 online-softmax kernel 直接写成生产 FlashAttention；
- 禁止把 Paged KV block accounting 写成 direct PagedAttention；
- 禁止把调度层 batch 写成完整 fused GPU batch execution。

验收：

- 完成特性表中没有 placeholder/fallback 被标为完成；
- 所有性能数字都有 raw artifact 链接；
- FLOPs/bytes 由代码按真实计算图生成，并有单测；
- README、源码、测试与总仓状态没有相互冲突的声明。

### P0.2 建立真实 GPU correctness 门禁

建议分层：

- PR：单 GPU smoke，控制在可接受时长；
- nightly：真实模型、更多 shape、Compute Sanitizer；
- release：至少两个 GPU 架构的完整矩阵。

验收：

- 缺 GPU、模型或关键依赖时明确失败，不允许“绿色但全部 skip”；
- 连续 20 次主干 GPU workflow 无非预期 skip；
- artifact 包含 commit、dirty 状态、GPU、driver、CUDA、编译器、模型 hash 和日志；
- 连续/分页 KV、Graph on/off、三并发后端路径在固定 token 集上 0 非预期 mismatch。

2026-10-26 已有两份本地快照：tiny-llm 使用两种真实模型达到 252/252、0 skip，
paged-serving 真实 tiny-llm 后端达到 8/8、0 ignored。它们证明本次环境执行了
目标路径，但未建立远端持续 GPU workflow，也未完成 Sanitizer 或连续 20 次验收，
因此 P0.2 整体仍未退出。

### P0.3 修复构建与环境契约

`paged-serving` 声明 Rust 1.88，以锁定依赖在 1.88.0 检查全部默认目标并运行测试；
CI 有独立 MSRV job。此项不替代 CUDA FFI 与其他仓环境矩阵。

验收：

- `paged-serving` 的 MSRV 声明、lockfile 与 CI 一致；
- C++/CUDA、Rust、Python/Torch/Triton 至少固定一套可重建环境；
- clean clone 到 build、test、smoke benchmark 有单一入口；
- 所有可选测试明确说明未运行原因，不将 skip 计为通过。

### P0.4 建立 ownership 证据

精选至少五个提交：

1. correctness bug；
2. 资源生命周期 bug；
3. 可归因性能优化；
4. 负结果；
5. 跨仓接口或契约。

每个提交记录：

- 问题如何发现；
- 原假设和替代方案；
- 修改的关键代码；
- 如何验证；
- 哪些结果不符合预期；
- AI 工具参与了什么，本人做了哪些判断。

## 7. P1：只做一个深改造，再建立性能闭环

### P1.1 direct/split-KV 与受限 batch decode：闭环已建立，转入硬化

实现、oracle、Transformer/FFI 接入、kernel A/B、per-B graph bucket 与 closed-loop
serving 对照已存在，入口见 [`evidence-index.md`](evidence-index.md)。2026-11-29
四臂报告、2026-11-30 permuted vec4 复测和 2026-11-30—12-01 attention K-row vec8
配对验证已经回答“是否有端到端收益”的第一版问题；答案是：在 RTX 4090、
Qwen2.5-0.5B、closed-loop work 数据集和已测并发内有正收益。

因此，下一阶段不是重写 direct kernel，也不是重复采集同一 closed-loop 矩阵，而是硬化
证据边界：

- 持续 GPU/Sanitizer 门禁，避免正确性依赖一次性本机记录；
- 更长 context、更多 prompt 分布、动态行数、B 边界外回落和 `max_seqs > 8`；
- Poisson/open-loop、外部引擎 baseline 与独立发压机；
- 可打开的 profiler 报告、nsys timeline 和 decode 稳态窗口归因；
- prefill/decode 混合批与通用 ragged 形状仍作为未实现边界，不因 decode 行批量
  前向而提前宣称。

### P1.2 Kernel 岗替代主线：`cuflash` 可重入 workspace

若主投 CUDA Kernel，可作为下一条深改造（注：函数级 `static` decode scratch 已移除，
现已改为 `cudaMallocAsync`/`cudaFreeAsync` stream-ordered 分配；剩余缺口如下）：

- ~~移除进程级 static decode scratch~~（已改为 `cudaMallocAsync` + 同步回退）；
- 提供调用方显式 workspace 接口，避免每步依赖内存池分配；
- 定义容量、对齐、别名、stream 和 Graph capture 契约；
- 双 stream 并发、resize 交错、超大 `B×H` 和错误传播测试。

验收：

- 双 stream 压力测试 10,000 次无错误；
- Compute Sanitizer 通过；
- CUDA Graph capture/replay 通过；
- API 能在 launch 失败时返回可定位错误；
- profiler 证明 allocator/workspace 改造未引入主要 shape >5% 回退。

### P1.3 Nsight 驱动的性能分析

每次先用 Nsight Systems 判断“时间花在哪里”，再用 Nsight Compute 判断
“某个 kernel 为什么慢”。

2026-10-26 tiny-llm 已归档固定模型无 Graph decode 的 ncu 报告与汇总 CSV，
支持量化 matmul 为主耗时、LM head 接近 DRAM 带宽上限的局部归因。该报告只有
约 11 个 layer-step 的采样窗口；nsys importer 不可用，未生成 `.nsys-rep`，
也没有可打开的 `.ncu-rep`，因此本节五项分析与 timeline 验收尚未完成。

至少分析五个核心点：

- `tiny-llm` M=1 GEMM / LM head；
- attention；
- paged gather 或 direct paged attention；
- CUDA Graph decode；
- 一个 Triton 或 `cuflash` kernel。

每个报告至少包含：

- timeline、kernel launch 与 memcpy；
- registers/thread、achieved occupancy；
- DRAM/L2 throughput；
- 主要 warp stall；
- SM/Tensor utilization；
- before/after 和一个可证伪假设。

验收：

- 保存可打开的 `.nsys-rep` / `.ncu-rep`；
- 至少一项主要 shape p50 改善 10% 以上；
- 其他主要 shape 回退不超过 5%；
- 若优化无效，保留报告而不是删除实验。

### P1.4 公平外部 baseline

Runtime / Serving：

- `tiny-llm + paged-serving`；
- llama.cpp / llama-server；
- vLLM。

Kernel：

- 自实现；
- PyTorch / cuBLAS / SDPA；
- 条件允许时的官方 FlashAttention。

验收：

- 同 GPU、模型、量化或醒目标注量化差异；
- 同 prompt、输出长度、采样和并发；
- 每配置至少三个独立进程；
- 报告 p50/p95、范围或 IQR、失败数和 CV；
- CV >10% 的结果不写成稳定结论；
- 原始逐请求/逐 iteration 数据可重新生成全部图表。

## 8. P2：按目标岗位补一条系统证据

### Serving 方向

从以下三项中只选一项做完整闭环：

- chunked prefill；
- preemption；
- prefix cache。

验收：

- property test 保持资源不变量；
- 长短请求混合负载下短请求 p95 TTFT 改善目标至少 20%；
- 成功率不下降；
- 取消、超时和 backend failure 后 KV block 泄漏为 0。

### Distributed 方向

在真实硬件上二选一：

1. 双 GPU Tensor Parallel：权重分片、NCCL collective、正确性和通信/计算时间线；
2. 双副本 Serving：router、过载转移、graceful drain 和 kill-one-replica 故障实验。

在完成前，不在简历中使用“distributed inference”。

最低验收：

- TP：至少三类消息规模/并发，报告 bus bandwidth、algorithm bandwidth 和正确性；
- 双副本：1,000 请求中随机终止一个副本，已完成请求零丢失，其余流量在 5 秒内恢复；
- 保存拓扑、日志、原始负载、错误分类和故障时间线。

### 生产可观测性

每个请求关联：

- queue wait；
- prefill；
- decode step / ITL；
- batch size；
- KV utilization；
- TTFT / TPOT；
- 完成、取消或失败原因；
- GPU clock、power、temperature 和 utilization。

所有指标与 trace 使用 `run_id` / `request_id` 关联。

## 9. 推荐执行顺序

### 里程碑 1：可信度清理

- 修正文档、术语、测试数和性能口径；
- 建立两个旗舰项目的 known limitations；
- 建立 selected commits / ownership 页面。

退出条件：0 个 placeholder 被写成完成能力；0 个无法回溯的性能数字。

### 里程碑 2：GPU 门禁

- PR smoke；
- nightly GPU correctness；
- release 跨架构矩阵；
- 固定模型和 artifact schema。

2026-10-26 已完成 tiny-llm 两模型 252/252、0 skip 与 paged-serving 真实后端
8/8、0 ignored 的本地快照；持续 workflow、Sanitizer 和跨架构矩阵仍待补。

退出条件：至少 20 次连续成功，0 非预期 skip。

### 里程碑 3：首份 profiler 包

- nsys 定位端到端瓶颈；
- ncu 分析五个 kernel；
- 保存原始报告和 counter 解释。

2026-10-26 已有 tiny-llm decode ncu 报告与汇总 CSV，可解释局部采样窗口的
matmul/LM head 瓶颈；nsys timeline、可打开原始报告和五类核心点覆盖仍未完成。

退出条件：能用证据解释瓶颈，而不是只报总耗时。

### 里程碑 4：一个深改造

综合/Serving 的整改已通过 PR #24 合入默认分支，包含有界文本队列、取消、CPU
失败回收与指标分类；CLI/TCP 与结果语义回归也已有证据，历史未收敛与负结果完整
保留。2026-10-26 真实后端本地门禁已通过，下一步验证持续 GPU 门禁和 CUDA/服务端
网络回收；不重写已验收部分。Runtime 路线已建立 direct/split-KV 与受限 batch decode
的闭环证据，下一步是持续门禁、负载/形状扩展和 profiler 分解；Kernel 岗优先时选
`cuflash` workspace/stream 安全。只选一条，不在本轮可信度整改中扩展。

退出条件：正确性、Sanitizer、性能、回退和边界全部有记录。

### 里程碑 5：公平 baseline

- Runtime 与 llama-server / vLLM；
- Kernel 与 PyTorch / cuBLAS / SDPA；
- 至少三个独立进程和原始数据。

退出条件：所有图可由脚本从 raw data 重新生成。

### 里程碑 6：按岗位分叉

- Kernel / Runtime：跨架构、ragged layer batch 或更深 profiler；
- Serving：chunked prefill / preemption / prefix cache；
- Distributed：双 GPU TP 或双副本故障实验。

## 10. 项目完成定义

一个任务只有同时满足以下条件才算完成：

1. clean clone 可构建；
2. 有独立正确性 reference；
3. 正常、边界、失败和资源回收路径有测试；
4. 性能测量固定环境、输入、warmup 和统计方法；
5. raw data、summary、图和 profiler 可追溯；
6. README 写出已完成、未完成和适用边界；
7. 能在十分钟内不看 README 解释设计、瓶颈、失败实验和下一步；
8. 简历 bullet 中的每个数字都能定位到 source、test、artifact 和 commit。

## 11. 简历使用门槛

当前可以写：

- 单 GPU、学习型 Runtime / Serving；
- GGUF、W8A16、KV、CUDA Graph、C ABI、调度、SSE；
- direct+split-KV 默认化与受限 decode batching，限定为已归档 kernel/FFI/closed-loop serving 证据；
- CUDA/Triton online softmax、WMMA、Split-KV 和 custom op；
- 在明确硬件、模型和 workload 下的已归档数字。

完成对应证据前不能写：

- production-grade；
- distributed inference；
- direct/split-KV 或 batch decode 在跨模型、跨硬件、Poisson/生产负载下普遍提升；
- FA2/FA3；
- Tensor Core INT8；
- Hopper TMA/WGMMA；
- 全面超过 vLLM、llama.cpp、PyTorch 或官方 FlashAttention。

最强的面试表达不是隐藏短板，而是按以下顺序回答：

1. 我实际实现了什么；
2. 我没有实现什么；
3. 当前证据能证明什么；
4. 哪些结果不能外推；
5. 下一步如何用 correctness、profiler 和负载实验验证。
