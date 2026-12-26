import ContactLink from "./ContactLink.jsx";
import Wordmark from "./Wordmark.jsx";

export default function Footer() {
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
        <nav className="foot-col foot-nav" aria-label="画面">
          <p className="foot-h">画面</p>
          <a href="#/">トップ</a>
          <a href="#/find">学校検索</a>
          <a href="#/analysis">校則データで分析</a>
          <a href="#/items">学校データ一覧</a>
          <a href="#/data">データダウンロード</a>
          <a href="#/compare">学校比較</a>
          <a href="#/sources">出典</a>
          <a href="#/privacy">プライバシーポリシー</a>
          <a href="#/disclaimer">免責事項</a>
        </nav>
      </div>
    </footer>
  );
}
