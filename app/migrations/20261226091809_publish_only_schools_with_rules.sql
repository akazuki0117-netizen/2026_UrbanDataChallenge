-- 学校の公開フラグを「画面に出す校則（全日制）が DB にある学校だけ 1」にそろえる。画面で「—」になる、校則の無い学校を API から取れないようにする
--   20261226084000 は設置者（公立）だけで決めていたので、校則の無い公立の学校も 1 になっていた
--   画面のクエリの条件（schools.is_public と prefectures.is_public が、どちらも 1）と、行レベルセキュリティは変えない
--   39県の学校にも同じ決まりを当てる。県のフラグは 0 のままなので、画面にも API にも出ない

update public.schools s set is_public = t.flag
from (
  select x.id, (exists (
    select 1 from public.school_courses c join public.school_rules r on r.course_id = c.id
    where c.school_id = x.id and c.is_main and c.course = '全日制'
  ))::int::smallint as flag
  from public.schools x
) t
where t.id = s.id and s.is_public <> t.flag;

comment on column public.schools.is_public is '公開フラグ。1＝公開（全日制の校則が DB にある学校）、0＝非公開（校則が無い、定時制・通信制の校則だけ、私立・国立）。0 の学校は、基本情報・課程・校則も API から読めない';

-- 公開の県で出る学校が、校則のある454校（千葉119・ほか6県335）と合わなければ止める
do $$
declare
  shown integer;
begin
  select count(*) into shown from public.schools s join public.prefectures p using (prefecture_code) where s.is_public = 1 and p.is_public = 1;
  if shown <> 454 then
    raise exception '公開の学校が454校ではありません（%校）', shown;
  end if;
end;
$$;
