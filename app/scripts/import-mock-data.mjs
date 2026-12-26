// idea/kosoku/mock6 のデータ（build_national.py・build_schools.py が作る JS）を、ES モジュールにして src/data/ へ写す。
// 写すのは、地図を描くための形と名前だけ。学校と校則は DB から取るので、写さない。
// 中身は手で直さない。元のデータを作り直したら `npm run import-mock` をもう一度動かす
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, "../../idea/kosoku/mock6");
const to = join(here, "../src/data");

const FILES = {
  "geo.js": ["GEO_PREFS"],
  "cities.js": ["GEO_CITIES", "GEO_AREAS"]
};

for (const [name, names] of Object.entries(FILES)) {
  const text = readFileSync(join(from, name), "utf8");
  names.forEach((id) => {
    if (!new RegExp(`^const ${id} =`, "m").test(text)) throw new Error(`${name} に ${id} がありません`);
  });
  const head = `// idea/kosoku/mock6/${name} を scripts/import-mock-data.mjs が写したもの。手で直さない\n`;
  writeFileSync(join(to, name), head + text.trimEnd() + `\n\nexport { ${names.join(", ")} };\n`);
  console.log(`${name} → src/data/${name}`);
}
