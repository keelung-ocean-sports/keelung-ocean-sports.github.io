/** 輸出全站「照片 → 使用位置」與無照片版位，供檢核 */
import { getContent } from "../src/lib/cms";
import { photoPlan } from "../src/lib/photo-plan";

async function main() {
const c = await getContent();
const plan = photoPlan(c);
const rows = plan.table();
const ids = rows.map((r) => r.id);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
const photos = c.media.filter((m) => m.kind === "照片");
const unused = photos.filter((m) => !ids.includes(m.id));
console.log(JSON.stringify({ rows, dup, unused: unused.map((m) => m.id), total: photos.length }, null, 1));
}
main();
