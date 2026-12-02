// 路线覆盖（#60）：500 手随机起手里，现在卡组数据的每条路线能不能走通。不重跑搜索：起手和种子取自 docs/opening-analysis.jsonl。
// 「走得通」（默认口径，#62）：路线要的起手卡（route.needs）在这手里（先查它省掉大部分重放：500 手不查它直接全部重放要约 1 分钟，结果一样），并且把路线的步骤喂给这手的起手和种子，
// 引擎每步都接得住、走到回合结束（playRoute 不抛错）；路线没写的我方连锁窗口放行掉（playRoute 的 passExtraChains：起手里有路线以外能连锁的卡，如增殖的Z、落胤与圣女，
// 引擎会多开这种窗口，或把路线里单独问发不发动的诱发并进连锁窗口）。实战里就是对这种窗口点「不发动」接着走，所以它才是「这手能照这条路线打」。
// 照原样（一个回应都不放宽）走得通的另记一份，报告第一节另列一行，也和 JSONL 记录的 routeValues（跑模拟时照原样重放的）对照。
// 覆盖数据（docs/route-coverage.jsonl）一行一手 { index, seed, routes, withPass, values }：routes 是照原样走得通的路线 id，withPass 是只有放行后才走得通的（两者合起来是默认口径的走得通），
// 都按卡组数据里的先后；values 是这两类里每条路线 id → 这手照它走出的场面值（src/search.js 的 boardValue，10 × 终场打断数 + 剩余手牌）。由 scripts/route-coverage.js 用 coverRows 算，
// 报告（src/opening-report.js）读它写「路线覆盖」一节，积木覆盖率、决策树导向的「÷能走通的手」也按它；决策树的「最好路线」按 values（src/tree.js，coveredHands 把它和 JSONL 的手接起来）。
// 起手类型：手里有的起手速查关键卡（keyCardsIn）的组合；一张都没有是空组合。
// 纯逻辑：引擎由调用方传进来，不读文件。
import { cardOf } from './deck.js';
import { hasExpansion, keyCardsIn } from './opening-sim.js';
import { playRoute } from './route.js';
import { boardValue } from './search.js';

export const COVERAGE_PATH = 'docs/route-coverage.jsonl';
export const TOP_TYPES = 10; // 走不通的手，按起手类型列前几名

// 走一条路线：走得通返回终场，走不通（重放抛错，和 simulateHand 记 routeValues 一样）返回 null
const endOf = async (engine, deck, route, row, options) => {
  try {
    return (await playRoute(engine, deck, { ...route, hand: row.hand }, { seed: row.seed, ...options })).endBoard;
  } catch { return null; }
};

// 每条路线在自己的起手上重放时，每个 'yes' 回应问的是哪张卡的哪个发动（放行模式靠它认出并进连锁窗口的同一个诱发）
export async function canonicalYesEffects(engine, deck) {
  const out = new Map();
  for (const route of deck.routes) out.set(route.id, (await playRoute(engine, deck, route)).yesEffects);
  return out;
}

// 一手里走得通的路线 id（按卡组数据里的先后）：{ routes（照原样）, withPass（只有放行后才走得通）, values（这两类每条的场面值） }。yesEffects 不给就现算
export async function playableRoutes(engine, deck, row, yesEffects) {
  const codes = yesEffects ?? await canonicalYesEffects(engine, deck);
  const routes = []; const withPass = []; const values = {};
  for (const route of deck.routes) {
    if (!row.hand.includes(route.needs)) continue;
    let end = await endOf(engine, deck, route, row, {});
    if (end) routes.push(route.id);
    else if ((end = await endOf(engine, deck, route, row, { passExtraChains: true, yesEffects: codes.get(route.id) }))) withPass.push(route.id);
    if (end) values[route.id] = boardValue(deck, end);
  }
  return { routes, withPass, values };
}

// JSONL 的每一手 → 覆盖数据的每一行
export async function coverRows(engine, deck, rows) {
  const yesEffects = await canonicalYesEffects(engine, deck);
  const out = [];
  for (const row of rows) out.push({ index: row.index, seed: row.seed, ...(await playableRoutes(engine, deck, row, yesEffects)) });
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
    const playable = [...c.routes, ...c.withPass];
    const gone = playable.filter((id) => !ids.has(id));
    if (gone.length) throw new Error(`覆盖数据里第 ${row.index} 手的路线 ${gone.join('、')} 不在卡组数据里：${rerun}`);
    if (playable.some((id) => typeof c.values?.[id] !== 'number')) throw new Error(`覆盖数据里第 ${row.index} 手缺走得通的路线的场面值：${rerun}`);
    return { row, asIs: c.routes, playable, values: c.values };
  });
}

// 决策树用的手：JSONL 的每一手接上覆盖数据，{ index, hand, value（跑模拟时的最好场面值）, values（走得通的路线 id → 场面值，默认口径）}
export const coveredHands = (rows, deck, coverage) => aligned(rows, coverage, deck).map((h) => ({ index: h.row.index, hand: h.row.hand, value: h.row.value, values: h.values }));

// 跑模拟时记录的「走得通」：JSONL 那一手 routeValues 里值不是 null 的路线（跑模拟时照原样重放的）
const recordedOf = (row) => Object.entries(row.routeValues ?? {}).filter(([, v]) => v !== null).map(([id]) => id).sort();

// 统计（默认口径，放行路线没写的连锁窗口）：走得通的手数、走得通的 index 集合、照原样走得通的手数、每条路线走得通的手数（另记照原样的）、
// 走不通的手按起手类型排的前 TOP_TYPES 名（每种另记搜索也只搜到盖放、结束回合的手数）、走不通的手里这种手的总数，和跑模拟时记录的（照原样）不一致的手数
export function coverageStats(rows, deck, coverage) {
  const hands = aligned(rows, coverage, deck);
  const playable = hands.filter((h) => h.playable.length);
  const unplayable = hands.filter((h) => !h.playable.length);
  const order = (code) => deck.lookup.findIndex((l) => l.card === code);
  const types = new Map();
  for (const h of unplayable) {
    const keys = keyCardsIn(deck, h.row.hand);
    const k = keys.join(',');
    const entry = types.get(k) ?? { keys, n: 0, noExpansion: 0 };
    entry.n++;
    if (!hasExpansion(h.row.steps)) entry.noExpansion++;
    types.set(k, entry);
  }
  const byOrder = (a, b) => { // 起手速查的先后逐张比；没有关键卡的排在一样多的最后
    if (!a.length || !b.length) return b.length - a.length;
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return order(a[i]) - order(b[i]);
    return a.length - b.length;
  };
  const ranked = [...types.values()].sort((a, b) => b.n - a.n || byOrder(a.keys, b.keys));
  return {
    total: rows.length, playable: playable.length, unplayable: unplayable.length, unplayableNoExpansion: unplayable.filter((h) => !hasExpansion(h.row.steps)).length, asIs: hands.filter((h) => h.asIs.length).length,
    playableIndexes: new Set(playable.map((h) => h.row.index)),
    perRoute: deck.routes.map((r) => ({ id: r.id, name: r.name, hands: hands.filter((h) => h.playable.includes(r.id)).length, asIs: hands.filter((h) => h.asIs.includes(r.id)).length })),
    typeKinds: ranked.length, topTypes: ranked.slice(0, TOP_TYPES),
    unlikeRecorded: hands.filter((h) => [...h.asIs].sort().join() !== recordedOf(h.row).join()).length,
  };
}

export const typeName = (deck, keys) => (keys.length ? keys.map((code) => cardOf(deck, code).md).join(' + ') : '（没有起手速查里的关键卡）');
export const headline = (s) => `${s.playable}/${s.total} 手至少有一条路线走得通`;
const pct = (n, d) => `${d ? ((100 * n) / d).toFixed(1) : '0.0'}%`;

// 报告的「路线覆盖」一节（标题之后的正文，一行一个元素）；scripts/route-coverage.js 原样打印同一段
export function coverageLines(deck, s) {
  const out = [];
  const line = (text = '') => out.push(text);
  line(`票 #60、#62。现在卡组数据里的 ${deck.routes.length} 条路线，每手逐条走一遍：路线要的起手卡在这手里，再用这手的起手和种子在引擎里重放路线的步骤，每步都合法、走到回合结束才算走得通。路线没写的我方连锁窗口放行掉：起手里有路线以外能连锁的卡（如增殖的Z、落胤与圣女）时，引擎会多开这种窗口，或把路线里单独问发不发动的诱发并进连锁窗口，实战里就是点「不发动」或照样发动那张卡接着走。由 \`scripts/route-coverage.js\` 算，逐手结果在 \`${COVERAGE_PATH}\`；不重跑搜索。`);
  line();
  line(`- **${headline(s)}**（${pct(s.playable, s.total)}）；${s.unplayable} 手（${pct(s.unplayable, s.total)}）一条都走不通。`);
  line(`- 走不通的 ${s.unplayable} 手里，${s.unplayableNoExpansion} 手连搜索搜出的最好展开也只有盖放和结束回合：在搜索的范围里一次发动或召唤都没找到，多半是手里只有手坑和魔陷的废手，不是路线缺口（搜索不是穷举，见「搜索上限和超上限的手」）。`);
  line(`- 照原样（一个窗口都不放行，路线的回应逐个对上引擎的提示）：${s.asIs}/${s.total} 手（${pct(s.asIs, s.total)}）。下面的数都按放行后的。`);
  line(`- 下面「积木覆盖率」「决策树导向」两节各给「÷${s.total}」和「÷能走通的 ${s.playable} 手」两个口径：÷${s.total} 里有 ${s.unplayable} 手是现有路线走不了的，量到的多半是路线缺口，不是积木或树本身。`);
  line(s.unlikeRecorded
    ? `- 有 ${s.unlikeRecorded} 手照原样走得通的路线和跑模拟时记录的（JSONL 的 \`routeValues\`）不同：路线数据在跑模拟之后改过。「新路线候选」用的场面值来自 \`routeValues\`，按的是跑模拟时的路线；决策树的「最好路线」和两个「÷能走通的手」按这里。`
    : '- 每手照原样走得通的路线和跑模拟时记录的（JSONL 的 `routeValues`）逐手一致。');
  line();
  line('每条路线走得通的手数（一手可以走通几条）：');
  line();
  line('| 路线 | 走得通的手 | 其中照原样 |');
  line('|---|---|---|');
  for (const r of s.perRoute) line(`| ${r.name} | ${r.hands} | ${r.asIs} |`);
  line();
  line(`走不通的 ${s.unplayable} 手按起手类型（手里有的起手速查关键卡的组合）分，共 ${s.typeKinds} 种，前 ${s.topTypes.length} 名：`);
  line();
  line('| 起手类型 | 手数 | 占走不通的手 | 其中搜索也只能盖放 |');
  line('|---|---|---|---|');
  for (const t of s.topTypes) line(`| ${typeName(deck, t.keys)} | ${t.n} | ${pct(t.n, s.unplayable)} | ${t.noExpansion} |`);
  return out;
}
