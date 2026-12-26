-- 学校マスターにも公開フラグを持たせ、校則を集める対象外の学校（私立・国立）を API から取れないようにする
--   読めるのは、学校の is_public と、その県の prefectures.is_public が、どちらも 1 の学校だけ（行レベルセキュリティ）
--   学校のフラグは設置者だけで決め、県の公開・非公開とは分ける。県を 1 にすれば、その県の公立の学校だけが出る
--   画面のクエリにも同じ条件を付けている（src/api/schoolsController.ts）

alter table public.schools
  add column is_public smallint not null default 0 check (is_public in (0, 1));
comment on column public.schools.is_public is '公開フラグ。1＝公開、0＝非公開（校則を集める対象外の私立・国立）。0 の学校は、基本情報・課程・校則も API から読めない';

update public.schools set is_public = 1 where establishment = '公立';

-- 基本情報・課程・校則のポリシーは schools をたどるので、ここを替えれば一緒に読めなくなる
drop policy "schools_read_public" on public.schools;
create policy "schools_read_public" on public.schools for select to anon, authenticated
  using (is_public = 1 and prefecture_code in (select p.prefecture_code from public.prefectures p where p.is_public = 1));

-- 校則か基本情報のある学校を隠していたら止める
do $$
begin
  if exists (select 1 from public.schools s where s.is_public = 0 and (
      exists (select 1 from public.school_stats t where t.school_id = s.id)
      or exists (select 1 from public.school_courses c join public.school_rules r on r.course_id = c.id where c.school_id = s.id))) then
    raise exception '校則か基本情報のある学校が、非公開になっています';
  end if;
end;
$$;
