/* 校則のある学校のデータを CSV にする。文書のリンクだけ DB から取り、ブラウザの中で作る。Excel で開けるよう UTF-8 の BOM を付ける。
 * 校則の本文は入れない。文書と掲載先の URL は、画面と同じく、許諾を得た都道府県だけ入れる */
import { listSchoolLinks } from "../api/schoolsController.ts";
import { DATA_ITEMS, eduText } from "./edu.js";
import { CHECKED_ON, RULE_ITEMS, findPrefName, revisedText } from "./model.js";
import { linkNote } from "./permission.js";

function cell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// links：学校マスターの id → 文書と掲載先の URL
function csvText(rows, links) {
  const head = ["都道府県", "学校コード", "学校名", "課程", "所在地", "文書の種類", "改訂日", "確認日", "読めた範囲", "値の作り方", "校則の文書", "掲載先"]
    .concat(RULE_ITEMS.map((item) => item.label), DATA_ITEMS.map((item) => item.label));
  const lines = rows.map((row) => {
    const note = linkNote(row.pref);
    const link = links.get(row.schoolId);
    return [
      findPrefName(row.pref), row.code, row.fullName, row.course, row.edu.A10 || row.edu.A04 || "",
      row.docTitle, revisedText(row), row.checkedOn, row.coverage, row.draft ? "AI の下書き（人の確認前）" : "AI の下書きを文書と照合（人がすべてを読み直してはいない）",
      note || (link.docUrl || "").split(";").filter(Boolean).join(" "), note || link.listUrl
    ].concat(RULE_ITEMS.map((item) => row.values[item.id]), DATA_ITEMS.map((item) => eduText(item.data, row)));
  });
  return "\ufeff" + [head].concat(lines).map((line) => line.map(cell).join(",")).join("\r\n") + "\r\n";
}

// 保存したら true。リンクを取っている間に取りやめたら（still が false）、保存しない
export async function csvSave(rows, name, still) {
  const wanted = rows.filter((row) => !linkNote(row.pref)).map((row) => row.schoolId);
  const links = new Map((await listSchoolLinks(wanted)).map((row) => [row.schoolId, row]));
  if (!still()) return false;
  const url = URL.createObjectURL(new Blob([csvText(rows, links)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `kosoku_${name}_${CHECKED_ON}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
