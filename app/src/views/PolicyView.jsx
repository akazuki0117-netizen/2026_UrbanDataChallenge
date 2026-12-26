/* プライバシーポリシーと免責事項。文面だけの画面。
 * プライバシーポリシーは、いまの作り（入力や反応を外へ送らない、アクセス解析なし）に合わせて書いている。
 * 反応を集めるサーバー・アクセス解析・問い合わせフォームなどを足すときは、公開の前にここも直し、UPDATED を変える */
import { Crumbs, PageHead } from "../components/common.jsx";
import { ISSUES_URL } from "../components/Footer.jsx";
import { trailHome } from "../lib/route.js";

const UPDATED = "2026年12月26日";
const CONTACT = <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">GitHub の Issue</a>;

const PRIVACY = {
  title: "プライバシーポリシー",
  path: "privacy",
  lead: "KOSOKU（以下「当サイト」）で、利用する人の情報をどう扱うかをまとめています。",
  sections: [
    { title: "個人情報の収集", body: [
      "当サイトには、会員登録・ログイン・問い合わせフォームがありません。氏名、メールアドレス、電話番号などの入力を求めることはありません。"
    ] },
    { title: "ブラウザに保存する情報", body: [
      "使いやすくするために、次の情報を、お使いのブラウザの中（ローカルストレージ・セッションストレージ）に保存します。制作チームには送信されません。"
    ], list: [
      "並べる学校の一覧、校則への反応（「このままでいい」「見直したい」）：消すまで残ります",
      "「質問する」のやりとりと、開いているかどうか、学校の画面を開く前にいた画面：タブを閉じると消えます"
    ], after: ["保存した情報は、ブラウザの設定からサイトのデータを削除すると消せます。"] },
    { title: "検索や質問の内容", body: [
      "学校の検索、「質問する」への回答、CSV の作成は、すべてお使いのブラウザの中で行います。入力した内容を外部に送信することはありません。",
      "検索の条件はページのアドレスに含まれます。アドレスを人に送ると、選んだ条件や入力した学校名も相手に伝わります。"
    ] },
    { title: "Cookie とアクセス解析", body: [
      "当サイトは、Cookie、アクセス解析のサービス、広告を使っていません。"
    ] },
    { title: "通信の記録", body: [
      "当サイトは Amazon Web Services（AWS Amplify）で公開しています。ページを表示するときの通信で、IP アドレス、日時、ブラウザの種類などが、サーバーに記録される場合があります。この記録を、個人を特定する目的では使いません。"
    ] },
    { title: "外部のサイト", body: [
      "リンク先の学校・教育委員会・GitHub などのサイトでの情報の扱いは、それぞれのサイトの方針に従います。"
    ] },
    { title: "変更", body: [
      "機能の追加などに合わせて、このポリシーを変更する場合があります。変更した内容は、このページに載せたときから有効です。"
    ] },
    { title: "連絡先", body: [
      <>このポリシーについての連絡は、{CONTACT}で受け付けています。書いた内容はだれでも読めるので、氏名や連絡先などの個人情報は書かないでください。</>
    ] }
  ]
};

const DISCLAIMER = {
  title: "免責事項",
  path: "disclaimer",
  lead: "KOSOKU（以下「当サイト」）を使う前に、確かめてほしいことをまとめています。",
  sections: [
    { title: "情報の正確さ", body: [
      "校則の値は、公開されている文書をもとにした AI の下書きです。人がすべてを確かめてはいないので、誤りが含まれる場合があります。",
      "校則は改訂されることがあり、当サイトの情報が最新とは限りません。進路の選択など大事な判断に使うときは、各校の文書を読むか、学校に直接確かめてください。"
    ] },
    { title: "載っていないルールと、実際の運用", body: [
      "当サイトが扱うのは、公開されている文書から読み取れた項目だけです。「書いていない」は、ルールが無いという意味ではありません。文書に無いルールがある場合や、実際の運用が文書と違う場合があります。"
    ] },
    { title: "学校の評価ではないこと", body: [
      "当サイトは、文書の記載を同じ項目で整理したものです。学校の良し悪しを評価したり、順位を付けたりするものではありません。学校や教育委員会が運営・監修するサイトでもありません。"
    ] },
    { title: "損害についての責任", body: [
      "当サイトの情報や、ダウンロードしたデータを使ったことで生じた損害について、制作チームは責任を負いません。データを加工したり、ほかの場所で使ったりした場合も同じです。"
    ] },
    { title: "外部のサイト", body: [
      "当サイトからリンクしている外部のサイトの内容やサービスについて、制作チームは責任を負いません。"
    ] },
    { title: "著作権", body: [
      "校則の文書などの著作権は、各学校や教育委員会など、それぞれの権利者にあります。当サイトは文書の本文を載せず、項目ごとに整理した値と、根拠の場所を載せています。"
    ] },
    { title: "内容の変更と公開の終了", body: [
      "当サイトは Beta 版です。予告なく、内容や機能を変更・削除したり、公開を終えたりする場合があります。この免責事項も変更する場合があり、このページに載せたときから有効です。"
    ] },
    { title: "誤りの連絡、掲載についての申し出", body: [
      <>誤りを見つけたときや、掲載について申し出があるときは、{CONTACT}で知らせてください。書いた内容はだれでも読めるので、個人情報は書かないでください。</>
    ] }
  ]
};

function PolicyPage({ page }) {
  return (
    <>
      <Crumbs items={trailHome().concat({ label: page.title, path: page.path })} />
      <PageHead title={page.title} lead={page.lead} />
      <article className="card policy">
        {page.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.body.map((text, index) => <p key={index}>{text}</p>)}
            {section.list ? <ul>{section.list.map((text) => <li key={text}>{text}</li>)}</ul> : null}
            {(section.after || []).map((text) => <p key={text}>{text}</p>)}
          </section>
        ))}
        <p className="meta">制定：{UPDATED}</p>
      </article>
    </>
  );
}

export function PrivacyView() {
  return <PolicyPage page={PRIVACY} />;
}

export function DisclaimerView() {
  return <PolicyPage page={DISCLAIMER} />;
}
