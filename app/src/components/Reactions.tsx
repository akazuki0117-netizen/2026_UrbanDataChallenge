/* 決まりへの反応のボタンと結果。件数と割合は DB の値。自分がどれを押したかは、このブラウザに残る */
import { useStore } from "../store.tsx";
import { REACTION_KINDS, reactable, reactionText, valueId } from "../lib/reactions.ts";
import { ValChip } from "./common.tsx";
import type { Item, ReactionCounts } from "../types.ts";

// 件数を読み込めないときの知らせ。読み込み中の文は、件数を出す場所だけで出す
export function ReactionNotice({ showLoading = false }: { showLoading?: boolean }) {
  const { reactionData, reloadReactions } = useStore();
  if (reactionData.status === "error") {
    return (
      <div className="react-notice" role="alert">
        <p>反応の数を読み込めませんでした</p>
        <button type="button" className="btn sub btn-small" onClick={reloadReactions}>もう一度読み込む</button>
      </div>
    );
  }
  return showLoading && reactionData.status === "loading" ? <p className="react-notice">反応の数を読み込んでいます</p> : null;
}

export function ReactionButtons({ item, value }: { item: Item; value: string }) {
  const { reactions, toggleReaction, reactionData, savingReactions, failedReaction } = useStore();
  const id = valueId(item.id, value);
  // 保存中は disabled にしない（キーボードのフォーカスが外れるため）。二重の送信は store.tsx が止める
  const saving = savingReactions.includes(id);
  return (
    <>
      <div className="react-btns" role="group" aria-label={value === "書いていない" ? `${item.label}が書いていないことを` : `${item.label}が「${value}」という決まりを`}>
        {REACTION_KINDS.map((kind) => (
          <button
            type="button"
            key={kind.id}
            className={`react-btn is-${kind.id}`}
            aria-pressed={reactions[id] === kind.id ? "true" : "false"}
            aria-disabled={saving ? "true" : undefined}
            disabled={reactionData.status !== "ready"}
            onClick={() => toggleReaction(id, kind.id)}
          >
            {kind.label}
          </button>
        ))}
      </div>
      {failedReaction === id ? <p className="react-fail" role="alert">反応を保存できませんでした</p> : null}
    </>
  );
}

// 反応のボタンがある画面に、1回だけ添える
export function ReactionNote() {
  return <p className="react-note">反応は、決まりごとに DB へ保存します。学校や名前は送らず、二重に数えないためのランダムな番号だけを添えます。人数と割合は、見本の数に、押された反応を足したものです。</p>;
}

function ReactionResult({ counts }: { counts: ReactionCounts }) {
  if (!counts.enough) return <p className="react-result is-few">まだ少ない（{counts.total}人）</p>;
  return (
    <div className="react-result" role="img" aria-label={reactionText(counts)}>
      <div className="react-bar" aria-hidden="true">
        <span className="react-seg is-keep" style={{ flex: `${counts.keepPct} ${counts.keepPct} 0` }}></span>
        <span className="react-seg is-revisit" style={{ flex: `${counts.revisitPct} ${counts.revisitPct} 0` }}></span>
      </div>
      <p className="react-legend" aria-hidden="true">
        <span className="is-keep"><i className="swatch"></i>このままでいい <b className="pct">{counts.keepPct}%</b></span>
        <span className="is-revisit"><i className="swatch"></i>見直したい <b className="pct">{counts.revisitPct}%</b></span>
        <span className="react-n">{counts.total}人</span>
      </p>
    </div>
  );
}

function ReactionBlock({ item, value }: { item: Item; value: string }) {
  const { reactions, reactionData } = useStore();
  const id = valueId(item.id, value);
  const counts = reactionData.counts?.[id];
  return (
    <div className="react">
      <div className="react-ask">
        <p className="react-q"><ValChip value={value} /></p>
        <ReactionButtons item={item} value={value} />
      </div>
      {reactions[id] && counts ? <ReactionResult counts={counts} /> : null}
    </div>
  );
}

export function ReactionCard({ item }: { item: Item }) {
  return (
    <section className="card react-card" aria-labelledby="react-h">
      <h2 id="react-h">決まりへの反応</h2>
      <ReactionNote />
      <ReactionNotice showLoading />
      {item.values.filter(reactable).map((value) => <ReactionBlock key={value} item={item} value={value} />)}
    </section>
  );
}
