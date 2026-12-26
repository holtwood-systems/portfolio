# 2026-12-26：卫生修复批 + paged-serving 正确性与观测能力推进

## CI 与安全卫生（4 仓清零）

- **tiny-llm**：31 个 kernel 优化提交曾绕过完整 CI（预提交钩子缺 clang-format-18 时静默放行，
  2026-09 笔记预言过的重演）；`89ec1ca` 修复 6 文件格式违规后 CI 全绿。旁证：同批提交在
  CI 工具链（CUDA 11.8 + gcc-10 docker）下编译干净、125 宿主测试通过。
- **trifuse**：ruff format 红修复（证据脚本目录 extend-exclude + 决策笔记），CI 转绿。
- **cuflash**：5 个 domutils CVE（2 high）按 tolerable risk 决策关闭——传递依赖、构建期
  暴露面为零、升级链被 peer 约束阻断；决策笔记在卷，告警清零。旁证：Dependabot 安全更新
  workflow 此前的失败正是该不可修复传递依赖的症状，告警关闭后不再触发。
- **cuda-foundations**：同款 katex low 告警同决策关闭，告警清零。

## paged-serving 正确性修复（有真实用户影响）

- **stop 序列跨界泄漏修复**（`21643e4`）：stop 起点落在单 token 解码文本内部时，
  `tokens_before_char` 保留跨界 token，stop 序列本身泄漏进最终输出。SimpleTokenizer
  逐字符解码永不跨界，既有测试矩阵全盲区；真实 BPE 多字符 token 是常态，`stop="\n\n"`、
  `"User:"` 类极易触发。以逐 token 滞后解码器探针实证后修复，新增两条回归
  （边界对齐钉住流式拼接==非流式；跨界场景钉住两侧均不含 stop）。

## paged-serving 观测能力（roadmap 部分推进）

- **KV 利用率采样器**（`ec69fdf`）：loadgen `--kv-metric-name` opt-in，测量窗口内定时
  解析 /metrics，原始时序落 `kv_series.jsonl`，summary 嵌入 mean/max/p95 与样本/传输失败/
  指标缺失三类计数；run_sweep.sh 对 paged-serving 引擎自动启用。cpu 后端端到端冒烟在卷
  （9 样本 0 失败、利用率曲线随负载起伏）。ROADMAP 条目随之缩窄为取消/HOL/fairness
  场景矩阵 + GPU 重采。

## 未推进与原因

- tinyllm_registered_sequence_count（ABI v4 跨仓观察 API）：实施需 GPU 执行验收
  （提议笔记要求真实后端 + sanitizer 证据），本机无 GPU，不投机落地编译未验的 ABI。
- 7B TPOT 异常 / `/readyz` 预热竞态 / 三后端对比：均需 24GB+ GPU，blocked 不变。
- tiny-llm issue #8（decode loop 决策翻转）核对证据后关闭。
