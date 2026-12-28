// lint の指摘を増やさないための確認。直したら下の数を減らす。
import { execFileSync } from "node:child_process";

const MAX = { errors: 10, warnings: 3 };
let out;
try {
  out = execFileSync("npx", ["eslint", "-f", "json"], { encoding: "utf8", maxBuffer: 20_000_000 });
} catch (error) {
  out = error.stdout;
}
const files = JSON.parse(out);
const errors = files.reduce((n, f) => n + f.errorCount, 0);
const warnings = files.reduce((n, f) => n + f.warningCount, 0);
console.log(`lint: errors ${errors}/${MAX.errors}, warnings ${warnings}/${MAX.warnings}`);
if (errors > MAX.errors || warnings > MAX.warnings) {
  for (const f of files) for (const m of f.messages) console.log(`${f.filePath}:${m.line} ${m.ruleId}`);
  process.exit(1);
}
