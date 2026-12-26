/* 項目：校則と学校のデータの項目を、ジャンルごとに並べる。ことばで絞れる */
import { Fragment, useState } from "react";
import { useStore } from "../store.tsx";
import { DATA_ITEMS, hasEdu } from "../lib/edu.ts";
import { ITEMS, RULE_ITEMS, SCHOOLS, findGroups, foldText, isKnown, isRule, prefName } from "../lib/model.ts";
import { trailItems } from "../lib/route.ts";
import { Crumbs, PageHead } from "../components/common.tsx";
import type { Item, ItemsRoute } from "../types.ts";

const GROUPS = findGroups();
const EDU_PREFS = [...new Set(SCHOOLS.filter(hasEdu).map((row) => prefName(row.pref)))].join("・");
const TEXTS = new Map(ITEMS.map((item) => [item.id, foldText([item.group, item.label, item.hint].concat(item.values).join(" "))]));

export default function ItemsView({ state }: { state: ItemsRoute }) {
  const { go } = useStore();
  const [query, setQuery] = useState("");
  const current = GROUPS.some((group) => group.name === state.group) ? state.group : "";
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const hit = (item: Item) => words.every((word) => (TEXTS.get(item.id) ?? "").includes(word));
  const shown = ITEMS.filter(hit).length;
  const trail = trailItems();
  if (current) trail.push({ label: current, path: "" });
  return (
    <>
      <Crumbs items={trail} />
      <PageHead eyebrow={`${ITEMS.length}項目・${GROUPS.length}ジャンル`} title="項目" />
      <div className="card item-search" role="search">
        <label htmlFor="item-q" className="field-label">項目のことば</label>
        <input id="item-q" type="search" className="input" placeholder="例：髪・スマホ・倍率" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
        <p className="item-search-count" aria-live="polite">{words.length ? `${shown} / ${ITEMS.length}項目` : ""}</p>
      </div>
      {GROUPS.map((group, index) => {
        const inGroup = group.items.filter(hit).length;
        return (
          <Fragment key={group.name}>
            {index === 0 ? <p className="fam-h">校則<span>{RULE_ITEMS.length}項目</span></p> : null}
            {index > 0 && !isRule(group.items[0]) && isRule(GROUPS[index - 1].items[0])
              ? <p className="fam-h">学校のデータ<span>{DATA_ITEMS.length}項目・{EDU_PREFS}の教育委員会の公表値</span></p>
              : null}
            <section className={`item-group${group.name === current ? " is-current" : ""}`} data-group={group.name} hidden={!inGroup}>
              <h2>{group.name} <span className="h-count">{group.items.length}</span></h2>
              <div className="item-grid">
                {group.items.map((item) => (
                  <button type="button" className="item-btn" key={item.id} hidden={!hit(item)} onClick={() => go("dist/" + item.id)}>
                    <strong>{item.label}</strong>
                    <small>{item.values.filter(isKnown).join(" ／ ")}</small>
                  </button>
                ))}
              </div>
            </section>
          </Fragment>
        );
      })}
    </>
  );
}
