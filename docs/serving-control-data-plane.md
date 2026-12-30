# Serving 控制面、数据面与批量执行边界

[打开当前 batch decode 交互式架构图](https://holtwood-systems.github.io/portfolio/serving-control-data-plane-batch-decode.html) ·
[查看当前图的 JSON 源规格](serving-control-data-plane-batch-decode.architecture.json) ·
[查看已冻结的 batch-postprocess 快照](https://holtwood-systems.github.io/portfolio/serving-control-data-plane-p2-batch-postprocess.html) ·
[查看已冻结的 device-greedy 快照](https://holtwood-systems.github.io/portfolio/serving-control-data-plane-p2-greedy.html) ·
[查看已冻结的初版快照](https://holtwood-systems.github.io/portfolio/serving-control-data-plane.html)

这张图服务于 `tiny-llm + paged-serving` 的系统/Serving 面试讲述。它刻意区分三件事：
控制面能调度多个序列；数据面在受限 decode-only 行集合内批量执行；完整 ragged batch
layer、chunked prefill 和 prefix cache 仍未实现。

交互式 HTML 是对应 `.architecture.json` 源规格的生成物，由固定版本的 Archify
在 GitHub Pages 构建发布，不再作为生成物入库。冻结快照冻结的是 JSON 源规格与
generator 版本；当前图随实现演进，历史图用于解释演进过程。下一轮真实设备复测与
验收计划见[开发与验收提案](../.agents/notes/proposed/testing/2026-12-30-serving-validation-plan.md)。

## 当前已验证的请求路径

1. `loadgen` 向 paged-serving 的 OpenAI 兼容端点发送请求，并以第一个非空文本 SSE
   chunk 计 TTFT；Poisson `arrival_seed` 同时写入 `summary.json` 和
   `run_metadata.json`。
2. paged-serving 的 `InferenceEngine` / `Scheduler` 负责准入、连续批处理和 paged KV
   的 `block_tables`；它通过受测试的同进程 C ABI 调用 tiny-llm。
3. tiny-llm 的 `tinyllm_step` 接受多序列描述符。正常 greedy（`logprobs_k == 0`）
   调用中，策略 1 且通过校验的 decode-only 行数 B∈{2,4,8} 时，后端把这些行压缩成
   `[B, hidden]`，按 batch 执行 RMSNorm、Q/K/V/O 与 FFN 投影；当前 FFI 固定行
   stride 视图下 K/V scatter 按行合并，默认 direct+split-KV attention 也按行合并。
   graph 开启时使用 per-B graph bucket，行差异通过 device metadata 表达，末层 hidden
   由 device 行表映回原槽。
4. prefill 与策略 2 调用不参与行批量；`logprobs_k > 0` 或 decode-only 行数
   B∉{2,4,8} 时，decode 行也回退逐序列路径。非默认 attention 模式只使 attention
   逐行执行，不取消批量投影。正常 greedy 的 final RMSNorm、FP16 LM head 与 greedy
   argmax 仍按 batch 在 GPU 末端执行并一次回传 `int[B]` token；请求 logprobs 时
   保留主机完整 logits / top-k 路径，ABI 布局与输出顺序不变。
5. HuggingFace 流式解码只在文本能够安全追加时发出片段，最终片段拼接必须等于一次性
   decode；该契约及 ABI 双源布局见
   [`cross-repo-contracts.md`](cross-repo-contracts.md)。

## 当前性能证据

这些结果只适用于各自报告绑定的 commit、RTX 4090、Qwen2.5-0.5B-Instruct Q4_K_M→W8A16、
closed-loop work 数据集和并发矩阵：

- [2026-11-29 batch decode 四臂报告](https://github.com/holtwood-systems/paged-serving/blob/master/benchmarks/serving/results/2026-11-29-RTX4090-current-dev13/report.md)：
  graph-batch 相对强基线 graph-scalar 吞吐 c2 +40.2%、c4 +63.5%、c8 +88.3%，
  c1 持平；48/48 run 成功且零 429。
- [2026-11-30 permuted vec4 复测](https://github.com/holtwood-systems/paged-serving/blob/master/benchmarks/serving/results/2026-11-30-RTX4090-permuted-dev13/report.md)：
  W8A16 布局优化的 serving 闭环收益与 FFI 静态预测方向、量级一致。
- [2026-11-30—12-01 attention K-row vec8 配对验证](https://github.com/holtwood-systems/paged-serving/blob/master/benchmarks/serving/results/2026-11-30-RTX4090-krow-vec8/report.md)：
  decode TPOT p50 在 c1–c8 下降 1.7%–2.9%；c8 吞吐受 TTFT/排队噪声支配，
  报告明确标为未分辨。

早期的 21-run P2 矩阵和 batch-postprocess canary 仍保留在 paged-serving 结果目录中。
它们属于旧代码代际的边界证据，不能与上述批量 decode 结果拼接成一条无条件优化曲线。

## 仍不能宣称的能力

- 完整 ragged batch layer execution：同一 batch 中的 prefill 行、任意行数和任意
  ragged 形状还没有统一批量化；
- chunked prefill、prefix caching、抢占、TP/PP、多 GPU 或生产级 SLO；
- split-KV>1 与旧单遍路径逐位相同：归约顺序不同，只能按已验证容差和任务级 oracle
  说明等价性；
- 批量 serving 收益可外推到 Poisson 到达、其他模型、其他 GPU、更长上下文或
  `max_seqs > 8`。

面试时应直接说出这条边界："调度器已经在构造 batch；tiny-llm 对受限 decode-only
行集合也已经把层主体投影、scatter/attention 和 graph bucket 批量化，并有 closed-loop
配对证据。但这不是完整 ragged batch layer：prefill、logprobs、策略 2 和非 {2,4,8}
行数仍会回退逐序列路径；非默认 attention 只会让 attention 逐行执行，
收益也不能外推到未测负载。"
