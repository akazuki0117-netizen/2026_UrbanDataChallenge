/* 学校のデータを CSV にする。ブラウザの中で作り、どこにも送らない。Excel で開けるよう UTF-8 の BOM を付ける。
 * 校則の本文は入れない。文書と掲載先の URL は、画面と同じく、許諾を得た都道府県だけ入れる */
import { DATA_ITEMS, eduText } from "./edu.js";
import { CHECKED_ON, NO_RULE, RULE_ITEMS, findPrefName, revisedText } from "./model.js";
import { linkNote } from "./permission.js";

function cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvText(rows) {
  const head = ["都道府県", "学校コード", "学校名", "課程", "所在地", "文書の種類", "改訂日", "確認日", "読めた範囲", "値の作り方", "校則の文書", "掲載先"]
    .concat(RULE_ITEMS.map((item) => item.label), DATA_ITEMS.map((item) => item.label));
  const lines = rows.map((row) => {
    const note = linkNote(row.pref);
    const about = [findPrefName(row.pref), row.code, row.fullName, row.course, row.edu.A10 || row.edu.A04 || ""];
    const data = DATA_ITEMS.map((item) => eduText(item.data, row));
    // 校則の無い学校（並べるから）：文書の列と校則の列は、すべて「掲載なし」
    if (row.plain) return about.concat(Array(7).fill(NO_RULE), RULE_ITEMS.map(() => NO_RULE), data);
    return about.concat([
      row.docTitle, revisedText(row), row.checkedOn, row.coverage, row.draft ? "人の確認前" : "文書と照合（人がすべてを読み直してはいない）",
      note || row.docUrls.join(" "), note || row.listUrl
    ], RULE_ITEMS.map((item) => row.values[item.id]), data);
  });
  return "\ufeff" + [head].concat(lines).map((line) => line.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function csvSave(rows, name) {
  const url = URL.createObjectURL(new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `kosoku_${name}_${CHECKED_ON}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
