-- 全国の校則を入れられるように、元のデータに無い値の空欄（null）を許す。推測では埋めない

-- 学校のデータ（生徒数・入試・進路など）を集めていない県は、2つとも null
alter table public.prefectures alter column stats_scope drop not null, alter column stats_source drop not null;
alter table public.prefectures add constraint prefectures_stats_check check ((stats_scope is null) = (stats_source is null));
comment on column public.prefectures.stats_source is '学校のデータの出典（画面に出す文言）。null は、学校のデータを集めていない県';

alter table public.school_courses alter column course drop not null;
comment on column public.school_courses.course is '全日制・定時制・通信制。null は、元のデータで課程が分からない';

alter table public.school_rules alter column list_url drop not null, alter column checked_on drop not null;
comment on column public.school_rules.list_url is '校則の掲載先。null は、元のデータに無い';
comment on column public.school_rules.checked_on is '文書を見た日（YYYY-MM-DD）。null は、元のデータに無い';
