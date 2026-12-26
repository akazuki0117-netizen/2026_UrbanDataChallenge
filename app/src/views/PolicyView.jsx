/* プライバシーポリシーと免責事項。文面だけの画面。
 * プライバシーポリシーは、いまの作り（入力や反応を外へ送らない、アクセス解析なし）に合わせて書いている。
 * 反応を集めるサーバー・アクセス解析・問い合わせフォームなどを足すときは、公開の前にここも直し、UPDATED を変える */
import { useEffect } from "react";
import SiteIntro from "../components/SiteIntro.jsx";
import Sources from "../components/Sources.jsx";
import { Crumbs, PageHead } from "../components/common.jsx";
import ContactLink from "../components/ContactLink.jsx";
import { trailHome } from "../lib/route.js";

const UPDATED = "2026年12月26日";

const PRIVACY = {
  title: "プライバシーポリシー",
  path: "privacy",
  sections: [
    { title: "個人情報の収集", body: [
      "当サイトには会員登録やログインの機能がなく、サイト上で氏名、メールアドレス、電話番号などの入力を求めることはありません。お問い合わせフォームでの情報の取り扱いについては、下記の「連絡先」をご覧ください。"
    ] },
    { title: "ブラウザに保存する情報", body: [
      "利用時の設定や操作内容を保持するため、以下の情報をお使いのブラウザに保存します。これらの情報を外部に送信することはありません。"
    ], list: [
      "比較する学校の一覧と校則への反応（「このままでいい」「見直したい」）は、選択を解除するまでローカルストレージに保存します。",
      "「質問する」のやりとりや開閉状態、学校詳細を開く前の画面の情報は、タブを閉じるまでセッションストレージに保存します。"
    ], after: ["保存した情報は、ブラウザの設定から当サイトのデータを削除すると消去できます。"] },
    { title: "検索や質問の内容", body: [
      "学校の検索、質問への回答、CSV ファイルの作成は、お使いのブラウザ内で処理します。その際、入力内容を外部に送信することはありません。",
      "検索条件や入力した学校名は、検索結果ページの URL に含まれます。URL を共有すると、それらの情報も共有先に伝わります。"
    ] },
    { title: "Cookie とアクセス解析", body: [
      "当サイトでは、Cookie、アクセス解析サービス、広告を利用していません。"
    ] },
    { title: "通信の記録", body: [
      "当サイトは、Amazon Web Services の AWS Amplify で公開しています。ページの表示に伴う通信により、IP アドレス、アクセス日時、ブラウザの種類などがサーバーに記録される場合があります。制作チームは、これらの記録を個人の特定を目的として利用しません。"
    ] },
    { title: "外部サイト", body: [
      "リンク先の学校、教育委員会、Google などの外部サイトにおける情報の取り扱いは、各サイトの方針に従います。"
    ] },
    { title: "プライバシーポリシーの変更", body: [
      "機能の追加などに伴い、本ポリシーを変更する場合があります。変更後の内容は、当ページに掲載した時点から適用します。"
    ] },
    { title: "連絡先", body: [
      <>本ポリシーに関するお問い合わせは、<ContactLink />で受け付けます。フォームには Google フォームを使用しており、送信内容は Google のサーバーに保存され、制作チームが確認します。</>,
      "フォームに氏名の入力欄はありません。返信をご希望の場合は、任意でメールアドレスをご記入いただけます。ご記入いただいたメールアドレスは、お問い合わせへの返信にのみ使用します。"
    ] }
  ]
};

const DISCLAIMER = {
  title: "免責事項",
  sections: [
    { title: "掲載情報の正確性と更新", body: [
      "当サイトのデータは、各校などが公開する文書に基づいて整理しており、一部に自動処理を用いています。校則の改訂などにより、掲載情報が最新の内容と異なる場合があります。最新の校則や正確な適用条件、経緯については、各校の文書をご覧いただくか、学校へ直接ご確認ください。"
    ] },
    { title: "文書の記載と実際の運用", body: [
      "校則の掲載情報は、公開文書から読み取れた内容に限られます。「記載なし」は、参照した文書に該当する記載が見当たらない、または内容を判別できないことを表します。その校則が存在しないことや、該当する行為が自由であることを示すものではありません。",
      "文書に記載されていない校則が定められている場合や、実際の指導・運用が文書の記載と異なる場合があります。実際の運用については、各校にご確認ください。"
    ] },
    { title: "当サイトの目的と運営", body: [
      "当サイトは、各校の校則を共通の項目で整理し、比較・可視化するためのものです。学校の優劣を評価する目的はありません。また、学校や教育委員会が運営・監修するサイトではありません。"
    ] },
    { title: "データの利用に関する責任", body: [
      "当サイトの掲載情報やダウンロードしたデータの利用により生じた損害について、制作チームは責任を負いかねます。データの加工や二次利用により生じた損害についても同様です。"
    ] },
    { title: "外部サイト", body: [
      "当サイトからリンクしている外部サイトの内容やサービスについて、制作チームは責任を負いかねます。"
    ] },
    { title: "著作権", body: [
      "校則の文書などの著作権は、各学校や教育委員会などの権利者に帰属します。当サイトでは、文書の本文の掲載を行わず、項目ごとに整理した値と根拠となる参照情報を掲載します。"
    ] },
    { title: "内容の変更と公開終了", body: [
      "当サイトは Beta 版です。予告なく内容や機能を変更・削除し、または公開を終了する場合があります。本免責事項を変更した場合は、変更後の内容を当ページに掲載した時点から適用します。"
    ] },
    { title: "誤記や掲載に関するお問い合わせ", body: [
      <>掲載内容の誤りや掲載に関するお申し出は、<ContactLink />からご連絡ください。</>
    ] }
  ]
};

function PolicyPage({ page }) {
  return (
    <div className="policy-page">
      <Crumbs items={trailHome().concat({ label: page.title, path: page.path })} />
      <PageHead title={page.title} />
      <article className="card policy">
        {page.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.body.map((text, index) => <p key={index}>{text}</p>)}
            {section.list ? <ul>{section.list.map((text) => <li key={text}>{text}</li>)}</ul> : null}
            {(section.after || []).map((text) => <p key={text}>{text}</p>)}
          </section>
        ))}
        <p className="meta policy-date">制定：{UPDATED}</p>
      </article>
    </div>
  );
}

export function PrivacyView() {
  return <PolicyPage page={PRIVACY} />;
}

function Sections({ sections }) {
  return sections.map((section) => <section key={section.title}>
    <h3>{section.title}</h3>
    {section.body.map((text, index) => <p key={index}>{text}</p>)}
    {section.list ? <ul>{section.list.map((text) => <li key={text}>{text}</li>)}</ul> : null}
    {(section.after || []).map((text) => <p key={text}>{text}</p>)}
  </section>);
}

export function DisclaimerView({ state }) {
  useEffect(() => {
    if (!state.section) return;
    const target = document.getElementById(state.section);
    if (target) {
      target.scrollIntoView({ block: "start" });
      target.focus({ preventScroll: true });
    }
  }, [state.section]);

  const sections = [
    ["about", "このサイトについて"],
    ["sources", "出典"],
    ["disclaimer", "免責事項"],
    ["privacy", "プライバシーポリシー"]
  ];

  return (
    <div className="policy-page">
      <Crumbs items={trailHome().concat({ label: "このサイトについて", path: "disclaimer" })} />
      <header className="policy-intro">
        <h1 id="about" className="policy-target policy-intro-title" tabIndex={-1}>このサイトについて</h1>
        <div className="home-copy"><SiteIntro headingLevel={2} /></div>
      </header>
      <nav className="policy-nav" aria-label="このページの目次">
        {sections.map(([id, label]) => (
          <a key={id} href={"#/disclaimer/" + id} onClick={() => {
            if (location.hash === "#/disclaimer/" + id) document.getElementById(id)?.scrollIntoView();
          }}>{label}</a>
        ))}
      </nav>
      <article className="card policy">
        <section aria-labelledby="policy-overview">
          <h2 id="policy-overview">データベースの概要</h2>
          <p>KŌSOKU（校則）は、高校が公開している校則を、共通の項目で並べて比較できるデータベースです。</p>
          <p>「生徒指導提要」や若者の意識調査を踏まえ、「見直しの手続き」「頭髪」「服装・身だしなみ」「生活」の4分野で項目を設計しました。学校ごとに書式が異なる校則を共通の形式に整え、学校や地域を越えて違いや共通点を把握できるようにしています。</p>
        </section>
        <section id="sources" className="policy-target" tabIndex={-1}>
          <h2>出典</h2>
          <Sources />
        </section>
        <section id="disclaimer" className="policy-target" tabIndex={-1}>
          <h2>免責事項</h2>
          <Sections sections={DISCLAIMER.sections} />
        </section>
        <section id="privacy" className="policy-target" tabIndex={-1}>
          <h2>プライバシーポリシー</h2>
          <Sections sections={PRIVACY.sections} />
        </section>
        <p className="meta policy-date">制定：{UPDATED}</p>
      </article>
    </div>
  );
}
