-- 決まりへの反応を、件数の足し引きではなく「1つのブラウザ × 1つの決まりに1行」で持つ
--   ・同じ内容を何度送っても1件（応答が遅れて押し直しても、二重に数えない）
--   ・ほかのブラウザの反応は、そのブラウザの番号を知らないと変えられない
-- 番号はそのまま残さず、決まりごとに違うハッシュにする（DB の中で、同じブラウザの反応どうしを結び付けられない）。日時も残さない
create table public.rule_reactions (
  value_id text not null references public.rule_reaction_counts (value_id),
  voter_hash bytea not null,
  reaction text not null check (reaction in ('keep', 'revisit')),
  primary key (value_id, voter_hash)
);

comment on table public.rule_reactions is '決まりへの反応。1行＝1つのブラウザ × 1つの決まり。API からは読めず、増減は set_rule_reaction だけで行う';
comment on column public.rule_reactions.voter_hash is 'ブラウザのランダムな番号と value_id を合わせたハッシュ。元の番号は残さない';

-- 権限もポリシーも付けない：API から直接は読み書きできない
alter table public.rule_reactions enable row level security;

-- これまでの件数は見本の数として残し、もう増減しない。本当の反応を集める前に、この2列を 0 にすれば外せる
comment on table public.rule_reaction_counts is '反応できる決まりの一覧と、見本の数。押された反応は rule_reactions に入る';
comment on column public.rule_reaction_counts.keep_count is '「このままでいい」の見本の数';
comment on column public.rule_reaction_counts.revisit_count is '「見直したい」の見本の数';

-- 件数（見本の数 ＋ 押された反応）と割合。項目を省くと全部。割合は整数で、合計は必ず100。0件なら null
-- rule_reactions は API から読めないので、所有者の権限で数え、件数だけを返す
create or replace function public.get_rule_reactions(p_item_id text default null)
returns table (
  value_id text, item_id text, value_label text,
  keep_count integer, revisit_count integer, total integer, keep_pct integer, revisit_pct integer
)
language sql stable security definer set search_path = ''
as $$
  select c.value_id, c.item_id, c.value_label, n.keep_count, n.revisit_count, t.total, 100 - t.revisit_pct, t.revisit_pct
  from public.rule_reaction_counts c
  cross join lateral (
    select c.keep_count + (count(*) filter (where r.reaction = 'keep'))::integer as keep_count,
      c.revisit_count + (count(*) filter (where r.reaction = 'revisit'))::integer as revisit_count
    from public.rule_reactions r
    where r.value_id = c.value_id
  ) n
  cross join lateral (
    select n.keep_count + n.revisit_count as total,
      round(n.revisit_count * 100.0 / nullif(n.keep_count + n.revisit_count, 0))::integer as revisit_pct
  ) t
  where p_item_id is null or c.item_id = p_item_id
  order by c.value_id;
$$;

-- このブラウザの、この決まりへの反応を p_reaction にする（null は取り消し）。その決まりの最新の件数と割合を返す
-- p_voter はブラウザが作るランダムな番号。同じ内容を何度送っても、結果は変わらない
create function public.set_rule_reaction(p_voter uuid, p_value_id text, p_reaction text default null)
returns table (
  value_id text, item_id text, value_label text,
  keep_count integer, revisit_count integer, total integer, keep_pct integer, revisit_pct integer
)
language plpgsql volatile security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_item_id text;
  v_hash bytea;
begin
  if p_voter is null then
    raise exception 'p_voter is required' using errcode = '22023';
  end if;
  if p_reaction not in ('keep', 'revisit') then
    raise exception 'reaction must be keep, revisit or null' using errcode = '22023';
  end if;
  select c.item_id into v_item_id from public.rule_reaction_counts c where c.value_id = p_value_id;
  if not found then
    raise exception 'unknown value_id' using errcode = '22023';
  end if;

  v_hash := sha256(convert_to(p_voter::text || ':' || p_value_id, 'UTF8'));
  if p_reaction is null then
    delete from public.rule_reactions r where r.value_id = p_value_id and r.voter_hash = v_hash;
  else
    insert into public.rule_reactions as r (value_id, voter_hash, reaction) values (p_value_id, v_hash, p_reaction)
    on conflict on constraint rule_reactions_pkey do update set reaction = excluded.reaction;
  end if;

  return query select g.* from public.get_rule_reactions(v_item_id) g where g.value_id = p_value_id;
end;
$$;

revoke execute on function public.set_rule_reaction(uuid, text, text) from public;
grant execute on function public.set_rule_reaction(uuid, text, text) to anon, authenticated;

-- 前の反応を送る側の申告で足し引きしていた関数は、使えなくする
drop function public.react_to_rule(text, text, text);
