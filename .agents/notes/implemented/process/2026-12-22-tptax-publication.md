# Agent Note: tptax 毕业件入册与公开

Status: implemented

## Problem

私有实验档案中的 serving 并行研究成果（HCCL 通信税、副本扩展）在职业意义上不可引用：
portfolio 证据纪律要求数字必须公开可复核，而原始实验室因死 IP 遍布原始日志、
求职材料交织，整仓公开已被否决。需要一个干净的毕业件承载可复核结论。

## Decision

所有者裁定 2026-12-22 `tptax` 转公开并登记入册（`active`）：

1. 毕业形态沿用 kvtier 模式：独立聚焦仓承载方法与结论，私有档案做背书，
   公开结论不依赖未公开数据。仓内为可重跑微基准脚本 + 策展原始数据 +
   成本模型/决策框架/证据说明三篇文档。
2. v1 范围裁决（所有者批准）：跨厂商 corroboration 不进 v1——单一平台
   证据链自足；跨厂商篇作为 v2 或独立深度稿另立轨道。
3. 证据精度分级：HCCL 微基准全部数字（原始 JSON 在仓内、脚本可重跑）为
   可复核证据；副本扩展（1.63×/2.10×）与注入端对照数字原始 JSON 未公开，
   在 evidence-index 中按「方向性上下文」口径引用，不列入可复核证据。
4. 公开前完成逐数字事实核对（修正 p2p 带宽 19.9→19.6、披露 512KB-2MB
   协议切换凹陷、建立逐字段带宽口径字典）与敏感性审计（无 IP/凭据/
   基础设施泄露，仓内 CI 含泄露检查门禁）。
5. 安全基线对齐 kvtier：dependabot security updates、secret scanning、
   push protection、分支禁强推禁删。

## Alternatives considered

- **整仓消毒公开原始实验室** — 已在仓内毕业评估文档否决：消毒=改写历史，
  摧毁证据价值，且求职材料不该公开。
- **v1 即纳入跨厂商数据** — 证据更强但策展工作量翻倍；单平台证据链已自足，
  跨厂商篇独立成篇展开空间更大。
- **把副本扩展原始 JSON 一并策展进仓** — 理想态但那些文件可能含集群端点
  信息，需逐件审计；留作 v2 候选工作，v1 先用诚实口径降级引用。

## Consequences

- **收益**：serving 并行决策的最强机制发现进入可引用证据面；测量方法学
  （注入端瓶颈、口径纪律）成为可展示的工程能力证据。
- **代价**：公开面新增一个引用私有 provenance 的仓，evidence-index 必须
  精确分级维持纪律；v2 跨厂商篇成为跟踪项。

## Verification

README 项目表与「先看什么」、evidence-index、repository-boundaries、
LEARNING_PATH 选修段、integration-map 排除条款五处同步；registry 公开仓
PR 登记；`npm run verify-notes` 通过。
