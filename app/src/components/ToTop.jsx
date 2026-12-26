/* 「質問する」の上のボタン。検索の画面では条件の欄へ、ほかの画面ではページの先頭へ戻る。少し下まで読んだときだけ出す */
import { useEffect, useState } from "react";

const target = () => document.querySelector(".find-setup");

export default function ToTop({ onFind }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const check = () => {
      const setup = target();
      const limit = setup ? setup.getBoundingClientRect().bottom + window.scrollY : 400;
      setShown(window.scrollY >= Math.max(limit, 400));
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [onFind]);
  if (!shown) return null;
  const label = onFind ? "学校検索に戻る" : "ページの先頭に戻る";
  const back = () => {
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const setup = target();
    const bar = document.querySelector(".bar")?.offsetHeight ?? 60;
    window.scrollTo({ top: setup ? Math.max(0, setup.getBoundingClientRect().top + window.scrollY - bar - 12) : 0, behavior });
    (setup?.querySelector("input[type=search]") ?? document.getElementById("app"))?.focus({ preventScroll: true });
  };
  return (
    <button type="button" className="to-top" aria-label={label} title={label} onClick={back}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 6 5 15h14Z" fill="currentColor" /><path d="M5 19h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </button>
  );
}
