/* 校則のある学校のデータを CSV にする。ブラウザの中で作り、どこにも送らない。Excel で開けるよう UTF-8 の BOM を付ける。
 * 校則の本文は入れない。文書と掲載先の URL は、画面と同じく、許諾を得た都道府県だけ入れる */
import { DATA_ITEMS, eduHas, eduMarks, eduSource, eduText } from "./edu.js";
import { CHECKED_ON, RULE_ITEMS, findPrefName, revisedText } from "./model.js";
import { linkNote } from "./permission.js";

function cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// 学校の基本情報は、時点と数え方が県で違う。数値だけを抜き出して比べないよう、注記と出典を付ける
function eduNotes(row) {
  const items = DATA_ITEMS.filter((item) => eduHas(item.data, row));
  const marks = items.map((item) => [item.label, eduMarks(item.data, row).join("・")]).filter(([, mark]) => mark);
  return [marks.map((pair) => pair.join("：")).join("／"), [...new Set(items.map((item) => eduSource(item.data, row.pref)).filter(Boolean))].join("／")];
}

export function csvText(rows) {
  const head = ["都道府県", "学校コード", "学校名", "課程", "所在地", "文書の種類", "改訂日", "確認日", "読めた範囲", "値の作り方", "校則の文書", "掲載先"]
    .concat(RULE_ITEMS.map((item) => item.label), DATA_ITEMS.map((item) => item.label), ["基本情報の時点・範囲", "基本情報の出典"]);
  const lines = rows.map((row) => {
    const note = linkNote(row.pref);
    return [
      findPrefName(row.pref), row.code, row.fullName, row.course, row.edu.A10 || row.edu.A04 || "",
      row.docTitle, revisedText(row), row.checkedOn, row.coverage, row.draft ? "人の確認前" : "文書と照合（人がすべてを読み直してはいない）",
      note || row.docUrls.join(" "), note || row.listUrl
    ].concat(RULE_ITEMS.map((item) => row.values[item.id]), DATA_ITEMS.map((item) => eduText(item.data, row)), eduNotes(row));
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
