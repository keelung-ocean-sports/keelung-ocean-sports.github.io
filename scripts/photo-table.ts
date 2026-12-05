/**
 * 輸出全站「照片 → 使用位置」與檢核結果：
 * - dup：活動相簿以外的版位，同一張照片被用了兩次以上（應為空）
 * - samePage：活動頁相簿與同頁主圖／段落配圖／故事連結卡重複（應為空）
 * - foreign：活動頁出現拍攝日期不是該場的照片（應為空）
 * 活動相簿是本場完整紀錄，可以和故事頁、成果館的精選照片重複（不同頁面、不同用途）。
 */
import { getContent } from "../src/lib/cms";
import { photoPlan } from "../src/lib/photo-plan";

async function main() {
  const c = await getContent();
  const plan = photoPlan(c);
  const rows = plan.table();
  const ids = rows.filter((r) => !r.slot.startsWith("act.gallery:")).map((r) => r.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  const media = new Map(c.media.map((m) => [m.id, m]));
  const samePage: string[] = [];
  const foreign: string[] = [];
  for (const a of c.activities) {
    const page = ["act.hero", "act.side", "act.story", "act.gallery"].flatMap((k) => plan.many(`${k}:${a.id}`).map((m) => m.id));
    page.forEach((id, i) => page.indexOf(id) !== i && samePage.push(`${a.id}:${id}`));
    for (const id of page) {
      const m = media.get(id);
      if (m && (m.activityId !== a.id || (m.date && m.date !== a.date))) foreign.push(`${a.id}:${id}`);
    }
  }
  const photos = c.media.filter((m) => m.kind === "照片");
  const all = rows.map((r) => r.id);
  const unused = photos.filter((m) => !all.includes(m.id));
  console.log(JSON.stringify({ rows, dup, samePage, foreign, unused: unused.map((m) => m.id), total: photos.length }, null, 1));
}
main();
