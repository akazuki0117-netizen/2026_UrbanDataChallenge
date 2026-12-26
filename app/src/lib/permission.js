/* 教育委員会・学校のページへのリンクを貼ってよいか。許諾を得た都道府県だけリンクを出し、ほかは理由の文を出す。
 * もとは analysis/成果物/教育委員会への問い合わせ文.md の「5. 送った記録」（2026-12-26 の時点）。回答が来たら、ここも直す。
 * 記録の「反対なし」「学校に確認」は、許諾を得たという意味ではないので UNCONFIRMED に入れる */

export const LIST_URL = "https://www.pref.chiba.lg.jp/kyouiku/jisei/seitoshidou/kousoku/ichiran.html"; // 千葉県の校則一覧

// 差し支えない（条件つきを含む）：埼玉・栃木・岐阜・静岡・三重・和歌山
const GRANTED = new Set([9, 11, 21, 22, 24, 30]);
// 利用できない：徳島
const DECLINED = new Set([36]);
// 反対なし：宮城・群馬。学校に確認：青森・山形・大分・鹿児島
const UNCONFIRMED = new Set([2, 4, 6, 10, 44, 46]);

export const LINK_NOTES = {
  pending: "許諾申請中のため未掲載",
  declined: "掲載元の意向により未掲載",
  unconfirmed: "掲載元の許諾を確認できていないため未掲載"
};

// リンクを出せない理由の文。出してよいときは空文字。pref は都道府県コード（1〜47）。残りの県は、送って返事待ち
export function linkNote(pref) {
  if (GRANTED.has(pref)) return "";
  if (DECLINED.has(pref)) return LINK_NOTES.declined;
  if (UNCONFIRMED.has(pref)) return LINK_NOTES.unconfirmed;
  return LINK_NOTES.pending;
}
