// 指示ファイルが読み込まれる量を文字数で比べる(APIは呼ばない)
// 使い方: node scripts/context-size.mjs [比較元のgit参照]   例: node scripts/context-size.mjs origin/main
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e8 });
const body = (s) => s.replace(/^---\n[\s\S]*?\n---\n/, "");
const description = (s) => s.match(/^description:\s*(.*)$/m)?.[1] ?? "";

function measure(files, read) {
  const has = (p) => (files.includes(p) ? read(p) : "");
  const skills = files.filter((f) => /^\.claude\/skills\/.+\/SKILL\.md$/.test(f));
  const always = has("CLAUDE.md").length + skills.reduce((n, f) => n + description(read(f)).length, 0);
  const task = (...p) => always + p.reduce((n, f) => n + body(has(f)).length, 0);
  return {
    "毎回読み込む": always,
    "記事の作業": task(".claude/skills/article-writing/SKILL.md", ".claude/rules/articles.md", "docs/article_rules.md"),
    "開発の作業": task(".claude/skills/dev-workflow/SKILL.md", ".claude/rules/db-security.md"),
    "検査の作業": task(".claude/skills/site-audit/SKILL.md"),
  };
}

const now = measure(git("ls-files", "-co", "--exclude-standard").split("\n"), (p) => readFileSync(p, "utf8"));
const ref = process.argv[2];
const before = ref && measure(git("ls-tree", "-r", "--name-only", ref).split("\n"), (p) => git("show", `${ref}:${p}`));
console.table(before ? Object.fromEntries(Object.keys(now).map((k) => [k, { 前: before[k], 後: now[k] }])) : now);
