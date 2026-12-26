// idea/kosoku/mock6 のデータ（build_national.py が作る JS）を、型を付けた ES モジュールにして src/data/ へ写す。
// 中身は手で直さない。元のデータを作り直したら `npm run import-mock` をもう一度動かす
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, "../../idea/kosoku/mock6");
const to = join(here, "../src/data");

// 元のファイルごとに、写す定数と、その型（src/types.ts。文字列は型を書かない）
const FILES: Record<string, Record<string, string>> = {
  geo: { GEO_PREFS: "GeoPref[]" },
  cities: { GEO_CITIES: "GeoCity[]", GEO_AREAS: "GeoArea[]" },
  national: { LEDGER_DATE: "", LEDGER: "LedgerRecord[]" }
};
// 写さないもの。北海道の学校のデータは DB から取る（migrations/ の insert_hokkaido_hs_edu_2026）
const DROP: Record<string, RegExp[]> = {
  national: [/^\/\/ 北海道：.*\r?\n/m, /^const HOKKAIDO_DATA = \[\r?\n[\s\S]*?^\];\r?\n?/m]
};

for (const [name, constants] of Object.entries(FILES)) {
  let text = readFileSync(join(from, `${name}.js`), "utf8");
  for (const part of DROP[name] || []) {
    if (!part.test(text)) throw new Error(`${name}.js に、除く部分（${part}）がありません`);
    text = text.replace(part, "");
  }
  for (const [id, type] of Object.entries(constants)) {
    const head = new RegExp(`^const ${id} =`, "m");
    if (!head.test(text)) throw new Error(`${name}.js に ${id} がありません`);
    if (type) text = text.replace(head, `const ${id}: ${type} =`);
  }
  const types = Object.values(constants).filter(Boolean).map((type) => type.replace("[]", ""));
  const head = `// idea/kosoku/mock6/${name}.js を scripts/import-mock-data.ts が写したもの。手で直さない\n`
    + `import type { ${types.join(", ")} } from "../types.ts";\n\n`;
  writeFileSync(join(to, `${name}.ts`), head + text.trimEnd() + `\n\nexport { ${Object.keys(constants).join(", ")} };\n`);
  console.log(`${name}.js → src/data/${name}.ts`);
}
