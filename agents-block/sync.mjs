#!/usr/bin/env node
/**
 * agents-block 同步引擎：把本目录里的权威源分发到各目标仓，写锁文件，并复核副本。
 *
 *   node agents-block/sync.mjs                    同步 manifest.json 里的全部目标仓
 *   node agents-block/sync.mjs --check            只报告；有任何差异时退出码 1
 *   node agents-block/sync.mjs --only a,b         只处理列出的仓
 *   node agents-block/sync.mjs --workspace <dir>  目标仓所在目录（默认：portfolio 的上级目录）
 *   node agents-block/sync.mjs --force            接管不在锁文件里的分歧副本，删除受管目录里的手加文件
 *
 * 退出码：0 全部一致或同步完成；1 有差异或有目标被拒绝；2 用法或环境错误。
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SOURCE = "holtwood-systems/portfolio/agents-block";
export const LOCK_REL = ".agents/agents-block.lock.json";
export const BLOCK_BEGIN = `<!-- BEGIN agents-block: ${SOURCE}/block.md -->`;
export const BLOCK_END = `<!-- END agents-block: ${SOURCE}/block.md -->`;

export const here = dirname(fileURLToPath(import.meta.url));
const posix = (path) => path.split("\\").join("/");
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class UsageError extends Error {}

const HELP = `用法：node agents-block/sync.mjs [--check] [--force] [--allow-dirty] [--only a,b] [--workspace <dir>]

  --check             只报告差异，不写盘
  --force             接管不在锁文件里的分歧副本；删除受管目录里不在源里的文件
  --allow-dirty       源目录有未提交改动时也同步（锁文件不记录 sourceCommit）
  --only a,b          只处理列出的目标仓
  --workspace <dir>   目标仓所在目录，默认是 portfolio 的上级目录`;

function git(dir, args) {
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else if (entry.isFile()) out.push(posix(relative(base, full)));
  }
  return out.sort();
}

function write(dst, from, content) {
  mkdirSync(dirname(dst), { recursive: true });
  writeFileSync(dst, content ?? readFileSync(from));
  if (statSync(from).mode & 0o111) chmodSync(dst, 0o755);
}

const sorted = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b, "en")));
const matchPattern = (pattern, rel) => {
  const re = new RegExp(`^${pattern.split("*").map(escapeRe).join(".*")}$`);
  return pattern.includes("/") ? re.test(rel) : !rel.includes("/") && re.test(rel);
};

function defaultBranch(dir) {
  try {
    return git(dir, ["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]).replace(/^origin\//, "");
  } catch {
    throw new Error(`无法确定默认分支（${dir} 没有 refs/remotes/origin/HEAD）；在该仓运行 git remote set-head origin -a`);
  }
}

function sourceCommit(sourceDir, allowDirty) {
  const repo = resolve(sourceDir, "..");
  let top;
  try {
    top = git(repo, ["rev-parse", "--show-toplevel"]);
  } catch {
    return null;
  }
  const folder = posix(relative(top, sourceDir));
  if (!allowDirty && git(repo, ["status", "--porcelain", "--", folder]) !== "") {
    throw new UsageError(`${folder}/ 有未提交改动：先提交源再同步，锁文件才能记下 sourceCommit（--allow-dirty 可跳过）`);
  }
  return git(repo, ["rev-parse", "--short", "HEAD"]);
}

export function loadManifest(sourceDir = here) {
  return JSON.parse(readFileSync(join(sourceDir, "manifest.json"), "utf8"));
}

export function blockBody(sourceDir) {
  const body = readFileSync(join(sourceDir, "block.md"), "utf8");
  if (body.includes("\r")) throw new Error("block.md 含 CR；规则块统一用 LF");
  return body.endsWith("\n") ? body : `${body}\n`;
}

export const generatedBlock = (sourceDir) => `${BLOCK_BEGIN}\n${blockBody(sourceDir)}${BLOCK_END}\n`;
export const tsxCommand = (entry) => `npx tsx ${entry}`;
export const npmScriptValue = (manifest) => manifest.verifyCommands.map(tsxCommand).join(" && ");

export function renderTemplate(text, manifest, defaultBranch) {
  const commands = manifest.verifyCommands.map(tsxCommand).join("\n          ");
  return text.replaceAll("{{DEFAULT_BRANCH}}", defaultBranch).replaceAll("{{VERIFY_COMMANDS}}", commands);
}

/** 规则块落进 AGENTS.md：已有哨兵则整段替换；没有哨兵但已有同文的手抄段则就地包上哨兵；否则追加到末尾。 */
export function planBlock(text, sourceDir) {
  if (text.includes("\r")) throw new Error("AGENTS.md 含 CR；先统一行尾再同步");
  const generated = generatedBlock(sourceDir);
  const begin = text.indexOf(BLOCK_BEGIN);
  const end = text.indexOf(BLOCK_END);
  if (begin !== -1 && end > begin && text.indexOf(BLOCK_BEGIN, begin + 1) === -1 && text.indexOf(BLOCK_END, end + 1) === -1) {
    const stop = end + BLOCK_END.length;
    const next = `${text.slice(0, begin)}${generated}${text.slice(text[stop] === "\n" ? stop + 1 : stop)}`;
    return { next, mode: next === text ? "same" : "replace" };
  }
  if (begin !== -1 || end !== -1) throw new Error("AGENTS.md 的规则块哨兵不成对或重复");
  const body = blockBody(sourceDir);
  const at = text.indexOf(body);
  if (at !== -1) return { next: `${text.slice(0, at)}${generated}${text.slice(at + body.length)}`, mode: "adopt" };
  const separator = text === "" || text.endsWith("\n\n") ? "" : text.endsWith("\n") ? "\n" : "\n\n";
  return { next: `${text}${separator}${generated}`, mode: "append" };
}

/** 就地替换 package.json 里的一条 npm script，其余字节不动；键不存在时才重新序列化整个文件。 */
export function setNpmScript(text, name, value) {
  const entry = new RegExp(`("${escapeRe(name)}"\\s*:\\s*)"(?:[^"\\\\]|\\\\.)*"`);
  const literal = JSON.stringify(value);
  if (entry.test(text)) return text.replace(entry, (_match, prefix) => `${prefix}${literal}`);
  const pkg = JSON.parse(text);
  pkg.scripts = { ...pkg.scripts, [name]: value };
  return `${JSON.stringify(pkg, null, 2)}\n`;
}

const KIND_LABEL = {
  add: "缺失，补上副本",
  update: "落后于源，覆盖",
  takeover: "不在锁文件里的分歧副本，接管",
  delete: "源里已没有，移除",
  adopt: "规则块就地包上哨兵",
  append: "规则块追加到末尾",
  replace: "规则块落后于源，覆盖",
};

export function planTarget({ repo, dir, manifest, sourceDir, force = false }) {
  if (!existsSync(join(dir, ".git"))) throw new Error(`${dir} 不是 git 仓库`);
  const branch = defaultBranch(dir);
  const oldLockPath = join(dir, LOCK_REL);
  const oldLock = existsSync(oldLockPath) ? JSON.parse(readFileSync(oldLockPath, "utf8")) : { files: {} };
  const writes = [];
  const problems = [];
  const lock = { source: SOURCE, block: { path: "", sha256: "" }, managedDirs: [], npmScripts: {}, files: {} };

  const planFile = (path, from, content) => {
    const dst = join(dir, path);
    lock.files[path] = sha256(content ?? readFileSync(from));
    if (!existsSync(dst)) {
      writes.push({ path, kind: "add", apply: () => write(dst, from, content) });
      return;
    }
    const current = sha256(readFileSync(dst));
    if (current === lock.files[path]) return;
    const locked = oldLock.files[path];
    if (locked === current) writes.push({ path, kind: "update", apply: () => write(dst, from, content) });
    else if (force) writes.push({ path, kind: "takeover", apply: () => write(dst, from, content) });
    else if (locked === undefined) problems.push(`${path} 与源不同，且不在锁文件里`);
    else problems.push(`${path} 与锁文件记录不一致（本仓改过？）`);
  };

  for (const asset of manifest.assets) {
    if (asset.kind === "block") {
      lock.block = { path: asset.to, sha256: sha256(generatedBlock(sourceDir)) };
      const file = join(dir, asset.to);
      if (!existsSync(file)) {
        problems.push(`${asset.to} 不存在`);
        continue;
      }
      const plan = planBlock(readFileSync(file, "utf8"), sourceDir);
      if (plan.mode !== "same") writes.push({ path: asset.to, kind: plan.mode, apply: () => writeFileSync(file, plan.next) });
      continue;
    }
    if (asset.kind === "npm-script") {
      const file = join(dir, "package.json");
      lock.npmScripts[asset.name] = npmScriptValue(manifest);
      if (!existsSync(file)) {
        problems.push(`package.json 不存在，写不了 npm script "${asset.name}"`);
        continue;
      }
      const before = readFileSync(file, "utf8");
      const after = setNpmScript(before, asset.name, lock.npmScripts[asset.name]);
      if (after !== before) {
        writes.push({ path: "package.json", kind: "update", detail: `npm script "${asset.name}"`, apply: () => writeFileSync(file, after) });
      }
      continue;
    }
    const fullyManaged = asset.kind === "dir" && !asset.include;
    if (fullyManaged) lock.managedDirs.push(asset.to);
    const from = join(sourceDir, asset.from);
    const files = asset.kind === "file"
      ? [{ rel: asset.to, from, content: renderTemplate(readFileSync(from, "utf8"), manifest, branch) }]
      : walk(from)
          .filter((rel) => !asset.include || asset.include.some((pattern) => matchPattern(pattern, rel)))
          .map((rel) => ({ rel: posix(join(asset.to, rel)), from: join(from, rel) }));
    for (const file of files) planFile(file.rel, file.from, file.content);
    if (fullyManaged && existsSync(join(dir, asset.to))) {
      const sourced = new Set(files.map((file) => file.rel));
      for (const rel of walk(join(dir, asset.to))) {
        const path = posix(join(asset.to, rel));
        if (sourced.has(path)) continue;
        if (oldLock.files[path] !== undefined || force) {
          writes.push({ path, kind: "delete", apply: () => rmSync(join(dir, path), { force: true }) });
        } else {
          problems.push(`${path} 是受管目录里的手加文件`);
        }
      }
    }
  }

  // 上一版锁文件里登记、源里已经没有的文件（受管目录里的已在上面规划过，这里去重）
  const planned = new Set(writes.map((item) => item.path));
  for (const path of Object.keys(oldLock.files)) {
    if (lock.files[path] === undefined && !planned.has(path) && existsSync(join(dir, path))) {
      writes.push({ path, kind: "delete", apply: () => rmSync(join(dir, path), { force: true }) });
    }
  }
  return { repo, dir, branch, writes, problems, lock };
}

export function applyPlan(plan, sourceCommit = null) {
  for (const item of plan.writes) item.apply();
  const lock = {
    source: plan.lock.source,
    sourceCommit,
    block: plan.lock.block,
    managedDirs: [...plan.lock.managedDirs].sort(),
    npmScripts: sorted(plan.lock.npmScripts),
    files: sorted(plan.lock.files),
  };
  const path = join(plan.dir, LOCK_REL);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(lock, null, 2)}\n`);
}

function parseArgs(argv) {
  const options = { check: false, force: false, allowDirty: false, only: null, workspace: resolve(here, "..", ".."), help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check") options.check = true;
    else if (arg === "--force") options.force = true;
    else if (arg === "--allow-dirty") options.allowDirty = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--workspace" || arg === "--only") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) throw new UsageError(`${arg} 缺少参数`);
      i += 1;
      if (arg === "--workspace") options.workspace = resolve(value);
      else options.only = new Set(value.split(",").map((name) => name.trim()).filter(Boolean));
    } else {
      throw new UsageError(`未知参数：${arg}`);
    }
  }
  return options;
}

export function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(`${error.message}\n\n${HELP}`);
    return 2;
  }
  if (options.help) {
    console.log(HELP);
    return 0;
  }
  const manifest = loadManifest(here);
  for (const name of options.only ?? []) {
    if (!manifest.targets.includes(name)) {
      console.error(`manifest.json 的 targets 里没有 ${name}`);
      return 2;
    }
  }
  let commit = null;
  if (!options.check) {
    try {
      commit = sourceCommit(here, options.allowDirty);
    } catch (error) {
      console.error(error.message);
      return 2;
    }
  }
  const targets = manifest.targets.filter((name) => !options.only || options.only.has(name));
  console.log(`agents-block ${options.check ? "复核" : "同步"}：${targets.length} 个目标仓（workspace: ${options.workspace}）`);
  let failed = 0;
  for (const repo of targets) {
    const dir = join(options.workspace, repo);
    let plan;
    try {
      plan = planTarget({ repo, dir, manifest, sourceDir: here, force: options.force });
    } catch (error) {
      failed += 1;
      console.error(`  ✗ ${repo}：${error.message}`);
      continue;
    }
    const notes = plan.writes.map((item) => `      · ${item.path}${item.detail ? `（${item.detail}）` : ""}：${KIND_LABEL[item.kind]}`);
    const issues = plan.problems.map((problem) => `      · ${problem}`);
    if (options.check) {
      if (plan.writes.length === 0 && plan.problems.length === 0) {
        console.log(`  ✓ ${repo}`);
        continue;
      }
      failed += 1;
      console.log(`  ✗ ${repo}：${plan.writes.length + plan.problems.length} 处差异\n${[...notes, ...issues].join("\n")}`);
      continue;
    }
    if (plan.problems.length > 0) {
      failed += 1;
      console.log(`  ✗ ${repo}：${plan.problems.length} 处需要确认，未写入（确认后加 --force）\n${issues.join("\n")}`);
      continue;
    }
    applyPlan(plan, commit);
    console.log(plan.writes.length === 0 ? `  ✓ ${repo}：已是最新` : `  ✓ ${repo}：已同步 ${plan.writes.length} 处\n${notes.join("\n")}`);
  }
  console.log(failed === 0 ? "全部目标仓与源一致。" : `${failed} 个目标仓${options.check ? "有差异" : "未完成"}。`);
  return failed === 0 ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
