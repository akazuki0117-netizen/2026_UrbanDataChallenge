-- 千葉県立高校 校則データ（kousoku_items.csv）。1行＝1校×1課程
-- 学校のテーブルとは school_code = chiba_hs_edu.school_code でつなぐ。画面と同じ課程の行は course = chiba_hs_edu.rules_course
-- scripts/build_kousoku_migration.py が作った。適用したあとは直さない
create table public.chiba_kousoku_items (
  school_no text not null,
  course text not null,
  school_code text not null,
  school_name text not null,
  short_name text not null,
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
  evidence text,
  primary key (school_no, course),
  unique (school_code, course),
  foreign key (school_code) references public.chiba_hs_edu (school_code)
);

comment on table public.chiba_kousoku_items is '千葉県立高校 校則データ v1.1（analysis/dataset/chiba-kousoku-data）。null は確かめられない。書いていない、とは別';
comment on column public.chiba_kousoku_items.school_no is '校則一覧番号（文字列で読む（001・定01・通017）。course と合わせて主キー）';
comment on column public.chiba_kousoku_items.course is '課程（全日制/定時制/通信制）';
comment on column public.chiba_kousoku_items.school_code is '文部科学省の学校コード（13桁。学校単位（定時制・通信制は全日制と同じ））';
comment on column public.chiba_kousoku_items.school_name is '学校名';
comment on column public.chiba_kousoku_items.short_name is '略称（県の一覧の表記）';
comment on column public.chiba_kousoku_items.list_url is '県の一覧の掲載先';
comment on column public.chiba_kousoku_items.doc_url is '校則の文書の URL（複数は ; で区切り、最初に本体）';
comment on column public.chiba_kousoku_items.doc_title is '文書の名前の種類（生徒指導規程/生徒心得/校則/生徒手帳/その他。本体の文書）';
comment on column public.chiba_kousoku_items.doc_format is '文書の形式（テキストPDF/画像PDF/ウェブページ/その他。本体の文書）';
comment on column public.chiba_kousoku_items.doc_revised is '最新の制定・改訂日（YYYY-MM-DD・YYYY-MM・YYYY・YYYY年度・書いていない）';
comment on column public.chiba_kousoku_items.checked_on is '文書を見た日（YYYY-MM-DD）';
comment on column public.chiba_kousoku_items.coverage_status is '文書をどこまで読めたか（全部/一部/見つからない）';
comment on column public.chiba_kousoku_items.coverage_note is '一部・見つからないの理由（本文は書かない）';
comment on column public.chiba_kousoku_items.link_direct is '県の一覧のリンクが校則の文書に直接つながるか（はい/いいえ/リンク切れ）';
comment on column public.chiba_kousoku_items.revised_after_notice is '県教委の通知（2024-02-29）の後に改訂したか（はい/いいえ/分からない。doc_revised からスクリプトが入れる（人は書かない））';
comment on column public.chiba_kousoku_items.reason_stated is '決まりの理由・背景が書いてある（あり/一部/書いていない）';
comment on column public.chiba_kousoku_items.revision_procedure is '見直しの手続きが書いてある（あり/書いていない）';
comment on column public.chiba_kousoku_items.student_voice is '見直しに生徒が関わる（あり/書いていない）';
comment on column public.chiba_kousoku_items.guardian_voice is '見直しに保護者が関わる（あり/書いていない）';
comment on column public.chiba_kousoku_items.penalty_stated is '違反したときの指導・措置が書いてある（あり/書いていない）';
comment on column public.chiba_kousoku_items.jige_shomei is '地毛証明を求める（求める/求めない/書いていない）';
comment on column public.chiba_kousoku_items.hair_dye is '染髪・脱色・パーマ（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.black_dye is '黒く染め直す指導（あり/なし/書いていない）';
comment on column public.chiba_kousoku_items.hairstyle is '髪型の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.underwear_color is '下着の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.socks_shoes is '靴下・靴の色・形の指定（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.cold_wear is '防寒着の制限（あり/なし/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.uniform_choice is '制服を性別によらず選べる（選べる/選べない/書いていない）';
comment on column public.chiba_kousoku_items.makeup is '化粧（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.accessories is 'ピアス・アクセサリー（禁止/一部可/自由/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.smartphone is 'スマホの校内での使用（禁止/一部可/自由/書いていない。許可・場面の限定は一部可）';
comment on column public.chiba_kousoku_items.part_time_job is 'アルバイト（禁止/許可制/届出制/自由/書いていない）';
comment on column public.chiba_kousoku_items.motorbike is 'バイク（免許・乗る・通学）（禁止/許可制/届出制/自由/書いていない。いちばん強い規制）';
comment on column public.chiba_kousoku_items.club_required is '部活動の全員加入（あり/なし/書いていない）';
comment on column public.chiba_kousoku_items.off_campus is '学校外の行動の規制（あり/抽象的な表現のみ/書いていない）';
comment on column public.chiba_kousoku_items.off_campus_kinds is '学校外の行動の規制の内訳（外泊・夜間/場所/異性交際/SNS。; で区切って複数。off_campus=あり のときだけ）';
comment on column public.chiba_kousoku_items.political_activity is '選挙運動・政治的活動（校外も禁止/校外は届出制/校内だけ制限/自由/書いていない）';
comment on column public.chiba_kousoku_items.gender_split is '制服以外で男女によって違う決まり（あり/なし。なし は根拠の場所が要らない）';
comment on column public.chiba_kousoku_items.evidence is '根拠の場所（列名=場所 を ; で区切る。場所は p.4・2:p.4（doc_url の2番目）・第12条・本文（ウェブページ）。本文は書かない）';

-- 公開済みのデータなので、だれでも全行を読める。書き込みの権限は付けない
alter table public.chiba_kousoku_items enable row level security;
create policy "chiba_kousoku_items_read_all" on public.chiba_kousoku_items for select to anon, authenticated using (true);
grant select on public.chiba_kousoku_items to anon, authenticated;
