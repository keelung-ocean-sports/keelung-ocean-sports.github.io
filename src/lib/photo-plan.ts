import type { Content } from "./cms";
import type { Media } from "./schema";
import { splitList } from "./view";

/**
 * 全站照片分配：一張照片只出現在一個位置。
 * 依下方順序逐一分配版位；已用過的照片不會再被其他版位取用。
 * 版位找不到可用照片時回傳 undefined，頁面改顯示無照片的版型。
 */

export const HOME_THEMES = [
  { key: "SUP", fallback: "M115-0802-sup-group", title: "SUP 立式划槳", text: "從岸上站姿、跪姿到板上划槳，教練陪你一步一步找到平衡。", href: "/activities?type=SUP入門體驗" },
  { key: "浮潛", fallback: "M115-0801-snorkel-observation", title: "浮潛親海", text: "穿好救生衣、戴上面鏡與呼吸管，看見外木山水面下的生命。", href: "/activities?type=浮潛親海體驗" },
  { key: "親子", fallback: "M115-0816-training-banner", title: "親子海洋運動", text: "大人小孩一起認識海、一起練習安全，把親海變成家庭日常。", href: "/activities?type=親子海洋運動" },
  { key: "共融", fallback: "M115-1004-fulong-sup-group", title: "共融及適應性活動", text: "與社福團體合作，調整節奏與陪同人力，讓更多人有機會下水。", href: "/activities?type=共融及適應性海洋活動" },
];

/** 成果館「重點場次」沿用原本的編輯選擇 */
export const RESULT_HIGHLIGHTS: Record<string, string[]> = { "115": ["A115-0719", "A115-0802", "A115-1004"] };

export type PhotoPlan = {
  one: (slot: string) => Media | undefined;
  many: (slot: string) => Media[];
  /** 版位 → 照片ID（給檢核報表用） */
  table: () => { slot: string; id: string; src: string }[];
};

/** 每場活動頁相簿張數；本場照片不夠時，從其他場次未用照片補（不限場次）；其餘照片放到故事頁照片牆 */
const GALLERY_MIN = 4;

const plans = new WeakMap<Content, PhotoPlan>();

export function photoPlan(c: Content): PhotoPlan {
  const hit = plans.get(c);
  if (hit) return hit;

  const photos = c.media.filter((m) => m.kind === "照片");
  const byId = new Map(photos.map((m) => [m.id, m]));
  const used = new Set<string>();
  const slots = new Map<string, Media[]>();
  const has = (m: Media, usage: string) => splitList(m.usage).includes(usage);
  const free = (list: Media[]) => list.filter((m) => !used.has(m.id));
  const actDate = new Map(c.activities.map((a) => [a.id, a.date]));
  /** 該場活動照片；當天拍的排前面，他場拍攝的借用照片排最後，避免佔用主視覺 */
  const actPhotos = (id: string) => {
    const list = photos.filter((m) => m.activityId === id);
    return [...list.filter((m) => !m.date || m.date === actDate.get(id)), ...list.filter((m) => m.date && m.date !== actDate.get(id))];
  };

  /** 借用照片：拍攝日期與所屬活動不同（他場拍攝），只用在所屬活動自己的版位 */
  const isProxy = (m: Media) => !!m.date && !!m.activityId && m.date !== actDate.get(m.activityId);

  const take = (slot: string, pool: Media[], n = 1, prefer: string[] = []) => {
    const out: Media[] = [];
    for (const id of prefer) {
      const m = byId.get(id);
      if (out.length < n && m && !used.has(m.id) && pool.includes(m)) { used.add(m.id); out.push(m); }
    }
    for (const m of pool) {
      if (out.length >= n) break;
      if (!used.has(m.id)) { used.add(m.id); out.push(m); }
    }
    slots.set(slot, [...(slots.get(slot) ?? []), ...out]);
    return out;
  };
  /** 主題頁用：先找符合標籤的，再從剩最多照片的場次挑 */
  const roomiestOf = (list: Media[]) => {
    const counts = new Map<string, number>();
    for (const m of free(photos)) counts.set(m.activityId, (counts.get(m.activityId) ?? 0) + 1);
    // 依剩餘照片多寡排序後，各場輪流取一張，避免同一區塊全是同一場
    const groups = new Map<string, Media[]>();
    // 借用照片（他場拍攝、借給無照片場次用）只留在該場活動頁，不進主題與成果版位
    const pool = free(list).filter((m) => m.activityId && !isProxy(m));
    for (const m of pool) groups.set(m.activityId, [...(groups.get(m.activityId) ?? []), m]);
    const ordered = [...groups.entries()].sort((x, y) => (counts.get(y[0]) ?? 0) - (counts.get(x[0]) ?? 0)).map(([, ms]) => ms);
    const out: Media[] = [];
    for (let i = 0; ordered.some((ms) => ms[i]); i++) for (const ms of ordered) if (ms[i]) out.push(ms[i]);
    return out;
  };
  const roomiest = () => roomiestOf(photos);
  const tagged = (usage: string) => [...photos.filter((m) => !isProxy(m)).filter((m) => has(m, usage) || splitList(m.theme).includes(usage)), ...roomiest()];
  const themed = (key: string) => {
    const list = photos.filter((m) => !isProxy(m) && splitList(m.theme).includes(key));
    return list.length ? [...list.filter((m) => has(m, "首頁主題")), ...roomiestOf(list)] : roomiest();
  };

  const acts = [...c.activities].sort((a, b) => a.date.localeCompare(b.date));
  const withPhotos = acts.filter((a) => actPhotos(a.id).length);
  const stories = [...c.stories];
  const storyOf = (actId: string) => stories.find((s) => s.activityId === actId);

  // 1. 首頁與成果館主視覺、指定的編輯選圖
  take("safety.hero", tagged("安全教育"), 1, ["M115-0802-am-safety-briefing"]);
  take("fitness.hero", tagged("安全教育"), 1, ["M115-0801-am-tent-briefing"]);
  take("about.team", roomiest(), 1, ["M115-0719-team-photo"]);
  take("home.hero", [...photos.filter((m) => has(m, "首頁主視覺")), ...photos.filter((m) => has(m, "年度精選"))]);
  for (const y of c.years) {
    take(`results.hero:${y.year}`, [...photos.filter((m) => m.year === y.year && has(m, "成果館主視覺")), ...photos.filter((m) => m.year === y.year && has(m, "年度精選"))]);
    for (const id of RESULT_HIGHLIGHTS[y.year] ?? []) {
      const a = acts.find((x) => x.id === id);
      if (a) take(`results.hl:${id}`, actPhotos(id).filter((m) => !isProxy(m)), 1, [a.coverId]);
    }
  }

  // 2. 每場活動與故事的主要版位
  for (const a of withPhotos) take(`act.hero:${a.id}`, actPhotos(a.id), 1, [a.coverId]);
  // 圖文段落配圖：依段落內容挑照片（浮潛段放浮潛照、SUP 段放 SUP 照），同為上午或下午場的優先；本場沒有合適的再從其他場次找
  const isSnorkel = (m: Media) => splitList(m.theme).includes("浮潛") || /浮潛|面鏡/.test(`${m.caption ?? ""}${m.alt}`);
  const isSup = (m: Media) => !isSnorkel(m) && (splitList(m.theme).includes("SUP") || /SUP|划|板/.test(`${m.caption ?? ""}${m.alt}`));
  const blockKind = (title: string, body: string) => {
    for (const t of [title, body]) {
      if (/浮潛|面鏡/.test(t)) return isSnorkel;
      if (/SUP|划|板/.test(t)) return isSup;
    }
    return undefined;
  };
  for (const a of withPhotos) {
    const blocks = c.activityBlocks.filter((b) => b.activityId === a.id && b.kind !== "參與與回饋");
    for (const b of blocks) {
      const match = blockKind(b.title, b.body);
      const half = /^上午/.test(b.title) ? "上午" : /^下午/.test(b.title) ? "下午" : "";
      // 照片說明與段落文字重疊越多越優先（例如「落水」「示範」「階梯」）
      const grams = new Set([...`${b.title}${b.body}`].map((_, i, cs) => cs.slice(i, i + 2).join("")));
      const score = (m: Media) => [...`${m.caption ?? ""}${m.alt}`].reduce((n, _, i, cs) => n + (grams.has(cs.slice(i, i + 2).join("")) ? 1 : 0), 0);
      const byScore = (list: Media[]) => [...list].sort((x, y) => score(y) - score(x));
      const sameHalf = (list: Media[]) => (half ? [...byScore(list.filter((m) => (m.caption ?? "").startsWith(half))), ...byScore(list)] : byScore(list));
      const own = actPhotos(a.id);
      const others = a.id === "A115-0822" ? [] : roomiestOf(photos.filter((m) => m.activityId !== a.id));
      const pool = match ? [...sameHalf(own.filter(match)), ...byScore(others.filter(match)), ...sameHalf(own)] : sameHalf(own);
      take(`act.side:${a.id}`, pool, 1);
    }
  }
  for (const s of stories) take(`story.cover:${s.id}`, actPhotos(s.activityId), 1, [s.coverId, ...splitList(s.photoIds)]);
  for (const a of withPhotos) take(`act.card:${a.id}`, actPhotos(a.id));
  for (const s of stories) take(`story.card:${s.id}`, actPhotos(s.activityId), 1, splitList(s.photoIds));
  for (const s of stories) take(`act.story:${s.activityId}`, actPhotos(s.activityId).filter((m) => !isProxy(m)), 1, splitList(s.photoIds));
  for (const y of c.years) {
    const ys = stories.filter((s) => s.year === y.year);
    for (const s of ys.slice(0, 6)) take(`results.story:${s.id}`, actPhotos(s.activityId).filter((m) => !isProxy(m)), 1, splitList(s.photoIds));
    for (const s of ys.filter((s) => s.themes.includes("共融"))) take(`results.incl:${s.id}`, actPhotos(s.activityId).filter((m) => !isProxy(m)), 1, splitList(s.photoIds));
  }
  for (const a of withPhotos) take(`results.tl:${a.id}`, actPhotos(a.id).filter((m) => !isProxy(m)));
  for (const a of withPhotos.filter((a) => actPhotos(a.id).some((m) => !isProxy(m))).reverse().slice(0, 6)) take(`home.recent:${a.id}`, actPhotos(a.id).filter((m) => !isProxy(m)));
  for (const s of [...stories].reverse().slice(0, 3)) take(`home.story:${s.id}`, actPhotos(s.activityId));

  // 3. 主題頁
  take("home.idea", tagged("安全教育"));
  take("home.safety", tagged("安全教育"));
  take("about.hero", roomiest());
  take("about.photo", tagged("故事封面"));
  take("prepare.photo", [...photos.filter((m) => has(m, "行前準備")), ...tagged("安全教育")]);
  take("stories.hero", tagged("年度精選"));
  take("home.resultsBg", tagged("年度精選"));
  for (const t of HOME_THEMES) take(`home.theme:${t.key}`, themed(t.key), 1, [t.fallback]);
  take("safety.photos", tagged("安全教育"), 4);

  // 4. 內頁圖文、故事照片、KPI
  for (const s of stories) take(`story.photos:${s.id}`, actPhotos(s.activityId), 4, splitList(s.photoIds));
  for (const k of c.kpis) {
    const ids = splitList(k.photoIds);
    if (ids.length) take(`kpi:${k.year}:${k.id}`, ids.map((id) => byId.get(id)).filter((m): m is Media => !!m), ids.length, ids);
  }
  take("home.mosaic", tagged("年度精選"), 5);
  for (const y of c.years) take(`results.mosaic:${y.year}`, [...photos.filter((m) => m.year === y.year && has(m, "年度精選")), ...roomiest().filter((m) => m.year === y.year)], 8);

  // 5. 剩下的照片放在各場活動頁的相簿：先各場自己的照片
  // 各主題輪流取，避免相簿四張都是同一類畫面
  const mixed = (list: Media[]) => {
    const groups = new Map<string, Media[]>();
    for (const m of free(list)) {
      const k = splitList(m.theme)[0] ?? "";
      groups.set(k, [...(groups.get(k) ?? []), m]);
    }
    const gs = [...groups.values()];
    const out: Media[] = [];
    for (let i = 0; gs.some((g) => g[i]); i++) for (const g of gs) if (g[i]) out.push(g[i]);
    return out;
  };
  for (const a of withPhotos) take(`act.gallery:${a.id}`, mixed(actPhotos(a.id)), GALLERY_MIN);
  // 相簿不足的場次，從其他場次未用的照片補（不限場次，以版面完整為主）
  for (const a of withPhotos) {
    if (a.id === "A115-0822") continue; // 8/22 只用使用者提供的照片
    const need = GALLERY_MIN - (slots.get(`act.gallery:${a.id}`)?.length ?? 0);
    // 沒有浮潛的場次不借浮潛照片，避免畫面與活動內容不符
    const snorkelOk = c.activityBlocks.some((b) => b.activityId === a.id && /浮潛/.test(`${b.title}${b.body}`));
    const fits = (m: Media) => snorkelOk || !isSnorkel(m);
    if (need > 0) take(`act.gallery:${a.id}`, [...roomiestOf(photos.filter((m) => m.activityId !== a.id)), ...free(photos)].filter(fits), need);
  }

  // 6. 故事頁照片牆：其餘所有照片
  take("stories.wall", photos.filter((m) => m.activityId), 999);

  const plan: PhotoPlan = {
    one: (slot) => slots.get(slot)?.[0],
    many: (slot) => slots.get(slot) ?? [],
    table: () => [...slots.entries()].flatMap(([slot, ms]) => ms.map((m) => ({ slot, id: m.id, src: m.src }))),
  };
  plans.set(c, plan);
  return plan;
}
