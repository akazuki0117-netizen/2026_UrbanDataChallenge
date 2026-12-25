-- 都道府県をキーにして学校を扱えるようにする。県を足すときは、画面のコードではなく prefectures に1行足す

-- 県ごとに違うこと（値の数え方と出典）を、都道府県マスターに持たせる
alter table public.prefectures
  add column stats_scope text not null default '全日制' check (stats_scope in ('全日制', '学校全体')),
  add column stats_source text;
update public.prefectures set stats_source = '千葉県教育委員会の公表値' where prefecture_code = '12';
alter table public.prefectures alter column stats_scope drop default, alter column stats_source set not null;
comment on column public.prefectures.stats_scope is '画面に出す生徒数・入試の数え方。全日制＝school_course_stats の全日制の値、学校全体＝school_stats の値（全課程の合計）';
comment on column public.prefectures.stats_source is '学校のデータの出典（画面に出す文言）';

-- 学校に都道府県コードを持たせる。市区町村の都道府県と食い違わないように、2つの列の組で cities につなぐ
alter table public.cities add constraint cities_code_prefecture_key unique (city_code, prefecture_code);
alter table public.schools add column prefecture_code text references public.prefectures (prefecture_code);
update public.schools s set prefecture_code = c.prefecture_code from public.cities c where c.city_code = s.city_code;
alter table public.schools alter column prefecture_code set not null;
alter table public.schools drop constraint schools_city_code_fkey;
alter table public.schools add constraint schools_city_fkey
  foreign key (city_code, prefecture_code) references public.cities (city_code, prefecture_code);
create index schools_prefecture_code_idx on public.schools (prefecture_code);
comment on column public.schools.prefecture_code is 'A01 都道府県コード。県ごとに学校を取るときのキー';

-- 略称と、県の校則一覧の番号は、千葉県にしか無い
alter table public.schools alter column short_name drop not null;
alter table public.school_courses alter column school_no drop not null;
comment on column public.school_courses.school_no is '県の校則一覧の番号（001・定01・通017）。番号の無い県は null';
comment on column public.school_courses.is_main is 'その学校を代表する課程（1校に1つ）。校則があれば、画面にはこの課程の校則を出す';

alter table public.school_stats add column successful_applicants integer;
comment on column public.school_stats.successful_applicants is 'C07 合格者数（人）。千葉県のデータには無い';
