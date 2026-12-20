# Agent Note: 组织 profile 项目清单改为 portfolio 指针

Status: implemented

## Problem

`.github/profile/README.md` 与 portfolio `README.md` 各自手工维护一份
项目清单和一句话职责。两者当前内容接近但不相同：portfolio 表同时维护
状态并声明“状态以本表为准”，组织 profile 则另写一组无状态项目描述。
新增仓库、改状态或调整职责时需要记得同步两个仓库；2026-12-20 对抗性
审查把这里识别为双事实源。

历史决策 [`状态注册表三处同步`](2026-08-21-status-registry-three-way-sync.md)
仍然成立：状态权威是 portfolio README 注册表，仓内 README 状态行与
GitHub topics 是对外同步面。本文只处理组织 profile 的项目 inventory/
职责描述，不改变状态三处同步规则。

## Decision

1. portfolio `README.md` 的项目地图是公开项目清单与状态的唯一事实源；
   详细仓库职责边界仍由 `docs/repository-boundaries.md` 承载。
2. `.github/profile/README.md` 删除逐项项目清单，改为指向 portfolio
   项目地图；profile 只保留组织定位、端到端主线叙事、入口链接和工程
   原则，不再维护第二份仓库 inventory。
3. 新增项目或状态变化仍按既有规则更新 portfolio 注册表、对应仓 README
   状态行与 GitHub topics；profile 只有在主线叙事本身变化时才需要修改。
4. 不引入 `projects.json`、生成脚本或 CI 生成 profile；当前项目数量少、
   变化频率低，指针比生成物更符合维护成本。

## Alternatives considered

- **继续双份手工清单** — 组织 profile 对首次访客最直接，无需多点一次
  链接；但两份文本没有主次，漂移只能靠人记，正是本次审查发现的问题，
  否决。
- **以 `projects.json` 生成 portfolio 表和 org profile** — 一致性最强，
  也能机器校验；但为 7 个低频变化项目引入生成器、模板与 CI 发布后验，
  维护成本高于收益，违背本轮轻量化目标，否决。
- **删除 org profile 的项目叙事，只留链接** — 双事实源消除得最彻底；
  但组织首页会失去“kernel → 数据面 → 控制面”的导览价值，访客需要先进
  portfolio 才能理解项目关系，否决。

## Consequences

- **收益**：项目 inventory/status 只剩一个公开权威；新增项目不再需要
  跨两个仓库复制同一张表；profile 仍保留组织叙事与入口价值。
- **代价**：访客要看完整清单需多一次跳转；profile 中保留的主线叙事仍
  是手工文字，虽不再是 inventory，也需要在系统定位改变时人工重访。
- **已知边界**：本决定不消除 portfolio README 与
  `docs/repository-boundaries.md` 的层级摘要关系；前者是公开地图/状态，
  后者是职责边界详表。若未来两者也漂移，再重访是否生成化。
- **重访条件**：项目数量或状态变化频率显著上升、profile 叙事再次积累
  成第二份清单，或跨仓公开面出现第三次漂移时，重访机器可读生成方案。

## Verification

- `.github/profile/README.md` 不再含逐项项目 bullet 或状态表，只链接
  portfolio 项目地图。
- portfolio `README.md` 明确“项目清单与状态以项目地图为唯一事实源”。
- `rg '^\- \[(tiny-llm|paged-serving|cuflash|trifuse|cuda-foundations|cpp-high-performance-guide|kvtier)\]'`
  在 org profile 无项目清单命中。
- `npm run verify-notes` 通过。
