# Agent Note: 推理服务下一阶段开发与验收计划

Status: proposed

## Problem

本轮修复涉及调度器、流式输出、Rust 与 C++ 间的序列映射和失败行切片。CPU
能检查这些边界，无法单独证明 CUDA 确实走了批量路径，或请求终止后原生登记已清空。
已有 GPU 报告早于本轮改动。直接拿它们证明新代码，或者重写已经存在的批量前向，
都会错过当前最需要验证的环节。

## Proposal

接手实现和复测时，先确认**真实请求中有多少 decode 行进入批量前向**，
再检查输出是否正确、终态是否可回收、收益能否重复测得。
按 S0 到 S3 推进，每一行都能独立评审。K0 是独立的研究任务，无需等待 CUDA。
本提案沿用[工作区分工](../../implemented/architecture/2026-08-19-workspace-layout-single-source.md)
和[证据边界](../../implemented/process/2026-11-06-public-evidence-boundary.md)。
不改仓库状态、C ABI 和发布口径。

### 从哪一步开始

| 顺序 | 对应仓库与交付物 | 前置条件 | 通过后解锁 |
|---|---|---|---|
| S0 | `paged-serving` 的小池属性测试、双候选 SSE 差分与设备选择模拟，`tiny-llm` 的 GPU 脚本反例 | CPU、Rust、Python、CTest | 可以准备真实设备复测 |
| S1 | 两仓同源构建，两个 GGUF 的原生测试，两种 KV 方式的 Rust 集成记录 | S0，获准使用的 NVIDIA 设备与匹配模型 | 正确性满足后才能测性能 |
| S2 | `tiny-llm/src/ffi.cpp` 的路径计数和 `paged-serving/benchmarks/serving` 的诊断记录 | S1，诊断开关默认关闭 | 决定值得比较的负载 |
| S3 | 同一构建的 graph-scalar 与 graph-batch 配对结果 | S2，独占设备、干净版本、性能采集授权 | 决定是否试验非标准批量大小 |
| K0 / K1 | `kvtier/PLAN.md` 中的 #49221 审计和单包统计已落地 | 合成夹具和只读历史样本 | 归因需要完整相位快照和独立重复，在线重跑另行决策 |

### 工作树与基线

从各仓库执行 `git rev-parse HEAD` 和 `git status --short -uall`。规划时基线为
`paged-serving@1a988ea`、`tiny-llm@28c1a88`、`kvtier@57c676d`，另有本地修改。
短哈希只用于定位父版本。复测必须包含本轮代码和新文件。存在未提交差异时保留
本地诊断身份，不能只拿父版本哈希登记正式结果。

- 已有实现从 `tinyllm_step` 开始检查。分页 KV、`logprobs_k == 0` 且批量开关
  启用时，按**校验合格的 decode 行数**分桶。2、4、8 行走批量前向，其余数量
  走逐行路径。混合批次中的 prefill 单独处理。HTTP 并发数不等于合格行数。
- `paged-serving/src/main.rs` 先创建引擎再绑定监听端口。若复核旧的就绪异常，
  要绑定进程、端口、模型哈希、启动日志与首次成功响应。仅在同一进程复现早就绪后
  才修改状态机。旧 7B 包继续保留 invalid 标记。
- [原生登记观察提案](../architecture/2026-10-04-backend-sequence-observation.md)
  单独评审。普通复用成功只证明后续请求可运行。需要证明原生登记归零时，先用
  提案中的拦截释放对照证明探针看得见残留。此项不阻塞不涉及该声明的 S1。

### S0　无卡回归

从并排检出的工作区运行，下列命令不启动模型服务。默认 Rust 测试中外部
tokenizer 差分会显示 ignored。必须检查精确过滤的属性测试运行了 1 项。

```bash
set -e
(
  cd paged-serving
  cargo fmt --all -- --check
  cargo clippy --locked --all-targets -- -D warnings
  cargo test --locked
  PROPTEST_CASES=10000 PROPTEST_RNG_SEED=20261229 cargo test --locked --lib \
    scheduler::property_tests::prop_tight_kv_pool -- --exact
  python3 -m unittest discover -s benchmarks/serving -p 'test_*.py'
)
(cd tiny-llm && python3 -m unittest discover -s tests -p 'test_*.py')
(cd kvtier && make test)
```

先核对有界推进、每个请求只终止一次、所有存活块互斥以及最终空池。再故意构造
空测试集、跳过项、禁用项和非零退出，确认 GPU 脚本全部拒绝。模拟工具产生的日志
只留在临时目录。若属性测试失败，保留 seed、收缩后的输入和第一次错误步，先补
最小反例再改调度器。

本轮 CPU 记录见两个仓库的 `ROADMAP.md`。有 GoogleTest 时按
`tiny-llm/ROADMAP.md` 的 S0 命令独立运行两项 C++ 输入切片测试。
固定种子的 10000 组调度输入通过，
临时恢复旧的多分配一格行为会使断言失败。两个候选在容量为 1 的队列中，
跨 token 的中文、emoji、停止词和 EOS 的文本、概率偏移及用量均与非流式一致。
真实 Qwen tokenizer 的 30 条样例独立运行通过。评测目录的 81 项离线测试通过。
真实脚本配合模拟命令跑通正反两轮的 48 次运行、3072 条合成请求和来源校验。
这些输入只验证流程。设备选择仅做模拟验证，
需要在 S1 记录分配的实际设备，在 S3 对账各臂的设备标识和观测值。

`kvtier` 的 `make test` 分别通过 69 和 14 项。`make audit-49221 RESULT="$result"`
独立审计相位和冷探针。回放的 7 份历史 complete 包都缺少成对快照，不能用作
新契约下的归因证据。详细分类和下一次采样条件见 `kvtier/PLAN.md`。

### S1　两个真实后端策略

仅在具备设备、权重和运行授权后执行。从工作区传入两个不同几何的 GGUF 和
第一个模型配套的 tokenizer，三条输入都使用绝对路径。第一个模型采用现有
文本测试所用的 Qwen2.5-0.5B-Instruct，第二个可选 SmolLM2-360M-Instruct。
先检查模型与 tokenizer 哈希、驱动、实际设备和可用显存。构建目录指向这次产生
的静态库。先运行 C++，再串行运行 Rust，避免多实例占满同一张卡。

```bash
set -e
: "${TLLM_GGUF_TEST_MODEL:?}" "${TLLM_GGUF_TEST_MODEL_2:?}" "${PSERV_TOKENIZER_JSON:?}"
export TLLM_GGUF_TEST_MODEL TLLM_GGUF_TEST_MODEL_2 PSERV_TOKENIZER_JSON
unset TLLM_FFI_DEBUG TLLM_BATCH_DECODE TLLM_FFI_CUDA_GRAPHS
export BUILD_DIR="$PWD/tiny-llm/build"
GPU_GATE_LOG_DIR="$(mktemp -d)"
export GPU_GATE_LOG_DIR
printf 'GPU gate logs %s\n' "$GPU_GATE_LOG_DIR"
(cd tiny-llm && bash scripts/run-gpu-gate.sh)
export TINY_LLM_DIR="$BUILD_DIR" TINY_LLM_MODEL="$TLLM_GGUF_TEST_MODEL"
export PSERV_TOKENIZER_FIXTURE="$PWD/tiny-llm/tests/data/tokenizer_fixture.json"
export PAGED_SERVING_TINY_LLM_MAX_SEQS=4 PAGED_SERVING_TINY_LLM_DECODE_RESERVE=512
(
  cd paged-serving
  for strategy in 1 2; do
    PAGED_SERVING_TINY_LLM_STRATEGY="$strategy" cargo test --locked --features tiny-llm \
      --test tiny_llm_backend --test tiny_llm_text_e2e --test tokenizer_real_diff \
      -- --include-ignored --test-threads=1
  done
)
```

本轮无卡环境通过 CUDA 12.8 的编译与跨仓链接，Rust 两种构建都包含
五个 C 接口符号。C++ 的 288 项测试中有 161 项跳过，包括新混批用例。
主机模拟复现了两行图在总行数增长后写回旧地址、分配失败后无法重试的问题。
修复后 48 组合成混批和六处分配故障测试通过。真实设备上另按
`tiny-llm/ROADMAP.md` 的 S1 诊断确认扩容后的重新捕获与重放。

至少保留两种策略各自的执行清单和退出码。每种策略核对后端 5 项、文本 3 项、
tokenizer 1 项均实际执行。新增的低 32 位相同编号用例已在 CPU 模拟中验证，
释放一行时若连带清空另一行的状态，两种策略下均能检出。真实计算仍待复测。
按现有 fixture 的逐 token 或约定前缀与 EOS 断言判定。
会话要覆盖正常结束、单行失败、取消和同实例复用。若分歧，保存首个不同 token、
行号、输入位置和块表。先关闭批量再关闭 graph，逐项定位，保留失败臂。

### S2　核对实际分派

1. 在 `tiny-llm/src/ffi.cpp` 复用预扫描和实际执行分支。按 handle 累计合法
   decode 行、批量尝试行、批量成功行、逐行回退行和失败行。按 B 区分首次
   eager、实际 graph replay 及捕获失败后的 eager。不得用环境开关推断命中。
2. 首轮先用已有 `TLLM_FFI_DEBUG` 和固定输入验证分桶。仅当日志缺少所需分母时，
   再加默认关闭的主机计数器，退出时汇总一次。关闭时无逐步输出、同步或新 ABI。
3. 加入合格行数 1 至 8、含 prefill、无效块号及未登记行的对照，核对原始行顺序。
   批量尝试行加逐行处理的合格行应等于全部合格行。报告批量覆盖率
   `批量成功行 / 合格 decode 行`，分母为零标记不适用，失败行单独报告。
4. 诊断包与正式性能包分开。若普通运行时已有的日志能完整回答问题，省去新增计数器。
   对照关闭时若仍有批量尝试记录，停止性能评测并修复分派或观测。

### S3　配对实验与下一次取舍

- 复用 `paged-serving/benchmarks/serving/dev13_ab.sh`。保持 graph 开启，仅切换
  `TLLM_BATCH_DECODE`。先做 c1/2/4/8、work、每组 64 请求，预热 30 秒，
  每个点至少三次。两臂共 24 个测量 run。增加反向执行顺序作为第二组独立结果，
  使用新目录，避免把机器升温或时间漂移归因于代码。
- 采集后按臂分别执行 `validate_results.py` 和
  `audit_provenance.py --expect-valid --check-files`。用原始表格和图表完成
  每臂的 `report.md` 后再运行 `validate_results.py --formal`。仅有根目录
  的汇总报告不能通过这项检查。最后按 `paged-serving/ROADMAP.md` 运行
  `audit_dev13_pair.py`，核对正反顺序、四臂设备、程序、数据与模型身份。
  退出码为 0 时仍要看 `status`，`hold` 仅报告限制，`comparable` 也允许负结果。
  保留模型、tokenizer、二进制与库哈希，双仓提交、显卡、环境开关、
  原始请求、服务日志和退出状态。
  TTFT 使用首个非空文本，TPOT 按请求统计。独立报告输出吞吐、尾延迟、429 和错误。
- 建议本轮判定门槛为同一臂同一并发的吞吐与 TTFT p95 极差除以均值不超过 10%。
  任一臂有错误、拒绝、身份不一致或未收敛，只能报告限制。c1 属于相同路径对照，
  若差异大于重复波动，先做同配置 A/A。只对两种顺序都方向一致且超出同配置波动
  的点描述变化。诊断日志、单次峰值和历史跨卡数字均不作分母。
- 若回退占比高，先在固定轨迹上比较按 2/4/8 分组与原逐行路径。若主要耗时来自
  prefill 或排队，转向请求级队列分析。没有改善就保留原实现。任何新实验都先
  用固定 token 验证输出及失败隔离，再决定是否扩大负载。

执行入口见 `paged-serving/ROADMAP.md` 顶部。该脚本会在本机启动并停止测试
进程，先确认测试端口空闲和设备使用授权。两次运行的结果根目录都必须是新路径。

### 交接时留下什么

按任务分别记录状态、输入、命令及退出码、失败或跳过项、产物路径和下一个动作。
例如只有 CPU 回归时，S0 可以记录通过，S1 写明设备和权重缺口，S2 与 S3 保留
待测状态。S1 的构建和日志只作验证材料，S3 的正式结果按
[证据生命周期](../../../../docs/evidence-artifact-lifecycle.md)登记到产生数据的仓库。

## Alternatives considered

- 直接做任意大小的批量解码能扩大形状覆盖，但缺少真实回退行数和耗时占比，
  还会引入填充行与 KV 写入隔离问题。
- 先跑三后端对照更容易横向展示，模型重编码、量化、排队策略和计时边界却同时
  变化，难以解释单项收益。先保留同二进制的开关对照。
- 先扩 C ABI 可以立即获得独立的原生计数，但要同步头文件、Rust 绑定及静态库。
  已有[双源契约](../../implemented/architecture/2026-08-21-abi-contract-dual-source.md)
  和独立观察提案负责这类改动。

## Acceptance criteria

- S0 能在没有 CUDA 的机器上复跑，错误样本能使检查失败。
- S1 至少提供一次原生完整执行及两组真实功能验证。任何一组缺失都单独列为未验证。
- S2 给出实际行数、分派类别、失败数和分母，关闭开关后路径与原基线一致。
- S3 每个比较点都有原始记录、审计结果、是否收敛和下一步取舍。负结果也能完成交付。
- K0 的判定由 `kvtier` 自己维护，不能替代本系统的 GPU 正确性或性能证据。

## Risks

多次整机运行会占用设备，先执行无卡检查，验证失败立即停止后续测量。处理回退
和序列生命周期时保持开关可关闭。若未来引入原生查询，回滚时先停用依赖新符号的
Rust 消费者，再更换静态库。诊断只记录必要字段，归档前核对路径和认证信息。
