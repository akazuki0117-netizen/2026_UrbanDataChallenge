-- 千葉県立高校 教育データセット（CHIBA-HS-EDU-2026.csv）。1行1校。項目コードと項目名は列の説明にある
-- scripts/build_school_migration.py が作った。適用したあとは直さない
create table public.chiba_hs_edu (
  prefecture_code text,
  prefecture text,
  city_code text,
  city text,
  school_code text primary key,
  school_name text not null,
  short_name text not null,
  courses text,
  postal_code text,
  address text,
  latitude double precision,
  longitude double precision,
  location_accuracy text,
  school_district text,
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
  club_participation_pct numeric,
  rules_course text,
  coverage_status text,
  doc_revised text,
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
  political_activity text,
  gender_split text
);

comment on table public.chiba_hs_edu is '千葉県立高校 教育データセット 2026（analysis/dataset/chiba-hs-edu）。null はデータなし・確かめられない';
comment on column public.chiba_hs_edu.prefecture_code is 'A01 都道府県コード';
comment on column public.chiba_hs_edu.prefecture is 'A02 都道府県';
comment on column public.chiba_hs_edu.city_code is 'A03 市区町村コード';
comment on column public.chiba_hs_edu.city is 'A04 市区町村';
comment on column public.chiba_hs_edu.school_code is 'A05 学校コード';
comment on column public.chiba_hs_edu.school_name is 'A06 学校名';
comment on column public.chiba_hs_edu.short_name is 'A07 略称';
comment on column public.chiba_hs_edu.courses is 'A08 課程';
comment on column public.chiba_hs_edu.postal_code is 'A09 郵便番号';
comment on column public.chiba_hs_edu.address is 'A10 所在地';
comment on column public.chiba_hs_edu.latitude is 'A11 緯度（度（世界測地系））';
comment on column public.chiba_hs_edu.longitude is 'A12 経度（度（世界測地系））';
comment on column public.chiba_hs_edu.location_accuracy is 'A13 位置の精度（番地／町字）';
comment on column public.chiba_hs_edu.school_district is 'A14 学区';
comment on column public.chiba_hs_edu.students is 'B01 生徒数（人）';
comment on column public.chiba_hs_edu.male_students is 'B02 男子生徒数（人）';
comment on column public.chiba_hs_edu.female_students is 'B03 女子生徒数（人）';
comment on column public.chiba_hs_edu.female_student_pct is 'B04 女子生徒の割合（%）';
comment on column public.chiba_hs_edu.teachers is 'B05 本務教員数（人）';
comment on column public.chiba_hs_edu.female_teacher_pct is 'B06 女子教員の割合（%）';
comment on column public.chiba_hs_edu.staff is 'B07 本務職員数（人）';
comment on column public.chiba_hs_edu.students_per_teacher is 'B08 本務教員1人当たり生徒数（人）';
comment on column public.chiba_hs_edu.admission_capacity is 'C01 募集定員（人）';
comment on column public.chiba_hs_edu.admission_openings is 'C02 募集人員（人）';
comment on column public.chiba_hs_edu.applicants is 'C03 志願者確定数（人）';
comment on column public.chiba_hs_edu.applicant_ratio is 'C04 倍率（倍）';
comment on column public.chiba_hs_edu.is_ssh is 'C05 SSH指定（1=指定）';
comment on column public.chiba_hs_edu.is_academic_priority is 'C06 進学指導重点校（1=指定）';
comment on column public.chiba_hs_edu.graduation_month is 'D01 進路の卒業年月（年-月）';
comment on column public.chiba_hs_edu.graduates is 'D02 卒業者数（人）';
comment on column public.chiba_hs_edu.university_pct is 'D03 大学進学の割合（%）';
comment on column public.chiba_hs_edu.four_year_university_pct is 'D04 4年制大学進学の割合（%）';
comment on column public.chiba_hs_edu.vocational_school_pct is 'D05 専修学校進学の割合（%）';
comment on column public.chiba_hs_edu.employment_pct is 'D06 就職の割合（%）';
comment on column public.chiba_hs_edu.club_survey_year is 'D07 部活動の調査年度（年度）';
comment on column public.chiba_hs_edu.club_participation_pct is 'D08 部活動の加入率（%（兼部を含み100%を超えることがある））';
comment on column public.chiba_hs_edu.rules_course is 'E01 校則の課程';
comment on column public.chiba_hs_edu.coverage_status is 'E02 校則の文書を読めた範囲（全部／一部／見つからない）';
comment on column public.chiba_hs_edu.doc_revised is 'E03 校則の文書の改定日';
comment on column public.chiba_hs_edu.reason_stated is 'E04 校則：決まりの理由・背景が書いてある（あり/一部/書いていない）';
comment on column public.chiba_hs_edu.revision_procedure is 'E05 校則：見直しの手続きが書いてある（あり/書いていない）';
comment on column public.chiba_hs_edu.student_voice is 'E06 校則：見直しに生徒が関わる（あり/書いていない）';
comment on column public.chiba_hs_edu.guardian_voice is 'E07 校則：見直しに保護者が関わる（あり/書いていない）';
comment on column public.chiba_hs_edu.penalty_stated is 'E08 校則：違反したときの指導・措置が書いてある（あり/書いていない）';
comment on column public.chiba_hs_edu.jige_shomei is 'E09 校則：地毛証明を求める（求める/求めない/書いていない）';
comment on column public.chiba_hs_edu.hair_dye is 'E10 校則：染髪・脱色・パーマ（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.black_dye is 'E11 校則：黒く染め直す指導（あり/なし/書いていない）';
comment on column public.chiba_hs_edu.hairstyle is 'E12 校則：髪型の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.underwear_color is 'E13 校則：下着の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.socks_shoes is 'E14 校則：靴下・靴の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.cold_wear is 'E15 校則：防寒着の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.uniform_choice is 'E16 校則：制服を性別によらず選べる（選べる/選べない/書いていない）';
comment on column public.chiba_hs_edu.makeup is 'E17 校則：化粧（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.accessories is 'E18 校則：ピアス・アクセサリー（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.smartphone is 'E19 校則：スマホの校内での使用（禁止/一部可/自由/書いていない）';
comment on column public.chiba_hs_edu.part_time_job is 'E20 校則：アルバイト（禁止/許可制/届出制/自由/書いていない）';
comment on column public.chiba_hs_edu.motorbike is 'E21 校則：バイク（免許・乗る・通学）（禁止/許可制/届出制/自由/書いていない）';
comment on column public.chiba_hs_edu.club_required is 'E22 校則：部活動の全員加入（あり/なし/書いていない）';
comment on column public.chiba_hs_edu.off_campus is 'E23 校則：学校外の行動の規制（あり/抽象的な表現のみ/書いていない）';
comment on column public.chiba_hs_edu.political_activity is 'E24 校則：選挙運動・政治的活動（校外も禁止/校外は届出制/校内だけ制限/自由/書いていない）';
comment on column public.chiba_hs_edu.gender_split is 'E25 校則：制服以外で男女によって違う決まり（あり/なし）';

-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない
alter table public.chiba_hs_edu enable row level security;
create policy "chiba_hs_edu_read_all" on public.chiba_hs_edu for select to anon, authenticated using (true);
grant select on public.chiba_hs_edu to anon, authenticated;
