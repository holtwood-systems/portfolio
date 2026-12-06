import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BLOCK_BEGIN, BLOCK_END, LOCK_REL, applyPlan, blockBody, generatedBlock, loadManifest, npmScriptValue, planTarget } from "./sync.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const sha256 = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const read = (path) => readFileSync(path, "utf8");
const SKILL = ".agents/skills/writing-for-agents/SKILL.md";
const TOOL = "scripts/verify-agent-note-tree.ts";
const REPO = "tiny-llm"; // 必须是 manifest.json 里的目标仓名，命令行测试才认

/** 一份 agents-block 源的临时副本，加一个手抄了共享内容的假目标仓。 */
function fixture(t, { branch = "master", agents } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "agents-block-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const source = join(dir, "source");
  cpSync(here, source, { recursive: true, filter: (path) => !path.endsWith("sync.test.mjs") });
  const repo = join(dir, REPO);
  mkdirSync(repo, { recursive: true });
  execFileSync("git", ["init", "-q", "-b", branch, repo]);
  execFileSync("git", ["-C", repo, "symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/${branch}`]);
  writeFileSync(join(repo, "AGENTS.md"), agents ?? `# demo · Agent 约定\n\n${blockBody(source)}\n## 本仓专属\n\n只属于本仓的规则。\n`);
  writeFileSync(
    join(repo, "package.json"),
    `${JSON.stringify({ name: "demo", scripts: { build: "echo build", "verify-notes": "npx tsx scripts/verify-agent-note-tree.ts" } }, null, 2)}\n`,
  );
  const manifest = loadManifest(source);
  const plan = (extra = {}) => planTarget({ repo: REPO, dir: repo, manifest, sourceDir: source, ...extra });
  return { dir, source, repo, manifest, plan };
}

test("首次同步：规则块就地包上哨兵，副本与锁文件落盘；再次同步无变化", async (t) => {
  const { source, repo, plan } = fixture(t);
  const first = plan();
  assert.deepEqual(first.problems, []);
  assert.equal(first.writes.find((item) => item.path === "AGENTS.md").kind, "adopt");
  applyPlan(first, "abc1234");

  const agents = read(join(repo, "AGENTS.md"));
  assert.ok(agents.startsWith(`# demo · Agent 约定\n\n${BLOCK_BEGIN}\n`), "标题保留，规则块在原位置");
  assert.ok(agents.endsWith(`${blockBody(source)}${BLOCK_END}\n\n## 本仓专属\n\n只属于本仓的规则。\n`), "仓专属段落保留");

  const lock = JSON.parse(read(join(repo, LOCK_REL)));
  assert.equal(lock.sourceCommit, "abc1234");
  assert.equal(lock.block.sha256, createHash("sha256").update(generatedBlock(source)).digest("hex"));
  assert.ok(lock.files["scripts/verify-agents-sync.ts"], "守门脚本随副本分发");
  assert.equal(Object.keys(lock.files).filter((path) => path.startsWith("scripts/")).length, 9, "scripts/ 只接管 tools/ 里的 TS 文件");
  for (const [path, hash] of Object.entries(lock.files)) assert.equal(sha256(join(repo, path)), hash, path);
  assert.deepEqual([...lock.managedDirs].sort(), [
    ".agents/skills/documentation-writer",
    ".agents/skills/write-notes-like-deepseek",
    ".agents/skills/writing-for-agents",
  ]);

  const second = plan();
  assert.deepEqual(second.writes, []);
  assert.deepEqual(second.problems, []);
});

test("AGENTS.md 里没有手抄段时，规则块追加到末尾", async (t) => {
  const { source, repo, plan } = fixture(t, { agents: "# demo\n\n没有笔记段落。\n" });
  const first = plan();
  assert.equal(first.writes.find((item) => item.path === "AGENTS.md").kind, "append");
  applyPlan(first);
  assert.ok(read(join(repo, "AGENTS.md")).endsWith(`\n\n${generatedBlock(source)}`));
  assert.deepEqual(plan().writes, []);
});

test("源更新后报告落后，同步后恢复一致", async (t) => {
  const { source, plan } = fixture(t);
  applyPlan(plan());
  const skill = join(source, "skills", "documentation-writer", "SKILL.md");
  writeFileSync(skill, `${read(skill)}\n补充一行。\n`);
  const stale = plan();
  assert.deepEqual(stale.problems, []);
  assert.deepEqual(stale.writes.map((item) => [item.path, item.kind]), [[".agents/skills/documentation-writer/SKILL.md", "update"]]);
  applyPlan(stale);
  assert.deepEqual(plan().writes, []);
});

test("源里删掉的文件，副本随之移除", async (t) => {
  const { source, plan } = fixture(t);
  applyPlan(plan());
  rmSync(join(source, "skills", "writing-for-agents", "SKILL-MECHANICS.md"));
  assert.deepEqual(plan().writes.map((item) => [item.path, item.kind]), [
    [".agents/skills/writing-for-agents/SKILL-MECHANICS.md", "delete"],
  ]);
});

test("副本被本仓改过：默认拒绝写入，--force 才接管", async (t) => {
  const { repo, plan } = fixture(t);
  applyPlan(plan());
  writeFileSync(join(repo, SKILL), `${read(join(repo, SKILL))}\n本仓手改。\n`);
  const refused = plan();
  assert.equal(refused.writes.length, 0);
  assert.match(refused.problems[0], /与锁文件记录不一致/);
  const forced = plan({ force: true });
  assert.deepEqual(forced.problems, []);
  assert.equal(forced.writes.find((item) => item.path === SKILL).kind, "takeover");
});

test("从没同步过、且与源不同的副本：默认拒绝，--force 才接管", async (t) => {
  const { source, repo, plan } = fixture(t);
  mkdirSync(join(repo, ".agents/skills/writing-for-agents"), { recursive: true });
  writeFileSync(join(repo, SKILL), "# 另一个版本\n");
  assert.match(plan().problems[0], /与源不同，且不在锁文件里/);
  const forced = plan({ force: true });
  assert.deepEqual(forced.problems, []);
  applyPlan(forced);
  assert.equal(read(join(repo, SKILL)), read(join(source, "skills", "writing-for-agents", "SKILL.md")));
});

test("受管目录里的手加文件：默认拒绝，--force 删除", async (t) => {
  const { repo, plan } = fixture(t);
  applyPlan(plan());
  const extra = join(repo, ".agents/skills/writing-for-agents/EXTRA.md");
  writeFileSync(extra, "手加\n");
  assert.match(plan().problems[0], /受管目录里的手加文件/);
  const forced = plan({ force: true });
  assert.deepEqual(forced.problems, []);
  applyPlan(forced);
  assert.equal(existsSync(extra), false);
});

test("workflow 按目标仓的默认分支渲染，npm script 与 workflow 的命令同源", async (t) => {
  const { repo, manifest, plan } = fixture(t, { branch: "main" });
  applyPlan(plan());
  const workflow = read(join(repo, ".github/workflows/verify-notes.yml"));
  assert.match(workflow, /branches:\n      - main\n/);
  assert.ok(!/\{\{(DEFAULT_BRANCH|VERIFY_COMMANDS)\}\}/.test(workflow), "模板占位符全部替换（${{ … }} 是 Actions 表达式，保留）");
  for (const entry of manifest.verifyCommands) assert.ok(workflow.includes(`npx tsx ${entry}`), entry);
  const expected = npmScriptValue(manifest);
  assert.ok(expected.endsWith("&& npx tsx scripts/verify-agents-sync.ts"));
  const pkg = JSON.parse(read(join(repo, "package.json")));
  assert.equal(pkg.scripts["verify-notes"], expected);
  assert.equal(pkg.scripts.build, "echo build");
});

test("守门脚本对锁文件的判断与引擎一致：一致通过，手改、手加、改规则块都失败", async (t) => {
  const { repo, plan } = fixture(t);
  applyPlan(plan());
  const guard = () => spawnSync("npx", ["tsx", "scripts/verify-agents-sync.ts"], { cwd: repo, encoding: "utf8" });
  const ok = guard();
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /^ok: \d+ file\(s\)/m);

  const tool = join(repo, TOOL);
  writeFileSync(tool, `${read(tool)}\n// 手改\n`);
  const edited = guard();
  assert.equal(edited.status, 1);
  assert.match(edited.stderr, /verify-agent-note-tree\.ts: differs from the lock file/);
  writeFileSync(tool, read(join(here, "tools", "verify-agent-note-tree.ts")));

  const extra = join(repo, ".agents/skills/writing-for-agents/EXTRA.md");
  writeFileSync(extra, "手加\n");
  assert.match(guard().stderr, /EXTRA\.md: not in the lock file/);
  rmSync(extra);

  const agents = join(repo, "AGENTS.md");
  writeFileSync(agents, read(agents).replace("## 写文档", "## 写文档（手改）"));
  assert.match(guard().stderr, /rule block differs from the lock file/);
});

test("哨兵不成对或行尾含 CR 时报错，不猜", async (t) => {
  const { repo, plan } = fixture(t);
  applyPlan(plan());
  const agents = join(repo, "AGENTS.md");
  writeFileSync(agents, read(agents).replace(BLOCK_END, ""));
  assert.throws(() => plan(), /哨兵不成对或重复/);
  writeFileSync(agents, `# demo\r\n\r\n${generatedBlock(here).replaceAll("\n", "\r\n")}`);
  assert.throws(() => plan(), /含 CR/);
});

test("命令行：退出码反映差异与错误；源不在 git 仓库里时不伪造 sourceCommit", async (t) => {
  const { dir, source, repo } = fixture(t);
  const cli = (args) => spawnSync(process.execPath, [join(source, "sync.mjs"), "--workspace", dir, "--only", REPO, ...args], { encoding: "utf8" });
  const before = cli(["--check"]);
  assert.equal(before.status, 1);
  assert.match(before.stdout, /规则块就地包上哨兵/);
  assert.equal(cli([]).status, 0);
  const after = cli(["--check"]);
  assert.equal(after.status, 0);
  assert.match(after.stdout, /全部目标仓与源一致/);
  assert.match(read(join(repo, LOCK_REL)), /"sourceCommit": null/);
  assert.equal(cli(["--only", "nope"]).status, 2);
  assert.equal(cli(["--wat"]).status, 2);
});
