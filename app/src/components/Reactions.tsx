/* 決まりへの反応のボタンと結果。押した記録はこのブラウザにだけ残る。人数と割合は、集まるまで出さない */
import { useStore } from "../store.tsx";
import { REACTION_KINDS, reactable, reactionCounts, reactionText } from "../lib/reactions.ts";
import { ValChip } from "./common.tsx";
import type { ReactionCounts } from "../lib/reactions.ts";
import type { Item } from "../types.ts";

export function ReactionButtons({ item, value }: { item: Item; value: string }) {
  const { reactions, toggleReaction } = useStore();
  const counts = reactionCounts(item.id, value, reactions);
  return (
    <div className="react-btns" role="group" aria-label={value === "書いていない" ? `${item.label}が書いていないことを` : `${item.label}が「${value}」という決まりを`}>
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

// 反応のボタンがある画面に、1回だけ添える
export function ReactionNote() {
  return <p className="react-note">反応はまだ集めていないので、人数と割合は出していません。押した記録は、このブラウザにだけ残ります。</p>;
}

function ReactionResult({ counts }: { counts: ReactionCounts }) {
  const keep = 100 - counts.share;
  return (
    <div className="react-result" role="img" aria-label={reactionText(counts)}>
      <div className="react-bar" aria-hidden="true">
        <span className="react-seg is-keep" style={{ flex: `${keep} ${keep} 0` }}></span>
        <span className="react-seg is-revisit" style={{ flex: `${counts.share} ${counts.share} 0` }}></span>
      </div>
      <p className="react-legend" aria-hidden="true">
        <span className="is-keep"><i className="swatch"></i>このままでいい <b className="pct">{keep}%</b></span>
        <span className="is-revisit"><i className="swatch"></i>見直したい <b className="pct">{counts.share}%</b></span>
        <span className="react-n">{counts.total}人</span>
      </p>
    </div>
  );
}

function ReactionBlock({ item, value }: { item: Item; value: string }) {
  const { reactions } = useStore();
  const counts = reactionCounts(item.id, value, reactions);
  return (
    <div className="react">
      <div className="react-ask">
        <p className="react-q"><ValChip value={value} /></p>
        <ReactionButtons item={item} value={value} />
      </div>
      {counts.mine && counts.enough ? <ReactionResult counts={counts} /> : null}
    </div>
  );
}

export function ReactionCard({ item }: { item: Item }) {
  return (
    <section className="card react-card" aria-labelledby="react-h">
      <h2 id="react-h">決まりへの反応</h2>
      <ReactionNote />
      {item.values.filter(reactable).map((value) => <ReactionBlock key={value} item={item} value={value} />)}
    </section>
  );
}
