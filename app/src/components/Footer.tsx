import { PREFS, SCHOOL_DATA } from "../lib/schoolData.ts";

// 誤りの連絡先
const ISSUES_URL = "https://github.com/akazuki0117-netizen/2026_UrbanDataChallenge/issues";

const HOKKAIDO = 1;
const CHIBA = 12;

// when：そのデータを出しているときだけ書く出典
const SOURCES: { href?: string; label: string; when?: () => boolean }[] = [
  { href: "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html", label: "千葉県の校則一覧" },
  { label: "千葉県教育委員会（教育便覧、学校名簿、通学区域、志願者確定数、地域協議会の基礎資料）を整理" },
  { href: "https://nlftp.mlit.go.jp/ksj/", label: "国土数値情報（行政区域データ）を加工" },
  { href: "https://msearch.gsi.go.jp/", label: "国土地理院（学校の位置）" },
  { href: "https://www.mext.go.jp/b_menu/toukei/mext_01087.html", label: "文部科学省 学校コード（2025年5月1日時点）を加工" },
  { href: "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-P29-2023.html", label: "国土数値情報（学校データ、2023年度）を加工", when: () => [...PREFS.keys()].some((pref) => pref !== CHIBA) },
  { href: "https://kitapath.hokkaido-c.ed.jp/", label: "北海道教育委員会 Kitapath（北海道立高校）", when: () => PREFS.has(HOKKAIDO) },
  { label: "生徒指導提要（2022年12月改訂）" },
  { label: "文部科学省の通知（2025年7月）" },
  { label: "千葉県議会での県教委の答弁（2025年11月）" },
  { label: "日本財団18歳意識調査（2024年3月）" }
];

// 読み込み中の画面でも使うので、model.ts は読み込まない（SCHOOL_DATA と PREFS は、読み込み中は空）
export default function Footer() {
  const prefs = new Set(SCHOOL_DATA.map((row) => row.pref)).size;
  const many = prefs > 1;
  return (
    <footer className="foot">
      <div className="foot-inner">
        <div className="foot-about">
          <p className="foot-logo">KOSOKU</p>
          <p>{many ? `${prefs}都道府県の公立高校` : "千葉県立高校（全日制）"}の校則を、同じ項目と同じ言葉にそろえて並べます。生徒数・入試・進路などの学校のデータも、同じ形で探して比べられます。{PREFS.has(HOKKAIDO) ? "分析の地図では、北海道立高校の学校のデータも見られます。" : ""}</p>
          <p>{many ? "千葉県の" : ""}値は、公開されている校則をもとにした AI の下書きを、文書と照らし合わせたものです。{many ? "ほかの県の値は、人が確認する前の AI の下書きです。" : ""}人がすべてを読み直してはいないので、正しくは各校の文書で確かめてください。反応の人数と割合は、見本の数に、押された反応を足したものです。</p>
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
          <a href="#/compare">並べる</a>
        </nav>
        <div className="foot-col">
          <p className="foot-h">出典</p>
          {SOURCES.filter((row) => !row.when || row.when()).map((row) => (row.href
            ? <a key={row.label} href={row.href} target="_blank" rel="noopener noreferrer">{row.label}</a>
            : <span key={row.label}>{row.label}</span>))}
        </div>
      </div>
    </footer>
  );
}
