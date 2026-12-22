# Holtwood Systems Portfolio

这个仓库是 Holtwood Systems 的组织入口：项目地图、状态注册表、学习路径、跨仓契约和证据索引都放在这里。它不承载具体产品代码，主要回答三个问题：有哪些项目、现在做到什么程度、结论的依据在哪里。

## 项目地图

| 项目 | 内容 | 状态 |
|------|------|------|
| [tiny-llm](https://github.com/holtwood-systems/tiny-llm) | CUDA/C++ 推理引擎：GGUF、W8A16、KV cache、decode、C ABI | active |
| [paged-serving](https://github.com/holtwood-systems/paged-serving) | Rust serving 控制面：Paged KV、continuous batching、HTTP/SSE | active |
| [cuflash](https://github.com/holtwood-systems/cuflash) | CUDA FlashAttention 前向/反向、Tensor Core、FlashDecoding | stable |
| [trifuse](https://github.com/holtwood-systems/trifuse) | Triton 融合算子、参考实现、`torch.library` 集成 | stable |
| [cuda-foundations](https://github.com/holtwood-systems/cuda-foundations) | 从 SGEMM 优化阶梯到推理组件的 CUDA 学习路径 | stable |
| [cpp-high-performance-guide](https://github.com/holtwood-systems/cpp-high-performance-guide) | C++20 性能工程教学：内存、SIMD、并发、NUMA、GEMM | stable |
| [kvtier](https://github.com/holtwood-systems/kvtier) | SGLang HiCache / KV tiering 上游研究和可审计实验 | active |
| [tptax](https://github.com/holtwood-systems/tptax) | 昇腾 HCCL 通信税成本模型与 serving 副本/TP 并行决策框架（可重跑微基准） | active |

状态含义：`active` 表示仍在演进；`stable` 表示作品完成，只修正确性问题和文档；`archived` 表示不再维护。项目清单与状态以本表为唯一事实源；详细职责边界见 [仓库职责与内容边界](docs/repository-boundaries.md)。组织 profile 只保留叙事和指针，不维护第二份项目清单。

### 私有仓登记（治理完整性，内容不公开）

组织内私有仓在此登记名称与定位，避免游离仓失管；内容不对公众可见，链接对非组织成员不可解析。

| 项目 | 内容 | 状态 |
|------|------|------|
| [parakit](https://github.com/holtwood-systems/parakit)（私有） | C++20 并行脚手架：有界队列、背压、保序提交、parallel_reduce，v0.5 无 API 稳定性承诺 | active |
| [huawei-ai-infra-repro](https://github.com/holtwood-systems/huawei-ai-infra-repro)（私有） | 华为赛题学习仓：题目建模、可运行实现、测量与复盘（Obsidian vault + MkDocs） | active |
| [ascend-llm-infra-lab](https://github.com/holtwood-systems/ascend-llm-infra-lab)（私有） | 昇腾 910B2 vLLM 推理实验档案：黑盒+白盒，机器已回收，只读冻结 | archived |
| [enflame-llm-infra-lab](https://github.com/holtwood-systems/enflame-llm-infra-lab)（私有） | 燧原 S60 GCU vLLM 评测档案：27 组实验，环境已归还，只读冻结 | archived |

## 先看什么

- 想看端到端 LLM 系统：从 [paged-serving](https://github.com/holtwood-systems/paged-serving) 的请求生命周期读起，再沿 C ABI 进入 [tiny-llm](https://github.com/holtwood-systems/tiny-llm)。
- 想看 CUDA kernel：先看 [cuflash](https://github.com/holtwood-systems/cuflash)，再用 [trifuse](https://github.com/holtwood-systems/trifuse) 对照 Triton 写法和 CUDA 写法的取舍。
- 想按顺序学习：按 `cuda-foundations → trifuse → cuflash → tiny-llm → paged-serving` 阅读；CPU 侧另有 `cpp-high-performance-guide`。
- 想看上游研究：读 [kvtier](https://github.com/holtwood-systems/kvtier) 的 HiCache 数据流分析和 W/E/R/P 实验。
- 想看测量方法学与部署决策：读 [tptax](https://github.com/holtwood-systems/tptax) 的两区制通信成本模型——为什么中小模型 decode 该用多副本而不是张量并行。

完整路径见 [LEARNING_PATH.md](LEARNING_PATH.md)。

## 旗舰系统

```text
HTTP/SSE → paged-serving（调度、Paged KV、准入控制）
                    ⇅ C ABI
              tiny-llm（GGUF、W8A16、CUDA decode）
```

`tiny-llm` 负责数据面，`paged-serving` 负责控制面。`cuflash` 是独立的 kernel 深挖项目，不在旗舰请求路径上。

## 证据在哪里

性能和测试数字都有适用条件，入口页不重复堆数字。统一从下面几处查：

- [证据索引](docs/evidence-index.md)：结果包、复现入口、已知限制和缺口
- [跨仓契约](docs/cross-repo-contracts.md)：C ABI、布局、KV 事务和语义约定
- [证据 artifact 生命周期](docs/evidence-artifact-lifecycle.md)（experimental，未采用）：manifest 设计参考；现行实践以证据索引和各结果包报告为准
- [作品集审计与路线](docs/portfolio-audit-and-development-roadmap.md)：项目分层、能力缺口和后续改造

引用任何数字前，请先点进对应结果包确认硬件、commit、模型、命令和失败项。不同日期、不同硬件的数字只并列展示，不做横向排名。

## 公开边界

有些实验仍在私有仓或临时环境中进行。只有当代码、原始结果和限制说明能够公开复核时，相关数字才会进入本仓。这里宁可少列，也不把无法检查的记录写成成果。

## 仓库内容

- `LEARNING_PATH.md`：学习路径和实验方法
- `docs/`：证据索引、跨仓契约、审计和路线文档
- `archive/`：历史计划，只读存档
- `changelog/`：工作区治理记录

## License

MIT。各代码仓库以各自的 `LICENSE` 为准。
