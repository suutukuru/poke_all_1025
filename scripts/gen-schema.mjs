#!/usr/bin/env node
// migrations/*.sql を Worker に埋め込むための src/worker/schema.generated.ts を作る。
// Worker は起動時にこれを使って、足りないテーブルを自動で作る（wrangler のマイグレーションコマンド不要）。
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const files = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
const list = files.map((name) => ({ name, sql: readFileSync(`migrations/${name}`, "utf8") }));
writeFileSync(
  "src/worker/schema.generated.ts",
  `// 自動生成：npm run gen:schema（migrations/*.sql から）。手で編集しない\nexport const MIGRATIONS: { name: string; sql: string }[] = ${JSON.stringify(list, null, 2)};\n`,
);
console.log(`${files.length}件のマイグレーションを埋め込みました`);
