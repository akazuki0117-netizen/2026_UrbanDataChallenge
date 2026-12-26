/* 学校の詳細（校則の値・根拠の場所・文書の情報）を、画面を開いたときに、その学校の分だけ DB から取る */
import { useCallback, useEffect, useState } from "react";
import { getSchoolDetail } from "../api/schoolsController.ts";
import { toSchoolDetail } from "./schoolDetail.ts";
import type { SchoolDetail } from "../types.ts";

export type SchoolDetails = Map<number, SchoolDetail>;
interface Loaded {
  key: string;
  details: SchoolDetails | null;
  error: boolean;
}

export async function loadSchoolDetail(schoolId: number): Promise<SchoolDetail> {
  return toSchoolDetail(await getSchoolDetail(schoolId));
}

// schoolIds：学校マスターの id。details は id → 詳細。1校でも取れなければ error で、値を持たない（手元のデータで補わない）
export function useSchoolDetails(schoolIds: number[]) {
  const key = schoolIds.join(",");
  const [loaded, setLoaded] = useState<Loaded>({ key: "", details: null, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return undefined;
    let current = true; // 先に開いた学校の応答が、あとから届いても使わない
    const ids = key.split(",").map(Number);
    Promise.all(ids.map(loadSchoolDetail)).then((list) => {
      if (current) setLoaded({ key, details: new Map(ids.map((id, index) => [id, list[index]])), error: false });
    }).catch((error) => {
      console.error(error);
      if (current) setLoaded({ key, details: null, error: true });
    });
    return () => { current = false; };
  }, [key, attempt]);
  const reload = useCallback(() => {
    setLoaded({ key: "", details: null, error: false });
    setAttempt((n) => n + 1);
  }, []);
  // 学校を変えた直後は、前の学校の結果を返さない
  const now = loaded.key === key ? loaded : { details: null, error: false };
  return { details: now.details, error: now.error, reload };
}
