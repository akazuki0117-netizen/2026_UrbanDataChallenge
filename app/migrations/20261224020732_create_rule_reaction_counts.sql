-- 決まりへの反応（このままでいい／見直したい）の件数。1行＝1つの決まり（項目 × 値）
-- 学校・押した人・日時は記録しない。割合は保存せず、件数から計算する
-- 初期値は見本の数（src/lib/reactions.js の reactionSeed）。本当の反応を集める前に、初期値を引く SQL を足すこと
create table public.rule_reaction_counts (
  value_id text primary key,
  item_id text not null,
  value_label text not null,
  keep_count integer not null default 0 check (keep_count >= 0),
  revisit_count integer not null default 0 check (revisit_count >= 0),
  unique (item_id, value_label)
);

comment on table public.rule_reaction_counts is '決まりへの反応の件数。初期値は見本の数。増減は react_to_rule だけで行う';
comment on column public.rule_reaction_counts.value_id is '決まりの ID（項目.値）。画面の valueId() と同じ';
comment on column public.rule_reaction_counts.item_id is '校則の項目。chiba_kousoku_items の列名と同じ';
comment on column public.rule_reaction_counts.value_label is '値の、画面での表記（元データの「抽象的な表現のみ」は「あいまい」）';
comment on column public.rule_reaction_counts.keep_count is '「このままでいい」の件数';
comment on column public.rule_reaction_counts.revisit_count is '「見直したい」の件数';

-- だれでも読める。直接の書き込みの権限は付けない
alter table public.rule_reaction_counts enable row level security;
create policy "rule_reaction_counts_read_all" on public.rule_reaction_counts for select to anon, authenticated using (true);
grant select on public.rule_reaction_counts to anon, authenticated;

insert into public.rule_reaction_counts (value_id, item_id, value_label, keep_count, revisit_count) values
  ('reason_stated.yes', 'reason_stated', 'あり', 159, 33),
  ('reason_stated.partial', 'reason_stated', '一部', 54, 44),
  ('revision_procedure.yes', 'revision_procedure', 'あり', 79, 18),
  ('student_voice.yes', 'student_voice', 'あり', 169, 53),
  ('penalty_stated.yes', 'penalty_stated', 'あり', 132, 25),
  ('jige_shomei.require', 'jige_shomei', '求める', 13, 50),
  ('jige_shomei.not_require', 'jige_shomei', '求めない', 102, 31),
  ('hair_dye.ban', 'hair_dye', '禁止', 45, 128),
  ('hair_dye.partly', 'hair_dye', '一部可', 136, 34),
  ('hair_dye.free', 'hair_dye', '自由', 164, 70),
  ('hair_dye.vague', 'hair_dye', 'あいまい', 76, 130),
  ('black_dye.yes', 'black_dye', 'あり', 26, 82),
  ('black_dye.no', 'black_dye', 'なし', 184, 64),
  ('hairstyle.yes', 'hairstyle', 'あり', 15, 66),
  ('hairstyle.no', 'hairstyle', 'なし', 167, 78),
  ('hairstyle.vague', 'hairstyle', 'あいまい', 29, 63),
  ('underwear_color.yes', 'underwear_color', 'あり', 39, 78),
  ('underwear_color.no', 'underwear_color', 'なし', 168, 39),
  ('underwear_color.vague', 'underwear_color', 'あいまい', 28, 38),
  ('socks_shoes.yes', 'socks_shoes', 'あり', 41, 105),
  ('socks_shoes.no', 'socks_shoes', 'なし', 40, 14),
  ('socks_shoes.vague', 'socks_shoes', 'あいまい', 15, 34),
  ('cold_wear.yes', 'cold_wear', 'あり', 28, 94),
  ('cold_wear.no', 'cold_wear', 'なし', 139, 33),
  ('cold_wear.vague', 'cold_wear', 'あいまい', 28, 33),
  ('uniform_choice.choosable', 'uniform_choice', '選べる', 109, 34),
  ('uniform_choice.not_choosable', 'uniform_choice', '選べない', 52, 135),
  ('makeup.ban', 'makeup', '禁止', 9, 38),
  ('makeup.partly', 'makeup', '一部可', 147, 63),
  ('makeup.free', 'makeup', '自由', 144, 28),
  ('makeup.vague', 'makeup', 'あいまい', 21, 31),
  ('accessories.ban', 'accessories', '禁止', 23, 51),
  ('accessories.partly', 'accessories', '一部可', 125, 44),
  ('accessories.free', 'accessories', '自由', 195, 46),
  ('accessories.vague', 'accessories', 'あいまい', 98, 135),
  ('smartphone.ban', 'smartphone', '禁止', 44, 175),
  ('smartphone.partly', 'smartphone', '一部可', 136, 46),
  ('smartphone.free', 'smartphone', '自由', 131, 33),
  ('part_time_job.ban', 'part_time_job', '禁止', 71, 184),
  ('part_time_job.permit', 'part_time_job', '許可制', 156, 73),
  ('part_time_job.notify', 'part_time_job', '届出制', 103, 32),
  ('part_time_job.free', 'part_time_job', '自由', 43, 19),
  ('motorbike.ban', 'motorbike', '禁止', 63, 161),
  ('motorbike.permit', 'motorbike', '許可制', 81, 35),
  ('motorbike.notify', 'motorbike', '届出制', 112, 34),
  ('motorbike.free', 'motorbike', '自由', 71, 30),
  ('club_required.yes', 'club_required', 'あり', 39, 99),
  ('club_required.no', 'club_required', 'なし', 99, 31);

-- 件数と割合。項目を省くと全部。割合は整数で、合計は必ず100。0件なら null
create function public.get_rule_reactions(p_item_id text default null)
returns table (
  value_id text, item_id text, value_label text,
  keep_count integer, revisit_count integer, total integer, keep_pct integer, revisit_pct integer
)
language sql stable security invoker set search_path = ''
as $$
  select c.value_id, c.item_id, c.value_label, c.keep_count, c.revisit_count, t.total, 100 - t.revisit_pct, t.revisit_pct
  from public.rule_reaction_counts c
  cross join lateral (
    select c.keep_count + c.revisit_count as total,
      round(c.revisit_count * 100.0 / nullif(c.keep_count + c.revisit_count, 0))::integer as revisit_pct
  ) t
  where p_item_id is null or c.item_id = p_item_id
  order by c.value_id;
$$;

-- 反応を1件保存し、その決まりの最新の件数と割合を返す。p_from は今までの反応、p_to は新しい反応（無しは null）
-- 直接の書き込みを許さず、1回に動く件数を1件までにするため、所有者の権限で動かす
create function public.react_to_rule(p_value_id text, p_from text default null, p_to text default null)
returns table (
  value_id text, item_id text, value_label text,
  keep_count integer, revisit_count integer, total integer, keep_pct integer, revisit_pct integer
)
language plpgsql volatile security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if p_from not in ('keep', 'revisit') or p_to not in ('keep', 'revisit') then
    raise exception 'reaction must be keep, revisit or null' using errcode = '22023';
  end if;
  if p_from is not distinct from p_to then
    raise exception 'p_from and p_to must differ' using errcode = '22023';
  end if;

  update public.rule_reaction_counts c set
    keep_count = greatest(0, c.keep_count + (p_to is not distinct from 'keep')::integer - (p_from is not distinct from 'keep')::integer),
    revisit_count = greatest(0, c.revisit_count + (p_to is not distinct from 'revisit')::integer - (p_from is not distinct from 'revisit')::integer)
  where c.value_id = p_value_id;
  if not found then
    raise exception 'unknown value_id' using errcode = '22023';
  end if;

  return query
    select g.* from public.rule_reaction_counts c
    cross join lateral public.get_rule_reactions(c.item_id) g
    where c.value_id = p_value_id and g.value_id = p_value_id;
end;
$$;

revoke execute on function public.get_rule_reactions(text) from public;
revoke execute on function public.react_to_rule(text, text, text) from public;
grant execute on function public.get_rule_reactions(text) to anon, authenticated;
grant execute on function public.react_to_rule(text, text, text) to anon, authenticated;
