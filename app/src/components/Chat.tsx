/* 右下のチャット。答えは lib/chat.ts が、この画面にあるデータから作る（質問は外へ送らない。根拠の場所だけ DB から取る）。
 * 履歴と開いているかどうかは、このタブの中だけ（sessionStorage）に残す */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { QUICK, answer } from "../lib/chat.ts";
import type { ChatLink } from "../lib/chat.ts";

type ChatMessage =
  | { role: "guide" }
  | { role: "user"; text: string }
  | { role: "bot"; lines: string[]; links?: ChatLink[] };

const LOG_KEY = "kosoku-chat-log";
const OPEN_KEY = "kosoku-chat-open";
const WAIT_MS = 400;

// 残っていた履歴の1件が、いまの形か
function messageOk(raw: unknown): raw is ChatMessage {
  if (!raw || typeof raw !== "object") return false;
  const m = raw as { role?: unknown; text?: unknown; lines?: unknown; links?: unknown };
  if (m.role === "guide") return true;
  if (m.role === "user") return typeof m.text === "string";
  return m.role === "bot" && Array.isArray(m.lines) && (!m.links || Array.isArray(m.links));
}

function loadLog(): ChatMessage[] {
  let list: ChatMessage[] = [{ role: "guide" }];
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(LOG_KEY) || "null");
    if (Array.isArray(raw) && raw.length && raw.every(messageOk)) list = raw;
  } catch (error) {
    /* 読めなければ案内から始める */
  }
  return list;
}

function loadOpen(): boolean {
  try {
    return sessionStorage.getItem(OPEN_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function store(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch (error) {
    /* 残せなくても、この画面の間は動く */
  }
}

function Guide({ busy, onQuick }: { busy: boolean; onQuick: (text: string) => void }) {
  return (
    <div className="chat-msg is-bot chat-guide">
      <p>校則の項目や学校について、この画面のデータからお答えします。</p>
      <p>項目名（地毛証明、スマホなど）や学校名を、下の欄に入れてください。よくある質問は、ここから選べます。</p>
      <div className="chat-quick">
        {QUICK.map((text) => <button type="button" key={text} disabled={busy} onClick={() => onQuick(text)}>{text}</button>)}
      </div>
    </div>
  );
}

interface MessageProps {
  m: ChatMessage;
  busy: boolean;
  onQuick: (text: string) => void;
  onGo: () => void;
}
function Message({ m, busy, onQuick, onGo }: MessageProps) {
  if (m.role === "guide") return <Guide busy={busy} onQuick={onQuick} />;
  if (m.role === "user") return <p className="chat-msg is-user"><span className="sr-only">あなた：</span>{m.text}</p>;
  const links = m.links || [];
  return (
    <div className="chat-msg is-bot">
      <span className="sr-only">KOSOKU：</span>
      {m.lines.map((line, index) => (
        <p key={index}>{line.split("\n").map((part, i) => <span key={i}>{i ? <br /> : null}{part}</span>)}</p>
      ))}
      {links.length ? (
        <div className="chat-links">
          {links.map((link) => (link.external
            ? <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
            : <a key={link.href} href={link.href} onClick={onGo}>{link.label}</a>))}
        </div>
      ) : null}
    </div>
  );
}

export default function Chat() {
  const [log, setLog] = useState(loadLog);
  const [open, setOpen] = useState(loadOpen);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const waitRef = useRef(0);
  const turnRef = useRef(0); // 画面を閉じたあとに届いた答えは使わない
  const guideJump = useRef(false);

  useEffect(() => { store(LOG_KEY, JSON.stringify(log.slice(-60))); }, [log]);
  useEffect(() => { store(OPEN_KEY, open ? "1" : "0"); }, [open]);

  const reply = (q: string, wait: number) => {
    const turn = ++turnRef.current;
    setBusy(true);
    waitRef.current = window.setTimeout(async () => {
      const a = await answer(q);
      if (turn !== turnRef.current) return;
      setLog((current) => current.concat({ role: "bot", lines: a.lines, links: a.links }));
      setBusy(false);
    }, wait);
  };

  useEffect(() => {
    // 読み込みの途中で閉じたなどで、質問だけ残っていたら答えを足す
    const last = log[log.length - 1];
    if (last.role === "user") reply(last.text, 0);
    return () => {
      clearTimeout(waitRef.current);
      turnRef.current++;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 新しい発言が来たら下までスクロールする。案内を出し直したときは、その案内の頭へ
  useLayoutEffect(() => {
    const el = logRef.current;
    if (!el || !open) return;
    if (guideJump.current) {
      guideJump.current = false;
      const guides = el.querySelectorAll(".chat-guide");
      guides[guides.length - 1].scrollIntoView({ block: "start" });
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [log, busy, open]);

  // 答え終わったら入力欄へ戻る
  useEffect(() => {
    if (!busy && open && log.length && log[log.length - 1].role === "bot" && document.activeElement === document.body) {
      if (inputRef.current) inputRef.current.focus();
    }
  }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps

  const setPanel = (next: boolean, focusInput?: boolean) => {
    setOpen(next);
    if (next && focusInput) requestAnimationFrame(() => inputRef.current && inputRef.current.focus());
  };

  const close = () => {
    setPanel(false);
    if (launcherRef.current) launcherRef.current.focus();
  };

  const ask = (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setLog((current) => current.concat({ role: "user", text: q }));
    reply(q, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : WAIT_MS);
  };

  // 画面内のリンクは、そのまま移動する。狭い画面ではチャットが画面を隠すので閉じる
  const onGo = () => {
    if (window.matchMedia("(max-width: 720px)").matches) setPanel(false);
  };

  return (
    <div className={`chat${open ? " is-open" : ""}`}>
      <section className="chat-panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden={!open}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          close();
        }}>
        <header className="chat-head">
          <h2 id="chat-title">
            <button type="button" className="chat-title" aria-label="案内をもう一度出す" onClick={() => {
              guideJump.current = true;
              setLog((current) => current.concat({ role: "guide" }));
            }}>KOSOKU に聞く</button>
          </h2>
          <button type="button" className="chat-close" aria-label="閉じる" onClick={close}>×</button>
        </header>
        <div className="chat-log" role="log" aria-live="polite" aria-relevant="additions" aria-busy={busy ? "true" : "false"} ref={logRef}>
          {log.map((m, index) => <Message key={index} m={m} busy={busy} onQuick={ask} onGo={onGo} />)}
          {busy ? (
            <div className="chat-wait" role="status">
              <span className="chat-dots" aria-hidden="true"><i></i><i></i><i></i></span>
              <span className="sr-only">答えを用意しています</span>
            </div>
          ) : null}
        </div>
        <form className="chat-form" onSubmit={(event) => {
          event.preventDefault();
          const value = text;
          setText("");
          ask(value);
        }}>
          <label className="sr-only" htmlFor="chat-input">質問</label>
          <input id="chat-input" type="text" autoComplete="off" enterKeyHint="send" maxLength={200} placeholder="例：アルバイトが許可制の学校"
            value={text} onChange={(event) => setText(event.target.value)} disabled={busy} ref={inputRef} />
          <button type="submit" className="chat-send" aria-label="送る" disabled={busy}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 11.5 20.5 4 14 20.5l-3-7.2Z M11 13.3 20.5 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
          </button>
        </form>
      </section>
      <button type="button" className="chat-launcher" aria-controls="chat-panel" aria-expanded={open ? "true" : "false"} ref={launcherRef}
        onClick={() => setPanel(!open, true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5h16v10H9.5L5 19.5v-4H4Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
        <span>質問する</span>
      </button>
    </div>
  );
}
