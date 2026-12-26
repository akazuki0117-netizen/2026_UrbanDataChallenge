-- 反応の件数から見本の数を外す。画面に「◯人」と出すのは、実際に押された反応（rule_reactions）だけにする
update public.rule_reaction_counts set keep_count = 0, revisit_count = 0;
comment on column public.rule_reaction_counts.keep_count is '件数に足す数。見本の数を外したので、いまは 0';
comment on column public.rule_reaction_counts.revisit_count is '件数に足す数。見本の数を外したので、いまは 0';
