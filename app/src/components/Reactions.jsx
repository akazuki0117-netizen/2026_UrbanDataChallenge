/* 校則への反応のボタンと結果。押した記録はこのブラウザにだけ残る。押すと、その校則の下に帯グラフを出す */
import { useStore } from "../store.jsx";
import { REACTIONS_SHARED, REACTION_KINDS, reactable, reactionCounts, reactionText } from "../lib/reactions.js";
import { ValChip } from "./common.jsx";

export function ReactionButtons({ item, value }) {
  const { reactions, toggleReaction } = useStore();
  const counts = reactionCounts(item.id, value, reactions);
  return (
    <div className="react-btns" role="group" aria-label={value === "書いていない" ? `${item.label}が書いていないことを` : `${item.label}が「${value}」という校則を`}>
      {REACTION_KINDS.map((kind) => (
        <button
          type="button"
          key={kind.id}
          className={`react-btn is-${kind.id}`}
          aria-pressed={counts.mine === kind.id ? "true" : "false"}
          onClick={() => toggleReaction(counts.id, kind.id)}
        >
          {kind.label}
        </button>
      ))}
    </div>
  );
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
        <span className="react-n">{counts.total}人{REACTIONS_SHARED ? "" : "（いまはあなたの反応だけ）"}</span>
      </p>
    </div>
  );
}

function ReactionBlock({ item, value }) {
  const { reactions } = useStore();
  const counts = reactionCounts(item.id, value, reactions);
  return (
    <div className="react">
      <div className="react-ask">
        <p className="react-q"><ValChip value={value} /></p>
        <ReactionButtons item={item} value={value} />
      </div>
      {counts.mine ? <ReactionResult counts={counts} /> : null}
    </div>
  );
}

export function ReactionCard({ item }) {
  return (
    <section className="card react-card" aria-labelledby="react-h">
      <h2 id="react-h">校則への反応</h2>
      {item.values.filter(reactable).map((value) => <ReactionBlock key={value} item={item} value={value} />)}
    </section>
  );
}
