/* 校則への反応のボタンと結果。件数と割合は DB の値。自分がどれを押したかは、このブラウザに残る。押すと、その校則の下に帯グラフを出す */
import { useStore } from "../store.jsx";
import { REACTION_KINDS, reactable, reactionText, valueId } from "../lib/reactions.js";
import { ValChip } from "./common.jsx";

function ReactionButtons({ item, value }) {
  const { reactions, toggleReaction, reactionData, savingReactions, failedReaction } = useStore();
  const id = valueId(item.id, value);
  // 保存中は disabled にしない（キーボードのフォーカスが外れるため）。二重の送信は store.jsx が止める
  const saving = savingReactions.includes(id);
  return (
    <>
      <div className="react-btns" role="group" aria-label={value === "書いていない" ? `${item.label}が書いていないことを` : `${item.label}が「${value}」という校則を`}>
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

// 件数を読み込んでいる間と、読み込めないときの知らせ
function ReactionNotice() {
  const { reactionData, reloadReactions } = useStore();
  if (reactionData.status === "error") {
    return (
      <div className="react-notice" role="alert">
        <p>反応の数を読み込めませんでした</p>
        <button type="button" className="btn sub btn-small" onClick={reloadReactions}>もう一度読み込む</button>
      </div>
    );
  }
  return reactionData.status === "loading" ? <p className="react-notice">反応の数を読み込んでいます</p> : null;
}

function ReactionResult({ counts }) {
  const keep = 100 - counts.share;
  return (
    <div className="react-result" role="img" aria-label={reactionText(counts)}>
      <div className="react-bar" aria-hidden="true">
        {keep ? <span className="react-seg is-keep" style={{ flex: `${keep} ${keep} 0` }}></span> : null}
        {counts.share ? <span className="react-seg is-revisit" style={{ flex: `${counts.share} ${counts.share} 0` }}></span> : null}
      </div>
      <p className="react-legend" aria-hidden="true">
        <span className="is-keep"><i className="swatch"></i>このままでいい <b className="pct">{keep}%</b></span>
        <span className="is-revisit"><i className="swatch"></i>見直したい <b className="pct">{counts.share}%</b></span>
        <span className="react-n">{counts.total}人</span>
      </p>
    </div>
  );
}

function ReactionBlock({ item, value }) {
  const { reactions, reactionData } = useStore();
  const id = valueId(item.id, value);
  const counts = reactionData.counts?.[id];
  return (
    <div className="react">
      <div className="react-ask">
        <p className="react-q"><ValChip value={value} /></p>
        <ReactionButtons item={item} value={value} />
      </div>
      {reactions[id] && counts && counts.total ? <ReactionResult counts={counts} /> : null}
    </div>
  );
}

export function ReactionCard({ item }) {
  return (
    <section className="card react-card" aria-labelledby="react-h">
      <h2 id="react-h">校則への反応</h2>
      <ReactionNotice />
      {item.values.filter(reactable).map((value) => <ReactionBlock key={value} item={item} value={value} />)}
    </section>
  );
}
