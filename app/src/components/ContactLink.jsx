/* 連絡先の Google フォーム。フッター・免責事項・プライバシーポリシーで使う。
 * フォームができたら FORM_URL に回答用の URL を入れる。空のうちは、リンクにせず「準備中」と出す。
 * フォームで氏名やメールアドレスを聞くときは、プライバシーポリシー（views/PolicyView.jsx）も直す */
const FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLScymC-9vrKvm-_LGxRpLzaLZS4ih7la-l9pvSARqQTjqNUG6w/viewform";

export default function ContactLink() {
  if (!FORM_URL) return <span>お問い合わせフォーム（準備中）</span>;
  return <a href={FORM_URL} target="_blank" rel="noopener noreferrer">お問い合わせフォーム</a>;
}
