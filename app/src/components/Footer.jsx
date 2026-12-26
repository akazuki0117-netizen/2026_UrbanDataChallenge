import { LIST_URL, RULE_SCOPE } from "../lib/model.js";
import { linkNote } from "../lib/permission.js";

// 誤りの連絡先
const ISSUES_URL = "https://github.com/akazuki0117-netizen/2026_UrbanDataChallenge/issues";

// pref のある行は教育委員会のページ。許諾を得た県だけリンクにする
const SOURCES = [
  { pref: 12, href: LIST_URL, label: "千葉県の校則一覧" },
  { label: "千葉以外：各校が公開している校則の文書（学校の画面に掲載先）" },
  { label: "千葉県教育委員会（教育便覧、学校名簿、通学区域、志願者確定数、地域協議会の基礎資料）を整理" },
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
  return (
    <footer className="foot">
      <div className="foot-inner">
        <div className="foot-about">
          <p className="foot-logo">KOSOKU</p>
          <p>{RULE_SCOPE}の校則を、同じ項目と同じ言葉にそろえて並べます。千葉県立高校は、生徒数・入試・進路などの学校のデータも、同じ形で探して比べられます。トップでは全国の高校を探せます。分析の地図では、全国の高校の数と種類、北海道立高校の学校のデータも見られます。</p>
          <p>値は、公開されている校則をもとにした AI の下書きです。千葉県の分は文書と照らし合わせていますが、人がすべてを読み直してはいません。条件や理由は、各校の文書で確かめてください。文書の記載なので、実際の運用とは違う場合があります。学校の良し悪しを評価するものではありません。</p>
          <p>
            <strong>誤りを見つけたら：</strong>
            <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">GitHub の Issue で知らせる</a>
            。学校名と項目名を書いてください（GitHub のアカウントが必要です）。だれでも読める場所なので、名前や連絡先は書かないでください。
          </p>
        </div>
        <nav className="foot-col" aria-label="画面">
          <p className="foot-h">画面</p>
          <a href="#/">トップ</a>
          <a href="#/analysis">分析</a>
          <a href="#/items">項目</a>
          <a href="#/data">データ</a>
          <a href="#/compare">並べる</a>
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
