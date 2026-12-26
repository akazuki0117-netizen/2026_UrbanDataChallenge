/* 決まりへの反応の件数。DB の関数2つ（migrations/ の get_rule_reactions・set_rule_reaction）を呼ぶ。
 * 送るのは決まりの ID・反応の種類と、このブラウザのランダムな番号だけ。学校や押した人は送らない */
import { backend } from "./client.ts";
import type { ReactionKind } from "../types.ts";

const TIMEOUT_MS = 10000;

async function call(name: string, args: Record<string, string | null>): Promise<unknown> {
  if (!backend) throw new Error("バックエンドの URL がありません（aws amplifygen3 local run で起動してください）");
  const { data, error } = await backend.rpc(name, args).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(`反応の件数を扱えません（${name}）：${error.message}`);
  return data;
}

// すべての決まりの、件数と割合。形は lib/reactions.ts の toAllCounts・toCounts で確かめる
export function listReactions(): Promise<unknown> {
  return call("get_rule_reactions", {});
}

// このブラウザの反応を保存し（取り消しは null）、その決まりの最新の件数と割合を返す。同じ内容を何度送っても1件のまま
export async function saveReaction(voter: string, id: string, reaction: ReactionKind | null): Promise<unknown> {
  const rows = await call("set_rule_reaction", { p_voter: voter, p_value_id: id, p_reaction: reaction });
  return Array.isArray(rows) ? rows[0] : undefined;
}
