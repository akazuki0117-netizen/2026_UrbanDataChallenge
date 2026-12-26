import { useLayoutEffect, useRef } from "react";
import { NEWS } from "../lib/news.js";

export default function HomeNews() {
  const listRef = useRef(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const rows = Array.from(list.children);
    const setVisibleHeight = () => {
      const visibleRows = Number(getComputedStyle(list).getPropertyValue("--news-visible-rows"));
      const hasMore = rows.length > visibleRows;
      list.tabIndex = hasMore ? 0 : -1;
      if (!hasMore) {
        list.style.setProperty("--news-list-height", "none");
        return;
      }
      const top = rows[0].getBoundingClientRect().top;
      const bottom = rows[visibleRows - 1].getBoundingClientRect().bottom;
      list.style.setProperty("--news-list-height", (bottom - top) + "px");
    };

    setVisibleHeight();
    const observer = new ResizeObserver(setVisibleHeight);
    rows.slice(0, 4).forEach((row) => observer.observe(row));
    window.addEventListener("resize", setVisibleHeight);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", setVisibleHeight);
    };
  }, []);

  return (
    <section className="card home-news" aria-labelledby="home-news">
      <h2 id="home-news">お知らせ</h2>
      <ul ref={listRef} aria-labelledby="home-news">
        {NEWS.map((row) => (
          <li key={row.date + row.text}>
            <time dateTime={row.date}>{row.date.replaceAll("-", ".")}</time>
            {row.path ? <a href={"#/" + row.path}>{row.text}</a> : <span>{row.text}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
