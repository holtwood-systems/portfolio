# agents-block：跨仓共享 agent 资产的权威源

holtwood-systems 各技术仓里的笔记与文档 skill、笔记校验脚本、`verify-notes` workflow 和
`AGENTS.md` 规则块，源都在本目录。各仓保存的是**生成的受管副本**，由 [`sync.mjs`](sync.mjs) 分发；
每个副本的 SHA-256 记在各仓的 `.agents/agents-block.lock.json`，CI 用 `scripts/verify-agents-sync.ts` 核对。

判断标准只有一条：**同一段内容出现在两个以上的仓里，就只有一个源。**
只对一个仓有意义的规则、skill 和脚本留在那个仓。

## 目录

| 路径 | 分发到各仓的 | 说明 |
|---|---|---|
| `block.md` | `AGENTS.md` 两个哨兵之间 | 笔记纪律与写文档指针 |
| `skills/<name>/` | `.agents/skills/<name>/` | 整个目录受管；这三个目录之外的 skill 归各仓 |
| `tools/*.ts` | `scripts/` | 笔记校验脚本与守门脚本；`scripts/` 里的其他文件归各仓 |
| `workflows/verify-notes.yml` | `.github/workflows/verify-notes.yml` | 模板：`{{DEFAULT_BRANCH}}` 按各仓默认分支渲染，`{{VERIFY_COMMANDS}}` 来自 `manifest.json` 的 `verifyCommands` |
| `manifest.json` | 不分发 | 目标仓清单、校验命令、每类资产的源与落点 |
| `sync.mjs`、`sync.test.mjs` | 不分发 | 同步引擎与它的测试，只在本仓运行 |

## 改共享内容

1. 改本目录里的源（`block.md`、`skills/`、`tools/`、`workflows/`、`manifest.json`）并提交。
2. 运行 `node --test agents-block/sync.test.mjs`。
3. 运行 `node agents-block/sync.mjs`。引擎按 `manifest.json` 找到与本仓同级的各仓，写出副本并更新锁文件。
4. 在每个被改动的仓里跑 `npm run verify-notes`，提交同步产生的改动。源和副本在同一批推送。

同步被拒绝时，输出会列出是哪些文件：它们与源不同、又不在锁文件里，可能是那个仓自己改过。
先决定保留哪一版；要把本仓的改动合回源，就改本目录再同步。确认用源覆盖才加 `--force`。

## 只检查不同步

```bash
node agents-block/sync.mjs --check                       # 有差异时退出码 1
node agents-block/sync.mjs --check --only tiny-llm,cuflash
```

## 加一个仓

把仓库名加进 `manifest.json` 的 `targets`，然后运行
`node agents-block/sync.mjs --only <仓库名> --force`。首次接入一律需要 `--force`：
引擎不接管未经确认的手抄副本。目标仓的 `AGENTS.md` 里若已有 `block.md` 的内容，规则块就地包上哨兵；
没有则追加到文件末尾。

## 新增一类资产

在 `manifest.json` 的 `assets` 里加一项，`kind` 取 `block`、`dir`（可带 `include` 通配）、
`file`（`template: true` 时渲染占位符）或 `npm-script`。各仓的 `verify-agents-sync.ts` 按锁文件核对，
新资产不需要改守门脚本。

## 守门在哪

- **各仓 CI**：`verify-notes` 作业末尾跑 `scripts/verify-agents-sync.ts`，副本与锁文件不一致即失败。
  它守的是"有人手改了副本"。
- **本仓 CI**（`.github/workflows/agents-block.yml`）：跑引擎测试；另有一项不阻塞的报告，
  逐个克隆目标仓的默认分支，列出哪些仓还没跟上本目录的源。它守的是"源改了、有仓没同步"，
  合并顺序由人掌握。
- **本地**：`node agents-block/sync.mjs --check`。

## 边界

- 副本是真实文件，不是软链接或 submodule：各仓单独克隆、在 CI 和别的机器上都读得到规则。
- 本仓公开。含私有仓库名、设备或账号信息的内容不进这里。
- 只对一个仓有意义的 skill 放 `<repo>/.agents/skills/<name>/`，不经过这里；同一个流程在两个以上的仓
  重复出现，才提升到这里。
