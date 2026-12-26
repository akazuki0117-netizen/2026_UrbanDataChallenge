import { LIST_URL } from "../lib/model.js";
import { linkNote } from "../lib/permission.js";
const SOURCES = [
  { pref: 12, href: LIST_URL, label: "千葉県の校則一覧" },
  { label: "千葉県以外の校則：各校の公開文書（掲載先は学校詳細ページを参照）" },
  { label: "千葉県教育委員会の公表資料（教育便覧、学校名簿、通学区域、志願者確定数、地域協議会の基礎資料）を整理" },
  { label: "千葉県・北海道以外の学校の基本情報：各都道府県の教育委員会などが公表した数値を整理（出典は学校詳細ページを参照）" },
  { href: "https://nlftp.mlit.go.jp/ksj/", label: "国土数値情報（行政区域データ）を加工" },
  { href: "https://msearch.gsi.go.jp/", label: "国土地理院（学校の位置）" },
  { href: "https://www.mext.go.jp/b_menu/toukei/mext_01087.html", label: "文部科学省 学校コード（2025年5月1日時点）を加工" },
  { href: "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html", label: "国土数値情報（学校データ、2023年度）を加工" },
  { pref: 1, href: "https://kitapath.hokkaido-c.ed.jp/", label: "北海道教育委員会 Kitapath（北海道立高校）" },
  { label: "生徒指導提要（2022年12月改訂）" },
  { label: "文部科学省の通知（2025年7月）" },
  { label: "千葉県議会での県教委の答弁（2025年11月）" },
  { label: "日本財団18歳意識調査（2024年3月）" }
];

export default function Sources() {
  return <ul>{SOURCES.map((row) => {
    const note = row.pref ? linkNote(row.pref) : "";
    return <li key={row.label}>{row.href && !note
      ? <a href={row.href} target="_blank" rel="noopener noreferrer">{row.label}</a>
      : <span>{row.label}{note ? `（リンクは${note}）` : ""}</span>}</li>;
  })}</ul>;
}
