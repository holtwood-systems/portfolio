# Agent Note: 私有仓纳入状态注册表（parakit / huawei-ai-infra-repro）

Status: implemented

## Problem

`parakit` 与 `huawei-ai-infra-repro` 是组织内私有仓，但不在 README 状态注册表
（唯一事实源）内，处于"存在但无治理"的游离状态。2026-12-22 工作区普查发现
注册表之外还有多个仓，且 `docs/repository-boundaries.md` 第 3 节"组织仓自
2026-10-25 起全部公开"已与现实不符（4 个组织仓为私有）。

## Decision

README 项目地图新增「私有仓登记」小节：名称与定位公开登记、内容不公开，
链接对非组织成员不可解析是预期行为。首批登记两仓（经所有者 2026-12-22 裁定）：

- `parakit`：C++20 并行脚手架（v0.5，无 API 稳定性承诺），状态 active；
- `huawei-ai-infra-repro`：华为赛题学习仓，状态 active。

同日第三批（所有者裁定 parakit 转公开）：parakit 经全量内容审查（零凭据/
零 IP/零私有引用/Apache-2.0 在位）后转为公开仓，从私有登记表迁入主表，
repository-boundaries.md 技术仓计数表述改为无计数以防漂移，并补 parakit
职责行；同时开启 secret scanning 与 push protection。

同日第二批登记（所有者裁定公开实验方向名称为叙事加分项）：

- `ascend-llm-infra-lab`：昇腾 910B2 vLLM 实验档案，状态 archived（机器已回收）；
- `enflame-llm-infra-lab`：燧原 S60 评测档案，状态 archived（环境已归还）。

同步修正 repository-boundaries.md 第 3 节的失实陈述，将"全部公开"改写为
"以公开为原则 + 登记表中的私有例外"。

## Alternatives considered

- **不登记，保持名称不公开**（原边界文档立场）：最强理由是减少私有面暴露；
  但游离仓正是本轮审计发现的治理缺口，且仓名本身无敏感性，登记名称
  不等于公开内容。
- **转为公开仓**：parakit 内容质量接近可公开；但公开需要专门的内容审查
  （历史引用、敏感信息），所有者裁定为先登记保持私有，公开是独立后续决策。

## Consequences

代价：公开 README 暴露了组织存在这两个私有仓的事实（名称层面）。收益：
注册表恢复"组织仓全覆盖"的事实源地位；边界文档与现实一致。后续（同日所有者裁定）：`ascend-llm-infra-lab` 与 `enflame-llm-infra-lab`
两个实验档案仓已补登记（状态 archived——机器回收/归还后只读冻结），注册表
至此覆盖组织内全部仓。重访触发：任一私有仓转公开、或新私有仓创建时必须当天登记。
