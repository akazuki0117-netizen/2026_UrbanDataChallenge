-- 「書いていない」（決まりが文書に無いこと）にも反応できるように、18項目に1行ずつ足す
-- 見本の数は入れない（0件）。今ある行の件数は変えない
insert into public.rule_reaction_counts (value_id, item_id, value_label, keep_count, revisit_count) values
  ('reason_stated.unwritten', 'reason_stated', '書いていない', 0, 0),
  ('revision_procedure.unwritten', 'revision_procedure', '書いていない', 0, 0),
  ('student_voice.unwritten', 'student_voice', '書いていない', 0, 0),
  ('penalty_stated.unwritten', 'penalty_stated', '書いていない', 0, 0),
  ('jige_shomei.unwritten', 'jige_shomei', '書いていない', 0, 0),
  ('hair_dye.unwritten', 'hair_dye', '書いていない', 0, 0),
  ('black_dye.unwritten', 'black_dye', '書いていない', 0, 0),
  ('hairstyle.unwritten', 'hairstyle', '書いていない', 0, 0),
  ('underwear_color.unwritten', 'underwear_color', '書いていない', 0, 0),
  ('socks_shoes.unwritten', 'socks_shoes', '書いていない', 0, 0),
  ('cold_wear.unwritten', 'cold_wear', '書いていない', 0, 0),
  ('uniform_choice.unwritten', 'uniform_choice', '書いていない', 0, 0),
  ('makeup.unwritten', 'makeup', '書いていない', 0, 0),
  ('accessories.unwritten', 'accessories', '書いていない', 0, 0),
  ('smartphone.unwritten', 'smartphone', '書いていない', 0, 0),
  ('part_time_job.unwritten', 'part_time_job', '書いていない', 0, 0),
  ('motorbike.unwritten', 'motorbike', '書いていない', 0, 0),
  ('club_required.unwritten', 'club_required', '書いていない', 0, 0);
