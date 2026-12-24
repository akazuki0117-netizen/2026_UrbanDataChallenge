/* 決まりへの反応の件数。DB の関数2つ（migrations/ の get_rule_reactions・react_to_rule）を呼ぶ。
 * 送るのは決まりの ID と反応の種類だけ。学校や押した人は送らない */
import { backend } from "./client.js";

const TIMEOUT_MS = 10000;

async function call(name, args) {
  if (!backend) throw new Error("バックエンドの URL がありません（aws amplifygen3 local run で起動してください）");
  const { data, error } = await backend.rpc(name, args).abortSignal(AbortSignal.timeout(TIMEOUT_MS));
  if (error) throw new Error(`反応の件数を扱えません（${name}）：${error.message}`);
  console.log(`[reactionsController] ${name}`, args, data);
  return data;
}

// すべての決まりの、件数と割合
export function listReactions() {
  return call("get_rule_reactions", {});
}

// 反応を1件保存し、その決まりの最新の件数と割合を返す。from は今までの反応、to は新しい反応（無しは null）
export async function reactToRule(id, from, to) {
  const rows = await call("react_to_rule", { p_value_id: id, p_from: from, p_to: to });
  return rows?.[0];
}
