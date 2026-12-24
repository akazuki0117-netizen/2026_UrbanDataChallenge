-- 学校のデータの正規化。学校マスター schools の id を軸に、一覧と詳細をつなぐ
--   prefectures ← cities ← schools ← school_stats（学校全体の値。1校1行）
--                          schools ← school_courses（課程）← school_course_stats（課程ごとの生徒数・入試）
--                                                          ← school_rules（課程ごとの校則・文書）
-- 元の3つの表（chiba_hs_edu・chiba_hs_fulltime・chiba_kousoku_items）から移し、全セルの一致を確かめてから消す

create table public.prefectures (
  prefecture_code text primary key,
  name text not null unique
);
create table public.cities (
  city_code text primary key,
  prefecture_code text not null references public.prefectures (prefecture_code),
  name text not null
);
create index cities_prefecture_code_idx on public.cities (prefecture_code);

create table public.schools (
  id integer generated always as identity primary key,
  school_code text not null unique,
  school_name text not null,
  short_name text not null,
  city_code text not null references public.cities (city_code),
  postal_code text,
  address text,
  latitude double precision,
  longitude double precision,
  location_accuracy text,
  school_district text
);
create index schools_city_code_idx on public.schools (city_code);

create table public.school_stats (
  school_id integer primary key references public.schools (id),
  students integer,
  male_students integer,
  female_students integer,
  female_student_pct numeric,
  teachers integer,
  female_teacher_pct numeric,
  staff integer,
  students_per_teacher numeric,
  admission_capacity integer,
  admission_openings integer,
  applicants integer,
  applicant_ratio numeric,
  is_ssh integer,
  is_academic_priority integer,
  graduation_month text,
  graduates integer,
  university_pct numeric,
  four_year_university_pct numeric,
  vocational_school_pct numeric,
  employment_pct numeric,
  club_survey_year text,
  club_participation_pct numeric
);

create table public.school_courses (
  id integer generated always as identity primary key,
  school_id integer not null references public.schools (id),
  course text not null check (course in ('全日制', '定時制', '通信制')),
  school_no text not null unique,
  is_main boolean not null,
  is_offered boolean not null,
  unique (school_id, course)
);
create unique index school_courses_main_idx on public.school_courses (school_id) where is_main;

create table public.school_course_stats (
  course_id integer primary key references public.school_courses (id),
  students integer not null,
  male_students integer not null,
  female_students integer not null,
  female_student_pct numeric not null,
  admission_capacity integer not null,
  admission_openings integer not null,
  applicants integer not null,
  applicant_ratio numeric not null
);

create table public.school_rules (
  course_id integer primary key references public.school_courses (id),
  list_url text not null,
  doc_url text,
  doc_title text,
  doc_format text,
  doc_revised text,
  checked_on date not null,
  coverage_status text not null,
  coverage_note text,
  link_direct text,
  revised_after_notice text,
  reason_stated text,
  revision_procedure text,
  student_voice text,
  guardian_voice text,
  penalty_stated text,
  jige_shomei text,
  hair_dye text,
  black_dye text,
  hairstyle text,
  underwear_color text,
  socks_shoes text,
  cold_wear text,
  uniform_choice text,
  makeup text,
  accessories text,
  smartphone text,
  part_time_job text,
  motorbike text,
  club_required text,
  off_campus text,
  off_campus_kinds text,
  political_activity text,
  gender_split text,
  evidence text
);

comment on table public.prefectures is '都道府県マスター';
comment on table public.cities is '市区町村マスター';
comment on table public.schools is '学校マスター。1行＝1校。ほかの表は id でつなぐ';
comment on table public.school_stats is '学校全体の値（生徒数・教員・入試・進路など。定時制も含む）。1行＝1校';
comment on table public.school_courses is '学校の課程。1行＝1校×1課程';
comment on table public.school_course_stats is '課程ごとの生徒数・入試。いまは全日制だけ';
comment on table public.school_rules is '校則データ v1.1。1行＝1校×1課程。null は確かめられない。書いていない、とは別';
comment on column public.schools.id is '学校マスターの ID';
comment on column public.school_courses.school_no is '県の校則一覧の番号（001・定01・通017）';
comment on column public.school_courses.is_main is '画面に校則を出す課程（1校に1つ）';
comment on column public.school_courses.is_offered is '県の学校データ（CHIBA-HS-EDU-2026）にある課程か。佐倉南の全日制だけ、校則の文書はあるが学校データに無いので false';
comment on column public.schools.school_code is 'A05 学校コード';
comment on column public.schools.school_name is 'A06 学校名';
comment on column public.schools.short_name is 'A07 略称';
comment on column public.schools.postal_code is 'A09 郵便番号';
comment on column public.schools.address is 'A10 所在地';
comment on column public.schools.latitude is 'A11 緯度（度（世界測地系））';
comment on column public.schools.longitude is 'A12 経度（度（世界測地系））';
comment on column public.schools.location_accuracy is 'A13 位置の精度（番地／町字）';
comment on column public.schools.school_district is 'A14 学区';
comment on column public.school_stats.students is 'B01 生徒数（人）';
comment on column public.school_stats.male_students is 'B02 男子生徒数（人）';
comment on column public.school_stats.female_students is 'B03 女子生徒数（人）';
comment on column public.school_stats.female_student_pct is 'B04 女子生徒の割合（%）';
comment on column public.school_stats.teachers is 'B05 本務教員数（人）';
comment on column public.school_stats.female_teacher_pct is 'B06 女子教員の割合（%）';
comment on column public.school_stats.staff is 'B07 本務職員数（人）';
comment on column public.school_stats.students_per_teacher is 'B08 本務教員1人当たり生徒数（人）';
comment on column public.school_stats.admission_capacity is 'C01 募集定員（人）';
comment on column public.school_stats.admission_openings is 'C02 募集人員（人）';
comment on column public.school_stats.applicants is 'C03 志願者確定数（人）';
comment on column public.school_stats.applicant_ratio is 'C04 倍率（倍）';
comment on column public.school_stats.is_ssh is 'C05 SSH指定（1=指定）';
comment on column public.school_stats.is_academic_priority is 'C06 進学指導重点校（1=指定）';
comment on column public.school_stats.graduation_month is 'D01 進路の卒業年月（年-月）';
comment on column public.school_stats.graduates is 'D02 卒業者数（人）';
comment on column public.school_stats.university_pct is 'D03 大学進学の割合（%）';
comment on column public.school_stats.four_year_university_pct is 'D04 4年制大学進学の割合（%）';
comment on column public.school_stats.vocational_school_pct is 'D05 専修学校進学の割合（%）';
comment on column public.school_stats.employment_pct is 'D06 就職の割合（%）';
comment on column public.school_stats.club_survey_year is 'D07 部活動の調査年度（年度）';
comment on column public.school_stats.club_participation_pct is 'D08 部活動の加入率（%（兼部を含み100%を超えることがある））';
comment on column public.school_rules.list_url is '県の一覧の掲載先';
comment on column public.school_rules.doc_url is '校則の文書の URL（複数は ; で区切り、最初に本体）';
comment on column public.school_rules.doc_title is '文書の名前の種類（生徒指導規程/生徒心得/校則/生徒手帳/その他。本体の文書）';
comment on column public.school_rules.doc_format is '文書の形式（テキストPDF/画像PDF/ウェブページ/その他。本体の文書）';
comment on column public.school_rules.doc_revised is '最新の制定・改訂日（YYYY-MM-DD・YYYY-MM・YYYY・YYYY年度・書いていない）';
comment on column public.school_rules.checked_on is '文書を見た日（YYYY-MM-DD）';
comment on column public.school_rules.coverage_status is '文書をどこまで読めたか（全部/一部/見つからない）';
comment on column public.school_rules.coverage_note is '一部・見つからないの理由（本文は書かない）';
comment on column public.school_rules.link_direct is '県の一覧のリンクが校則の文書に直接つながるか（はい/いいえ/リンク切れ）';
comment on column public.school_rules.revised_after_notice is '県教委の通知（2024-02-29）の後に改訂したか（はい/いいえ/分からない。doc_revised からスクリプトが入れる（人は書かない））';
comment on column public.school_rules.reason_stated is '決まりの理由・背景が書いてある（あり/一部/書いていない）';
comment on column public.school_rules.revision_procedure is '見直しの手続きが書いてある（あり/書いていない）';
comment on column public.school_rules.student_voice is '見直しに生徒が関わる（あり/書いていない）';
comment on column public.school_rules.guardian_voice is '見直しに保護者が関わる（あり/書いていない）';
comment on column public.school_rules.penalty_stated is '違反したときの指導・措置が書いてある（あり/書いていない）';
comment on column public.school_rules.jige_shomei is '地毛証明を求める（求める/求めない/書いていない）';
comment on column public.school_rules.hair_dye is '染髪・脱色・パーマ（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.black_dye is '黒く染め直す指導（あり/なし/書いていない）';
comment on column public.school_rules.hairstyle is '髪型の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.underwear_color is '下着の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.socks_shoes is '靴下・靴の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.cold_wear is '防寒着の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.uniform_choice is '制服を性別によらず選べる（選べる/選べない/書いていない）';
comment on column public.school_rules.makeup is '化粧（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.accessories is 'ピアス・アクセサリー（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.smartphone is 'スマホの校内での使用（禁止/一部可/自由/書いていない。許可・場面の限定は一部可）';
comment on column public.school_rules.part_time_job is 'アルバイト（禁止/許可制/届出制/自由/書いていない）';
comment on column public.school_rules.motorbike is 'バイク（免許・乗る・通学）（禁止/許可制/届出制/自由/書いていない。いちばん強い規制）';
comment on column public.school_rules.club_required is '部活動の全員加入（あり/なし/書いていない）';
comment on column public.school_rules.off_campus is '学校外の行動の規制（あり/抽象的な表現のみ/書いていない）';
comment on column public.school_rules.off_campus_kinds is '学校外の行動の規制の内訳（外泊・夜間/場所/異性交際/SNS。; で区切って複数。off_campus=あり のときだけ）';
comment on column public.school_rules.political_activity is '選挙運動・政治的活動（校外も禁止/校外は届出制/校内だけ制限/自由/書いていない）';
comment on column public.school_rules.gender_split is '制服以外で男女によって違う決まり（あり/なし。なし は根拠の場所が要らない）';
comment on column public.school_rules.evidence is '根拠の場所（列名=場所 を ; で区切る。場所は p.4・2:p.4（doc_url の2番目）・第12条・本文（ウェブページ）。本文は書かない）';

-- 元の表から移す。id は学校コードの順
insert into public.prefectures (prefecture_code, name)
  select distinct prefecture_code, prefecture from public.chiba_hs_edu;
insert into public.cities (city_code, prefecture_code, name)
  select distinct city_code, prefecture_code, city from public.chiba_hs_edu;
insert into public.schools (school_code, school_name, short_name, city_code, postal_code, address, latitude, longitude, location_accuracy, school_district)
  select school_code, school_name, short_name, city_code, postal_code, address, latitude, longitude, location_accuracy, school_district
  from public.chiba_hs_edu order by school_code;
insert into public.school_stats (school_id, students, male_students, female_students, female_student_pct, teachers, female_teacher_pct, staff, students_per_teacher, admission_capacity, admission_openings, applicants, applicant_ratio, is_ssh, is_academic_priority, graduation_month, graduates, university_pct, four_year_university_pct, vocational_school_pct, employment_pct, club_survey_year, club_participation_pct)
  select s.id, e.students, e.male_students, e.female_students, e.female_student_pct, e.teachers, e.female_teacher_pct, e.staff, e.students_per_teacher, e.admission_capacity, e.admission_openings, e.applicants, e.applicant_ratio, e.is_ssh, e.is_academic_priority, e.graduation_month, e.graduates, e.university_pct, e.four_year_university_pct, e.vocational_school_pct, e.employment_pct, e.club_survey_year, e.club_participation_pct
  from public.chiba_hs_edu e join public.schools s using (school_code);
insert into public.school_courses (school_id, course, school_no, is_main, is_offered)
  select s.id, k.course, k.school_no, k.course = e.rules_course, k.course = any (string_to_array(e.courses, '・'))
  from public.chiba_kousoku_items k join public.schools s using (school_code) join public.chiba_hs_edu e using (school_code)
  order by s.id, k.course;
insert into public.school_course_stats (course_id, students, male_students, female_students, female_student_pct, admission_capacity, admission_openings, applicants, applicant_ratio)
  select m.id, f.students, f.male_students, f.female_students, f.female_student_pct, f.admission_capacity, f.admission_openings, f.applicants, f.applicant_ratio
  from public.chiba_hs_fulltime f join public.schools s using (school_code) join public.school_courses m on m.school_id = s.id and m.course = '全日制';
insert into public.school_rules (course_id, list_url, doc_url, doc_title, doc_format, doc_revised, checked_on, coverage_status, coverage_note, link_direct, revised_after_notice, reason_stated, revision_procedure, student_voice, guardian_voice, penalty_stated, jige_shomei, hair_dye, black_dye, hairstyle, underwear_color, socks_shoes, cold_wear, uniform_choice, makeup, accessories, smartphone, part_time_job, motorbike, club_required, off_campus, off_campus_kinds, political_activity, gender_split, evidence)
  select m.id, k.list_url, k.doc_url, k.doc_title, k.doc_format, k.doc_revised, k.checked_on, k.coverage_status, k.coverage_note, k.link_direct, k.revised_after_notice, k.reason_stated, k.revision_procedure, k.student_voice, k.guardian_voice, k.penalty_stated, k.jige_shomei, k.hair_dye, k.black_dye, k.hairstyle, k.underwear_color, k.socks_shoes, k.cold_wear, k.uniform_choice, k.makeup, k.accessories, k.smartphone, k.part_time_job, k.motorbike, k.club_required, k.off_campus, k.off_campus_kinds, k.political_activity, k.gender_split, k.evidence
  from public.chiba_kousoku_items k join public.school_courses m using (school_no);

-- 新しい表から元の3つの表を組み立て直し、全セルが同じことを確かめる。違えばエラーにして、全体を取り消す
do $$
begin
  if exists ((select c.prefecture_code as prefecture_code, p.name as prefecture, s.city_code as city_code, c.name as city, s.school_code, s.school_name, s.short_name, (select string_agg(o.course, '・' order by o.course) from public.school_courses o where o.school_id = s.id and o.is_offered) as courses, s.postal_code, s.address, s.latitude, s.longitude, s.location_accuracy, s.school_district, t.students, t.male_students, t.female_students, t.female_student_pct, t.teachers, t.female_teacher_pct, t.staff, t.students_per_teacher, t.admission_capacity, t.admission_openings, t.applicants, t.applicant_ratio, t.is_ssh, t.is_academic_priority, t.graduation_month, t.graduates, t.university_pct, t.four_year_university_pct, t.vocational_school_pct, t.employment_pct, t.club_survey_year, t.club_participation_pct, m.course as rules_course, r.coverage_status, r.doc_revised, r.reason_stated, r.revision_procedure, r.student_voice, r.guardian_voice, r.penalty_stated, r.jige_shomei, r.hair_dye, r.black_dye, r.hairstyle, r.underwear_color, r.socks_shoes, r.cold_wear, r.uniform_choice, r.makeup, r.accessories, r.smartphone, r.part_time_job, r.motorbike, r.club_required, r.off_campus, r.political_activity, r.gender_split
    from public.schools s join public.cities c on c.city_code = s.city_code join public.prefectures p on p.prefecture_code = c.prefecture_code
    join public.school_stats t on t.school_id = s.id
    join public.school_courses m on m.school_id = s.id and m.is_main join public.school_rules r on r.course_id = m.id) except (select prefecture_code, prefecture, city_code, city, school_code, school_name, short_name, courses, postal_code, address, latitude, longitude, location_accuracy, school_district, students, male_students, female_students, female_student_pct, teachers, female_teacher_pct, staff, students_per_teacher, admission_capacity, admission_openings, applicants, applicant_ratio, is_ssh, is_academic_priority, graduation_month, graduates, university_pct, four_year_university_pct, vocational_school_pct, employment_pct, club_survey_year, club_participation_pct, rules_course, coverage_status, doc_revised, reason_stated, revision_procedure, student_voice, guardian_voice, penalty_stated, jige_shomei, hair_dye, black_dye, hairstyle, underwear_color, socks_shoes, cold_wear, uniform_choice, makeup, accessories, smartphone, part_time_job, motorbike, club_required, off_campus, political_activity, gender_split from public.chiba_hs_edu)) or exists ((select prefecture_code, prefecture, city_code, city, school_code, school_name, short_name, courses, postal_code, address, latitude, longitude, location_accuracy, school_district, students, male_students, female_students, female_student_pct, teachers, female_teacher_pct, staff, students_per_teacher, admission_capacity, admission_openings, applicants, applicant_ratio, is_ssh, is_academic_priority, graduation_month, graduates, university_pct, four_year_university_pct, vocational_school_pct, employment_pct, club_survey_year, club_participation_pct, rules_course, coverage_status, doc_revised, reason_stated, revision_procedure, student_voice, guardian_voice, penalty_stated, jige_shomei, hair_dye, black_dye, hairstyle, underwear_color, socks_shoes, cold_wear, uniform_choice, makeup, accessories, smartphone, part_time_job, motorbike, club_required, off_campus, political_activity, gender_split from public.chiba_hs_edu) except (select c.prefecture_code as prefecture_code, p.name as prefecture, s.city_code as city_code, c.name as city, s.school_code, s.school_name, s.short_name, (select string_agg(o.course, '・' order by o.course) from public.school_courses o where o.school_id = s.id and o.is_offered) as courses, s.postal_code, s.address, s.latitude, s.longitude, s.location_accuracy, s.school_district, t.students, t.male_students, t.female_students, t.female_student_pct, t.teachers, t.female_teacher_pct, t.staff, t.students_per_teacher, t.admission_capacity, t.admission_openings, t.applicants, t.applicant_ratio, t.is_ssh, t.is_academic_priority, t.graduation_month, t.graduates, t.university_pct, t.four_year_university_pct, t.vocational_school_pct, t.employment_pct, t.club_survey_year, t.club_participation_pct, m.course as rules_course, r.coverage_status, r.doc_revised, r.reason_stated, r.revision_procedure, r.student_voice, r.guardian_voice, r.penalty_stated, r.jige_shomei, r.hair_dye, r.black_dye, r.hairstyle, r.underwear_color, r.socks_shoes, r.cold_wear, r.uniform_choice, r.makeup, r.accessories, r.smartphone, r.part_time_job, r.motorbike, r.club_required, r.off_campus, r.political_activity, r.gender_split
    from public.schools s join public.cities c on c.city_code = s.city_code join public.prefectures p on p.prefecture_code = c.prefecture_code
    join public.school_stats t on t.school_id = s.id
    join public.school_courses m on m.school_id = s.id and m.is_main join public.school_rules r on r.course_id = m.id)) then
    raise exception 'chiba_hs_edu が元の表と一致しません';
  end if;
  if exists ((select m.school_no, m.course, s.school_code, s.school_name, s.short_name, r.list_url, r.doc_url, r.doc_title, r.doc_format, r.doc_revised, r.checked_on, r.coverage_status, r.coverage_note, r.link_direct, r.revised_after_notice, r.reason_stated, r.revision_procedure, r.student_voice, r.guardian_voice, r.penalty_stated, r.jige_shomei, r.hair_dye, r.black_dye, r.hairstyle, r.underwear_color, r.socks_shoes, r.cold_wear, r.uniform_choice, r.makeup, r.accessories, r.smartphone, r.part_time_job, r.motorbike, r.club_required, r.off_campus, r.off_campus_kinds, r.political_activity, r.gender_split, r.evidence from public.school_rules r join public.school_courses m on m.id = r.course_id join public.schools s on s.id = m.school_id) except (select school_no, course, school_code, school_name, short_name, list_url, doc_url, doc_title, doc_format, doc_revised, checked_on, coverage_status, coverage_note, link_direct, revised_after_notice, reason_stated, revision_procedure, student_voice, guardian_voice, penalty_stated, jige_shomei, hair_dye, black_dye, hairstyle, underwear_color, socks_shoes, cold_wear, uniform_choice, makeup, accessories, smartphone, part_time_job, motorbike, club_required, off_campus, off_campus_kinds, political_activity, gender_split, evidence from public.chiba_kousoku_items)) or exists ((select school_no, course, school_code, school_name, short_name, list_url, doc_url, doc_title, doc_format, doc_revised, checked_on, coverage_status, coverage_note, link_direct, revised_after_notice, reason_stated, revision_procedure, student_voice, guardian_voice, penalty_stated, jige_shomei, hair_dye, black_dye, hairstyle, underwear_color, socks_shoes, cold_wear, uniform_choice, makeup, accessories, smartphone, part_time_job, motorbike, club_required, off_campus, off_campus_kinds, political_activity, gender_split, evidence from public.chiba_kousoku_items) except (select m.school_no, m.course, s.school_code, s.school_name, s.short_name, r.list_url, r.doc_url, r.doc_title, r.doc_format, r.doc_revised, r.checked_on, r.coverage_status, r.coverage_note, r.link_direct, r.revised_after_notice, r.reason_stated, r.revision_procedure, r.student_voice, r.guardian_voice, r.penalty_stated, r.jige_shomei, r.hair_dye, r.black_dye, r.hairstyle, r.underwear_color, r.socks_shoes, r.cold_wear, r.uniform_choice, r.makeup, r.accessories, r.smartphone, r.part_time_job, r.motorbike, r.club_required, r.off_campus, r.off_campus_kinds, r.political_activity, r.gender_split, r.evidence from public.school_rules r join public.school_courses m on m.id = r.course_id join public.schools s on s.id = m.school_id)) then
    raise exception 'chiba_kousoku_items が元の表と一致しません';
  end if;
  if exists ((select s.school_code, x.students, x.male_students, x.female_students, x.female_student_pct, x.admission_capacity, x.admission_openings, x.applicants, x.applicant_ratio from public.school_course_stats x join public.school_courses m on m.id = x.course_id and m.course = '全日制' join public.schools s on s.id = m.school_id) except (select school_code, students, male_students, female_students, female_student_pct, admission_capacity, admission_openings, applicants, applicant_ratio from public.chiba_hs_fulltime)) or exists ((select school_code, students, male_students, female_students, female_student_pct, admission_capacity, admission_openings, applicants, applicant_ratio from public.chiba_hs_fulltime) except (select s.school_code, x.students, x.male_students, x.female_students, x.female_student_pct, x.admission_capacity, x.admission_openings, x.applicants, x.applicant_ratio from public.school_course_stats x join public.school_courses m on m.id = x.course_id and m.course = '全日制' join public.schools s on s.id = m.school_id)) then
    raise exception 'chiba_hs_fulltime が元の表と一致しません';
  end if;
end;
$$;

drop table public.chiba_hs_fulltime;
drop table public.chiba_kousoku_items;
drop table public.chiba_hs_edu;

-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない
alter table public.prefectures enable row level security;
create policy "prefectures_read_all" on public.prefectures for select to anon, authenticated using (true);
grant select on public.prefectures to anon, authenticated;
alter table public.cities enable row level security;
create policy "cities_read_all" on public.cities for select to anon, authenticated using (true);
grant select on public.cities to anon, authenticated;
alter table public.schools enable row level security;
create policy "schools_read_all" on public.schools for select to anon, authenticated using (true);
grant select on public.schools to anon, authenticated;
alter table public.school_stats enable row level security;
create policy "school_stats_read_all" on public.school_stats for select to anon, authenticated using (true);
grant select on public.school_stats to anon, authenticated;
alter table public.school_courses enable row level security;
create policy "school_courses_read_all" on public.school_courses for select to anon, authenticated using (true);
grant select on public.school_courses to anon, authenticated;
alter table public.school_course_stats enable row level security;
create policy "school_course_stats_read_all" on public.school_course_stats for select to anon, authenticated using (true);
grant select on public.school_course_stats to anon, authenticated;
alter table public.school_rules enable row level security;
create policy "school_rules_read_all" on public.school_rules for select to anon, authenticated using (true);
grant select on public.school_rules to anon, authenticated;
