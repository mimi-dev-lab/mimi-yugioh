// 路线覆盖（#60）：500 手随机起手里，现在卡组数据的每条路线能不能照原样走通。不重跑搜索：起手和种子取自 docs/opening-analysis.jsonl。
// 「走得通」：路线要的起手卡（route.needs）在这手里（先查它省掉大部分重放：500 手不查它直接全部重放要约 1 分钟，结果一样），并且把路线的步骤原样喂给这手的起手和种子，引擎每步都接得住、走到回合结束（playRoute 不抛错）。
// 覆盖数据（docs/route-coverage.jsonl）一行一手 { index, seed, routes }：routes 是这手走得通的路线 id，按卡组数据里的先后；由 scripts/route-coverage.js 用 coverRows 算，
// 报告（src/opening-report.js）读它写「路线覆盖」一节，积木覆盖率、决策树导向的「÷能走通的手」也按它。
// 起手类型：手里有的起手速查关键卡（keyCardsIn）的组合；一张都没有是空组合。
// 纯逻辑：引擎由调用方传进来，不读文件。
import { cardOf } from './deck.js';
import { keyCardsIn } from './opening-sim.js';
import { playRoute } from './route.js';

export const COVERAGE_PATH = 'docs/route-coverage.jsonl';
export const TOP_TYPES = 10; // 走不通的手，按起手类型列前几名

// 一手里走得通的路线 id（按卡组数据里的先后）
export async function playableRoutes(engine, deck, row) {
  const ids = [];
  for (const route of deck.routes) {
    if (!row.hand.includes(route.needs)) continue;
    try {
      await playRoute(engine, deck, { ...route, hand: row.hand }, { seed: row.seed });
      ids.push(route.id);
    } catch { /* 对不上引擎的提示：这手走不通这条路线 */ }
  }
  return ids;
}

// JSONL 的每一手 → 覆盖数据的每一行
export async function coverRows(engine, deck, rows) {
  const out = [];
  for (const row of rows) out.push({ index: row.index, seed: row.seed, routes: await playableRoutes(engine, deck, row) });
  return out;
}

export const coverageText = (coverage) => coverage.map((c) => `${JSON.stringify(c)}\n`).join('');

// 覆盖数据和 JSONL 对齐：一样多的手，每手的 index、种子相同，路线 id 都是卡组数据里有的；对不上就抛错（JSONL 重跑过或路线删了，要重跑 route-coverage.js）
function aligned(rows, coverage, deck) {
  const rerun = '重跑 node scripts/route-coverage.js';
  if (coverage.length !== rows.length) throw new Error(`覆盖数据有 ${coverage.length} 手，JSONL 有 ${rows.length} 手：${rerun}`);
  const ids = new Set(deck.routes.map((r) => r.id));
  const byIndex = new Map(coverage.map((c) => [c.index, c]));
  return rows.map((row) => {
    const c = byIndex.get(row.index);
    if (!c || c.seed !== row.seed) throw new Error(`覆盖数据里第 ${row.index} 手${c ? `的种子 ${c.seed} ≠ JSONL 的 ${row.seed}` : '不在'}：${rerun}`);
    const gone = c.routes.filter((id) => !ids.has(id));
    if (gone.length) throw new Error(`覆盖数据里第 ${row.index} 手的路线 ${gone.join('、')} 不在卡组数据里：${rerun}`);
    return { row, routes: c.routes };
  });
}

// 跑模拟时记录的「走得通」：JSONL 那一手 routeValues 里值不是 null 的路线
const recordedOf = (row) => Object.entries(row.routeValues ?? {}).filter(([, v]) => v !== null).map(([id]) => id).sort();

// 统计：走得通的手数、走得通的 index 集合、每条路线走得通的手数、走不通的手按起手类型排的前 TOP_TYPES 名，和跑模拟时记录的不一致的手数
export function coverageStats(deck, rows, coverage) {
  const hands = aligned(rows, coverage, deck);
  const playable = hands.filter((h) => h.routes.length);
  const stuck = hands.filter((h) => !h.routes.length);
  const order = (code) => deck.lookup.findIndex((l) => l.card === code);
  const types = new Map();
  for (const { row } of stuck) {
    const keys = keyCardsIn(deck, row.hand);
    const k = keys.join(',');
    const entry = types.get(k) ?? { keys, n: 0 };
    entry.n++;
    types.set(k, entry);
  }
  const byOrder = (a, b) => { // 起手速查的先后逐张比；没有关键卡的排在一样多的最后
    if (!a.length || !b.length) return b.length - a.length;
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return order(a[i]) - order(b[i]);
    return a.length - b.length;
  };
  const ranked = [...types.values()].sort((a, b) => b.n - a.n || byOrder(a.keys, b.keys));
  return {
    total: rows.length, playable: playable.length, stuck: stuck.length,
    playableIndexes: new Set(playable.map((h) => h.row.index)),
    perRoute: deck.routes.map((r) => ({ id: r.id, name: r.name, hands: hands.filter((h) => h.routes.includes(r.id)).length })),
    typeKinds: ranked.length, topTypes: ranked.slice(0, TOP_TYPES),
    unlikeRecorded: hands.filter((h) => [...h.routes].sort().join() !== recordedOf(h.row).join()).length,
  };
}

export const typeName = (deck, keys) => (keys.length ? keys.map((code) => cardOf(deck, code).md).join(' + ') : '（没有起手速查里的关键卡）');
export const headline = (s) => `${s.playable}/${s.total} 手至少有一条路线走得通`;
const pct = (n, d) => `${d ? ((100 * n) / d).toFixed(1) : '0.0'}%`;

// 报告的「路线覆盖」一节（标题之后的正文，一行一个元素）；scripts/route-coverage.js 原样打印同一段
export function coverageLines(deck, s) {
  const out = [];
  const line = (text = '') => out.push(text);
  line(`票 #60。现在卡组数据里的 ${deck.routes.length} 条路线，每手逐条照原样走一遍：路线要的起手卡在这手里，再用这手的起手和种子在引擎里重放路线的步骤，每步都合法、走到回合结束才算走得通。由 \`scripts/route-coverage.js\` 算，逐手结果在 \`${COVERAGE_PATH}\`；不重跑搜索。`);
  line();
  line(`- **${headline(s)}**（${pct(s.playable, s.total)}）；${s.stuck} 手（${pct(s.stuck, s.total)}）一条都走不通。`);
  line(`- 下面「积木覆盖率」「决策树导向」两节各给「÷${s.total}」和「÷能走通的 ${s.playable} 手」两个口径：÷${s.total} 里有 ${s.stuck} 手是现有路线根本走不了的，量到的多半是路线缺口，不是积木或树本身。`);
  line(s.unlikeRecorded
    ? `- 有 ${s.unlikeRecorded} 手走得通的路线和跑模拟时记录的（JSONL 的 \`routeValues\`）不同：路线数据在跑模拟之后改过。用 \`routeValues\` 的几节（新路线候选、决策树导向）按的是跑模拟时的路线。`
    : '- 每手走得通的路线和跑模拟时记录的（JSONL 的 `routeValues`）逐手一致。');
  line();
  line('每条路线走得通的手数（一手可以走通几条）：');
  line();
  line('| 路线 | 走得通的手 |');
  line('|---|---|');
  for (const r of s.perRoute) line(`| ${r.name} | ${r.hands} |`);
  line();
  line(`走不通的 ${s.stuck} 手按起手类型（手里有的起手速查关键卡的组合）分，共 ${s.typeKinds} 种，前 ${s.topTypes.length} 名：`);
  line();
  line('| 起手类型 | 手数 | 占走不通的手 |');
  line('|---|---|---|');
  for (const t of s.topTypes) line(`| ${typeName(deck, t.keys)} | ${t.n} | ${pct(t.n, s.stuck)} |`);
  return out;
}
