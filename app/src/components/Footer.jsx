import { useStore } from "../store.jsx";
import { LIST_URL } from "../lib/model.js";
import { linkNote } from "../lib/permission.js";
import ContactLink from "./ContactLink.jsx";
import Wordmark from "./Wordmark.jsx";

// pref のある行は教育委員会のページ。許諾を得た県だけリンクにする
const SOURCES = [
  { pref: 12, href: LIST_URL, label: "千葉県の校則一覧" },
  { label: "千葉以外：各校が公開している校則の文書（学校の画面に掲載先）" },
  { label: "千葉県教育委員会（教育便覧、学校名簿、通学区域、志願者確定数、地域協議会の基礎資料）を整理" },
  { label: "千葉・北海道以外の学校の基本情報：各都道府県教育委員会などの公表値を整理（学校の画面に出典）" },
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

export default function Footer() {
  const { route } = useStore();
  return (
    <footer className="foot">
      <div className="foot-inner">
        <div className="foot-about">
          <p className="foot-logo"><Wordmark /></p>
          <p>本サイトのデータは、各校などの公開文書をもとに整理していますが、一部に自動処理等を含むため、すべての項目を目視で確認できてはいません。正確な条件や理由は、各校の文書をご確認ください。</p>
          <p>記載内容は公開文書に基づくものであり、実際の運用と異なる場合があります。本サイトは各校の校則を比較・可視化するためのもので、良し悪しを評価する目的ではありません。</p>
          <p>
            <strong>誤りを見つけたら：</strong>
            <ContactLink />
          </p>
        </div>
        <nav className="foot-col" aria-label="フッターの画面一覧">
          <p className="foot-h">画面</p>
          <a href="#/">トップ</a>
          <a href="#/find">学校検索</a>
          <a href="#/analysis">校則データで分析</a>
          <a href="#/items">学校データ一覧</a>
          <a href="#/data">データダウンロード</a>
          <a href="#/compare">学校比較</a>
          <a href="#/privacy">プライバシーポリシー</a>
          <a href="#/disclaimer">免責事項</a>
          <a href="#/sitemap" aria-current={route.view === "sitemap" ? "page" : undefined}>サイトマップ</a>
        </nav>
        <div className="foot-col">
          <p className="foot-h">出典</p>
          {SOURCES.map((row) => {
            const note = row.pref ? linkNote(row.pref) : "";
            return row.href && !note
              ? <a key={row.label} href={row.href} target="_blank" rel="noopener noreferrer">{row.label}</a>
              : <span key={row.label}>{row.label}{note ? `（リンクは${note}）` : ""}</span>;
          })}
        </div>
      </div>
    </footer>
  );
}
