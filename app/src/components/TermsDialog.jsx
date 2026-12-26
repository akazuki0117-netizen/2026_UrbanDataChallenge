/* ダウンロードの前に出す利用規約。どの画面のダウンロードも store の downloadCsv を通り、ここで同意してから保存する。
 * 文面のもとは analysis/成果物/出典と利用規約.md。データ全体のライセンスは決まっていないので、決まったら「利用条件」を直す */
import { useEffect, useRef } from "react";
import { useStore } from "../store.jsx";

const TERMS = [
  { title: "利用条件", body: [
    "このデータ全体に適用するライセンスは、まだ決まっていません。もとの資料ごとに利用条件が違うので、使うときは、それぞれの出典の利用条件を確かめて従ってください。",
    "校則の文書の著作権は、各学校や教育委員会などにあります。このデータは、文書の本文の転載を許可するものではありません。"
  ] },
  { title: "出典の書き方", body: [
    "データを使った資料や作品を公開するときは、KŌSOKU のデータを使ったこと、もとの資料の出典、加工した場合はそのことを書いてください。",
    "例：各校が公開している校則の文書をもとに KŌSOKU が整理したデータを加工。学校コードは文部科学省「学校コード」（2025年5月1日時点）を利用。"
  ] },
  { title: "データの正確さ", body: [
    "校則の値は、人がすべてを確かめてはいないので、誤りや古い内容が含まれる場合があります。大事な判断に使うときは、各校の文書で確かめてください。",
    "文書の記載を整理したものなので、実際の運用とは違う場合があります。学校の良し悪しを評価するものではありません。"
  ] },
  { title: "免責", body: ["データを使ったことで生じた損害について、KŌSOKU の制作チームは責任を負いません。データの内容や、この規約は、予告なく変わる場合があります。"] }
];

export default function TermsDialog() {
  const { pendingCsv, confirmCsv, cancelCsv, csvState } = useStore();
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (pendingCsv && !dialog.open) dialog.showModal();
    if (!pendingCsv && dialog.open) dialog.close();
  }, [pendingCsv]);

  return (
    <dialog className="terms" aria-labelledby="terms-h" ref={ref} onClose={cancelCsv}>
      <h2 id="terms-h" className="terms-h">データの利用規約</h2>
      <div className="terms-body" tabIndex={0} role="region" aria-labelledby="terms-h">
        {TERMS.map((term) => (
          <section key={term.title}>
            <h3>{term.title}</h3>
            {term.body.map((text) => <p key={text}>{text}</p>)}
          </section>
        ))}
      </div>
      {csvState === "error" ? <p role="alert">データを読み込めませんでした。時間をおいて、もう一度押してください。</p> : null}
      <div className="terms-act">
        <button type="button" className="btn btn-small sub" onClick={cancelCsv}>キャンセル</button>
        <button type="button" className="btn btn-small" disabled={csvState === "saving"} onClick={confirmCsv}>{csvState === "saving" ? "用意しています" : "同意してダウンロード"}{pendingCsv ? `（${pendingCsv.rows.length.toLocaleString("ja-JP")}校）` : ""}</button>
      </div>
    </dialog>
  );
}
