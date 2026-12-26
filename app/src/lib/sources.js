/* 出典の画面（views/SourcesView.jsx）に出す資料。足すときは、合う分類の sources に1行足す（番号は上から自動で付く）。
 * pref のある行は教育委員会のページ。許諾を得た県だけリンクにする（lib/permission.js） */
import { LIST_URL } from "./model.js";

export const SOURCE_GROUPS = [
  { title: "校則", sources: [
    { pref: 12, href: LIST_URL, label: "千葉県の校則一覧" },
    { label: "千葉以外：各校が公開している校則の文書（学校の画面に掲載先）" }
  ] },
  { title: "学校の基本情報", sources: [
    { label: "千葉県教育委員会（教育便覧、学校名簿、通学区域、志願者確定数、地域協議会の基礎資料）を整理" },
    { pref: 1, href: "https://kitapath.hokkaido-c.ed.jp/", label: "北海道教育委員会 Kitapath（北海道立高校）" },
    { href: "https://www.mext.go.jp/b_menu/toukei/mext_01087.html", label: "文部科学省 学校コード（2025年5月1日時点）を加工" }
  ] },
  { title: "地図と学校の位置", sources: [
    { href: "https://nlftp.mlit.go.jp/ksj/", label: "国土数値情報（行政区域データ）を加工" },
    { href: "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html", label: "国土数値情報（学校データ、2023年度）を加工" },
    { href: "https://msearch.gsi.go.jp/", label: "国土地理院（学校の位置）" }
  ] },
  { title: "校則の見直しに関する資料", sources: [
    { label: "生徒指導提要（2022年12月改訂）" },
    { label: "文部科学省の通知（2025年7月）" },
    { label: "千葉県議会での県教委の答弁（2025年11月）" },
    { label: "日本財団18歳意識調査（2024年3月）" }
  ] }
];
