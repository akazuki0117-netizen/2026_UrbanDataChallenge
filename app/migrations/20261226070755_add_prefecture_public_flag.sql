-- 都道府県マスターに公開フラグを持たせ、非公開の県のデータを API から取れないようにする
--   is_public = 1 の県だけ、その県と、つながる学校・校則などの行を読める（行レベルセキュリティ）
--   切り替えるときは、新しいマイグレーションで is_public を変える。ほかの表やポリシーは直さなくてよい

alter table public.prefectures
  add column is_public smallint not null default 0 check (is_public in (0, 1));
comment on column public.prefectures.is_public is '公開フラグ。1＝公開、0＝非公開。0 の県は、市区町村・学校・校則なども API から読めない';

-- 47都道府県をそろえる。すでにある県の行は変えない
insert into public.prefectures (prefecture_code, name) values
  ('01', '北海道'),
  ('02', '青森県'),
  ('03', '岩手県'),
  ('04', '宮城県'),
  ('05', '秋田県'),
  ('06', '山形県'),
  ('07', '福島県'),
  ('08', '茨城県'),
  ('09', '栃木県'),
  ('10', '群馬県'),
  ('11', '埼玉県'),
  ('12', '千葉県'),
  ('13', '東京都'),
  ('14', '神奈川県'),
  ('15', '新潟県'),
  ('16', '富山県'),
  ('17', '石川県'),
  ('18', '福井県'),
  ('19', '山梨県'),
  ('20', '長野県'),
  ('21', '岐阜県'),
  ('22', '静岡県'),
  ('23', '愛知県'),
  ('24', '三重県'),
  ('25', '滋賀県'),
  ('26', '京都府'),
  ('27', '大阪府'),
  ('28', '兵庫県'),
  ('29', '奈良県'),
  ('30', '和歌山県'),
  ('31', '鳥取県'),
  ('32', '島根県'),
  ('33', '岡山県'),
  ('34', '広島県'),
  ('35', '山口県'),
  ('36', '徳島県'),
  ('37', '香川県'),
  ('38', '愛媛県'),
  ('39', '高知県'),
  ('40', '福岡県'),
  ('41', '佐賀県'),
  ('42', '長崎県'),
  ('43', '熊本県'),
  ('44', '大分県'),
  ('45', '宮崎県'),
  ('46', '鹿児島県'),
  ('47', '沖縄県')
on conflict (prefecture_code) do nothing;

-- はじめに公開するのは千葉県だけ
update public.prefectures set is_public = 1 where prefecture_code = '12';

-- 全行を読めるポリシーを、公開の県の行だけのポリシーに替える
-- 副問い合わせにも相手の表のポリシーが効くので、下の表は上の表で読める行だけをたどる
drop policy "prefectures_read_all" on public.prefectures;
create policy "prefectures_read_public" on public.prefectures for select to anon, authenticated
  using (is_public = 1);

drop policy "cities_read_all" on public.cities;
create policy "cities_read_public" on public.cities for select to anon, authenticated
  using (prefecture_code in (select p.prefecture_code from public.prefectures p where p.is_public = 1));
drop policy "schools_read_all" on public.schools;
create policy "schools_read_public" on public.schools for select to anon, authenticated
  using (prefecture_code in (select p.prefecture_code from public.prefectures p where p.is_public = 1));
drop policy "school_stats_read_all" on public.school_stats;
create policy "school_stats_read_public" on public.school_stats for select to anon, authenticated
  using (school_id in (select s.id from public.schools s));
drop policy "school_courses_read_all" on public.school_courses;
create policy "school_courses_read_public" on public.school_courses for select to anon, authenticated
  using (school_id in (select s.id from public.schools s));
drop policy "school_course_stats_read_all" on public.school_course_stats;
create policy "school_course_stats_read_public" on public.school_course_stats for select to anon, authenticated
  using (course_id in (select c.id from public.school_courses c));
drop policy "school_rules_read_all" on public.school_rules;
create policy "school_rules_read_public" on public.school_rules for select to anon, authenticated
  using (course_id in (select c.id from public.school_courses c));
