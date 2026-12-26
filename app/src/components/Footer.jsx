import ContactLink from "./ContactLink.jsx";
import Wordmark from "./Wordmark.jsx";

const links = [["about", "このサイトについて"], ["sources", "出典"], ["disclaimer", "免責事項"], ["privacy", "プライバシーポリシー"]];
export default function Footer() {
  return <footer className="foot"><div className="foot-inner foot-compact">
    <p className="foot-logo"><Wordmark /></p>
    <nav className="foot-links" aria-label="サイト情報">
      {links.map(([id, label]) => <a key={id} href={`#/disclaimer/${id}`} onClick={() => {
        if (location.hash === `#/disclaimer/${id}`) document.getElementById(id)?.scrollIntoView();
      }}>{label}</a>)}
      <a href="#/sitemap">サイトマップ</a>
      <ContactLink />
    </nav>
  </div></footer>;
}
