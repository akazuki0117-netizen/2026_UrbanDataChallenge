// idea/kosoku/mock6 のデータ（build_national.py が作る JS）を、ES モジュールにして src/data/ へ写す。
// 中身は手で直さない。元のデータを作り直したら `npm run import-mock` をもう一度動かす
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, "../../idea/kosoku/mock6");
const to = join(here, "../src/data");

const FILES = {
  "geo.js": ["GEO_PREFS"],
  "cities.js": ["GEO_CITIES", "GEO_AREAS"],
  "national.js": ["LEDGER_DATE", "LEDGER"]
};
// 写さないもの。北海道の学校のデータは DB から取る（migrations/ の insert_hokkaido_hs_edu_2026）
const DROP = { "national.js": [/^\/\/ 北海道：.*\r?\n/m, /^const HOKKAIDO_DATA = \[\r?\n[\s\S]*?^\];\r?\n?/m] };

for (const [name, names] of Object.entries(FILES)) {
  let text = readFileSync(join(from, name), "utf8");
  (DROP[name] || []).forEach((part) => {
    if (!part.test(text)) throw new Error(`${name} に、除く部分（${part}）がありません`);
    text = text.replace(part, "");
  });
  names.forEach((id) => {
    if (!new RegExp(`^const ${id} =`, "m").test(text)) throw new Error(`${name} に ${id} がありません`);
  });
  const head = `// idea/kosoku/mock6/${name} を scripts/import-mock-data.mjs が写したもの。手で直さない\n`;
  writeFileSync(join(to, name), head + text.trimEnd() + `\n\nexport { ${names.join(", ")} };\n`);
  console.log(`${name} → src/data/${name}`);
}
