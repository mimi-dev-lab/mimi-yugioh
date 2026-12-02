import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BRANDED } from '../src/decks/branded.js';
import { parseJsonl } from '../src/opening-report.js';
import { TOP_TYPES, coverageLines, coverageStats, coverageText, coveredHands, coverRows, headline, playableRoutes, typeName } from '../src/route-coverage.js';
import { buildTree, treeFileText } from '../src/tree.js';
import { playRoute } from '../src/route.js';
import { ENGINE_DIR, openTestEngine } from './helpers.js';

// A 白之落胤、B 烙印融合、C 阿卢绯尔、E 白之圣女（起手速查里的先后：A、B、C、天底、E、气炎、阿尔白斯）；手坑：灰流丽、增殖的Z、原初之神 法拉、抽牌小丑与封锁鸟
const A = 73819701; const B = 44362883; const C = 62962630; const E = 55273560;
const ASH = 14558127; const G = 23434538; const FARA = 82344137; const LOCK = 94145021; const VIRTUOUS = 30271097; const CARTESIA = 95515789;
const route = (id) => BRANDED.routes.find((r) => r.id === id);
const BRICK = [ASH, ASH, G, FARA, LOCK];

// 报告要的整行（字段见 src/opening-sim.js 开头）；只关心起手、种子和记录的 routeValues
const row = (index, hand, playable = []) => ({
  masterSeed: 1, index, seed: 100 + index, hand, keys: [], value: 1, interrupts: 0, handLeft: 1,
  end: { monsters: [], spellTraps: [], hand: [ASH] }, source: 'search', searchValue: 1, routeValue: null, bestRoute: null,
  routeValues: Object.fromEntries(BRANDED.routes.map((r) => [r.id, playable.includes(r.id) ? 20 : null])),
  capped: false, nodes: 10, maxNodes: 40, ms: 1, searchReplayOk: true, steps: [{ text: '结束回合', do: ['end-turn'] }],
});
const cover = (r, routes, withPass = []) => ({ index: r.index, seed: r.seed, routes, withPass, values: Object.fromEntries([...routes, ...withPass].map((id) => [id, 20])) });

describe('统计：走得通的手、走不通的手按起手类型排', () => {
  const rows = [
    row(0, [A, ASH, G, FARA, LOCK], ['white-albaz']),
    row(1, [E, ASH, G, FARA, LOCK]),
    row(2, [C, ASH, G, FARA, LOCK]),
    row(3, [E, C, G, FARA, LOCK]),
    row(4, [C, E, ASH, FARA, LOCK]),
    row(5, BRICK),
    row(6, [E, ASH, ASH, FARA, LOCK]),
    row(7, [B, ASH, G, FARA, LOCK]),
  ];
  const coverage = rows.map((r) => cover(r, r.index === 0 ? ['white-albaz'] : []));
  const s = coverageStats(rows, BRANDED, coverage);

  test('走得通 1 手、走不通 7 手；头一行写成「1/8 手至少有一条路线走得通」', () => {
    assert.equal(s.total, 8);
    assert.equal(s.playable, 1);
    assert.equal(s.unplayable, 7);
    assert.deepEqual([...s.playableIndexes], [0]);
    assert.equal(headline(s), '1/8 手至少有一条路线走得通');
  });

  test('起手类型 = 手里有的关键卡组合（按起手速查的先后）；手数多的在前，一样多的按起手速查的先后，没有关键卡的也是一种', () => {
    assert.deepEqual(s.topTypes.map((t) => [t.keys, t.n]), [[[C, E], 2], [[E], 2], [[B], 1], [[C], 1], [[], 1]]);
    assert.equal(s.typeKinds, 5);
    assert.equal(typeName(BRANDED, [C, E]), '惨绝戏之导化 阿卢绯尔 + 白之圣女 艾克利西亚');
    assert.equal(typeName(BRANDED, []), '（没有起手速查里的关键卡）');
  });

  test(`起手类型只列前 ${TOP_TYPES} 名，种数照实写`, () => {
    // 12 种不同的起手类型：关键卡的前 12 个子集（不超过 5 张），不够 5 张的用手坑补
    const keys = BRANDED.lookup.map((l) => l.card);
    const subsets = [];
    for (let mask = 1; mask < 2 ** keys.length && subsets.length < 12; mask++) {
      const pick = keys.filter((_, i) => mask & (1 << i));
      if (pick.length <= 5) subsets.push([...pick, ...BRICK].slice(0, 5));
    }
    const many = subsets.map((hand, i) => row(i, hand));
    const t = coverageStats(many, BRANDED, many.map((r) => cover(r, [])));
    assert.equal(t.typeKinds, 12);
    assert.equal(t.topTypes.length, TOP_TYPES);
  });

  test('每条路线走得通的手数；和 JSONL 记录的 routeValues 不同的手数（路线数据改过时报出来）', () => {
    assert.equal(s.perRoute.find((r) => r.id === 'white-albaz').hands, 1);
    assert.equal(s.perRoute.reduce((n, r) => n + r.hands, 0), 1);
    assert.equal(s.unlikeRecorded, 0);
    const changed = coverage.map((c) => (c.index === 1 ? cover(c, ['white-saint']) : c));
    assert.equal(coverageStats(rows, BRANDED, changed).unlikeRecorded, 1);
    assert.match(coverageLines(BRANDED, coverageStats(rows, BRANDED, changed)).join('\n'), /有 1 手照原样走得通的路线和跑模拟时记录的/);
    assert.match(coverageLines(BRANDED, s).join('\n'), /逐手一致/);
  });

  test('放行连锁窗口后才走得通（withPass）算走得通（默认口径），起手类型里不再算走不通；照原样的手数另记，每条路线也另记照原样的；写进第一节', () => {
    const lenient = coverage.map((c) => (c.index === 1 ? cover(c, [], ['white-saint']) : c));
    const t = coverageStats(rows, BRANDED, lenient);
    assert.equal(t.playable, 2);
    assert.equal(t.asIs, 1);
    assert.deepEqual([...t.playableIndexes].sort(), [0, 1]);
    assert.deepEqual(t.topTypes.map((x) => [x.keys, x.n]), [[[C, E], 2], [[B], 1], [[C], 1], [[E], 1], [[], 1]]);
    assert.deepEqual(t.perRoute.find((r) => r.id === 'white-saint'), { id: 'white-saint', name: route('white-saint').name, hands: 1, asIs: 0 });
    const text = coverageLines(BRANDED, t).join('\n');
    assert.match(text, /\*\*2\/8 手至少有一条路线走得通\*\*/);
    assert.match(text, /照原样[^\n]*1\/8 手/);
    assert.throws(() => coverageStats(rows, BRANDED, coverage.map((c) => (c.index === 0 ? { ...c, withPass: ['gone'] } : c))), /路线 gone 不在卡组数据里/);
  });

  test('走不通的手里，搜索也只搜到盖放和结束回合的另记（总数和每种起手类型）；搜出发动、召唤的不算', () => {
    assert.equal(s.unplayableNoExpansion, 7); // 编的行步骤都只有结束回合
    const expanded = rows.map((r) => (r.index === 2 ? { ...r, steps: [{ text: '召唤 阿卢绯尔', do: [{ idle: 'summon', code: C }, 'end-turn'] }] } : r));
    const t = coverageStats(expanded, BRANDED, coverage);
    assert.equal(t.unplayableNoExpansion, 6);
    assert.deepEqual(t.topTypes.find((x) => x.keys.join() === String(C)), { keys: [C], n: 1, noExpansion: 0 });
    assert.match(coverageLines(BRANDED, t).join('\n'), /走不通的 7 手里，6 手连搜索/);
  });

  test('走得通的路线缺场面值：抛错并提示重跑', () => {
    assert.throws(() => coverageStats(rows, BRANDED, coverage.map((c) => (c.index === 0 ? { ...c, values: {} } : c))), /缺走得通的路线的场面值[\s\S]*route-coverage\.js/);
  });

  test('覆盖数据和 JSONL 对不上：手数不同、种子不同、少一手、路线不在卡组数据里，都抛错并提示重跑', () => {
    assert.throws(() => coverageStats(rows, BRANDED, coverage.slice(1)), /7 手[\s\S]*8 手[\s\S]*route-coverage\.js/);
    assert.throws(() => coverageStats(rows, BRANDED, coverage.map((c) => (c.index === 3 ? { ...c, seed: 1 } : c))), /第 3 手的种子 1/);
    assert.throws(() => coverageStats(rows, BRANDED, coverage.map((c) => (c.index === 3 ? { ...c, index: 99 } : c))), /第 3 手不在/);
    assert.throws(() => coverageStats(rows, BRANDED, coverage.map((c) => (c.index === 0 ? { ...c, routes: ['gone'] } : c))), /路线 gone 不在卡组数据里/);
  });
});

describe('一手里走得通的路线：要的起手卡在手里，并且引擎重放每步都合法', () => {
  let engine;
  before(async () => { engine = await openTestEngine(); });

  test('白之圣女线自己的起手：白之圣女线照原样走得通；缺要的起手卡的路线两种都不算', async () => {
    const { routes, withPass } = await playableRoutes(engine, BRANDED, { hand: route('white-saint').hand, seed: 7 });
    assert.ok(routes.includes('white-saint'), routes.join());
    assert.ok(![...routes, ...withPass].includes('white-albaz'), '手里没有白之落胤');
  });

  test('全是手坑：一条都走不通', async () => {
    assert.deepEqual(await playableRoutes(engine, BRANDED, { hand: BRICK, seed: 7 }), { routes: [], withPass: [], values: {} });
  });

  test('白之圣女线的起手换进一张增殖的Z：回合开始多一个路线没写的连锁窗口，照原样走不通，放行掉才走得通（记在 withPass）', async () => {
    const hand = [...route('white-saint').hand.slice(0, 4), G];
    const r = await playableRoutes(engine, BRANDED, { hand, seed: 7 });
    assert.deepEqual([r.routes, r.withPass], [[], ['white-saint']]);
  });

  test('同一个诱发换了提示形式：起手有落胤与圣女时，结束阶段吞喰圣痕之龙的检索不再单独问发不发动，而是并进连锁窗口；放行模式选窗口里吞喰圣痕之龙的发动，照原样走不通', async () => {
    const hand = [route('aluber').needs, VIRTUOUS, ...route('aluber').hand.slice(2)];
    const r = await playableRoutes(engine, BRANDED, { hand, seed: 7 });
    assert.deepEqual([r.routes, r.withPass], [[], ['aluber']]);
  });

  test('放到回合结束（finish）时遇到路线没写的可选诱发（起手的卡尔塔西亚在结束阶段问发不发动）：放行模式选不发动，照原样走不通', async () => {
    const hand = [route('aluber').needs, CARTESIA, VIRTUOUS, ...route('aluber').hand.slice(3)];
    const r = await playableRoutes(engine, BRANDED, { hand, seed: 7 });
    assert.deepEqual([r.routes, r.withPass], [[], ['aluber']]);
  });

  test('每条走得通的路线（两种都算）记下场面值：10 × 终场打断数 + 剩余手牌', async () => {
    const r = await playableRoutes(engine, BRANDED, { hand: route('white-saint').hand, seed: 7 });
    assert.equal(r.values['white-saint'], 24); // 三英 + 卡尔塔西亚两个打断，剩 4 张手牌
    assert.deepEqual(Object.keys(r.values).sort(), [...r.routes, ...r.withPass].sort());
  });

  test('放行只管连锁窗口和提示形式：缺了路线后面要从卡组叫的卡（白之落胤只带 1 张，已在手里，阿卢绯尔线第 9 步灰烬龙叫不到它）放行后也走不通', async () => {
    const hand = [route('aluber').needs, A, ...route('aluber').hand.slice(2)];
    await assert.rejects(playRoute(engine, BRANDED, { ...route('aluber'), hand }, { seed: 7, passExtraChains: true, yesEffects: (await playRoute(engine, BRANDED, route('aluber'))).yesEffects }), /第 9 步/);
    const r = await playableRoutes(engine, BRANDED, { hand, seed: 7 });
    assert.ok(![...r.routes, ...r.withPass].includes('aluber'));
  });
});

describe('scripts/route-coverage.js', () => {
  const SCRIPT = fileURLToPath(new URL('../scripts/route-coverage.js', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'yugioh-coverage-'));
  after(() => rmSync(dir, { recursive: true, force: true }));

  test('编的 3 手（2 手能走、1 手不能）：打印 2/3，覆盖数据逐手对，报告的第一节就是打印的那段', () => {
    const rows = [row(0, route('white-saint').hand, ['white-saint']), row(1, BRICK), row(2, route('nadir-servant').hand, ['nadir-servant'])];
    const jsonl = join(dir, 'three.jsonl'); const out = join(dir, 'three-coverage.jsonl'); const md = join(dir, 'three.md'); const tree = join(dir, 'three-tree.js');
    writeFileSync(jsonl, rows.map((r) => `${JSON.stringify(r)}\n`).join(''));
    const r = spawnSync(process.execPath, [SCRIPT, jsonl, '--out', out, '--tree', tree, '--report', md, '--engine', ENGINE_DIR], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /\*\*2\/3 手至少有一条路线走得通\*\*/);
    const coverage = parseJsonl(readFileSync(out, 'utf8'));
    assert.deepEqual(coverage.map((c) => c.routes.length > 0), [true, false, true]);
    assert.deepEqual(coverage[1].withPass, []);
    assert.ok(coverage[0].routes.includes('white-saint') && coverage[2].routes.includes('nadir-servant'));
    const report = readFileSync(md, 'utf8');
    const first = report.split('\n## ')[1];
    assert.ok(first.startsWith('路线覆盖\n'), '报告的第一节是「路线覆盖」');
    const printed = r.stdout.split('\n\n逐手结果写到')[0];
    assert.equal(first.slice('路线覆盖\n\n'.length).trimEnd(), printed.trimEnd());
    assert.match(printed, /\| （没有起手速查里的关键卡） \| 1 \| 100\.0% \|/);
    // 决策树按这 3 手的覆盖数据重新生成，写到 --tree 给的地方（不碰仓里的 src/decks/branded-tree.js）
    assert.equal(readFileSync(tree, 'utf8'), treeFileText(buildTree(BRANDED, coveredHands(rows, BRANDED, coverage))));
  });

  test('读不了 JSONL：退出 2', () => {
    const r = spawnSync(process.execPath, [SCRIPT, join(dir, 'nope.jsonl'), '--out', join(dir, 'x.jsonl'), '--report', join(dir, 'x.md'), '--engine', ENGINE_DIR], { encoding: 'utf8' });
    assert.equal(r.status, 2);
  });
});

// 提交的覆盖数据是用现在的路线数据算的：路线改了没重跑 scripts/route-coverage.js，这里红（500 手约 10 秒）
const JSONL = fileURLToPath(new URL('../docs/opening-analysis.jsonl', import.meta.url));
const COVERAGE = fileURLToPath(new URL('../docs/route-coverage.jsonl', import.meta.url));
describe('提交的覆盖数据', { skip: !existsSync(JSONL) || !existsSync(COVERAGE) }, () => {
  test('docs/route-coverage.jsonl 等于用现在的路线数据逐手重放算出的', async () => {
    const engine = await openTestEngine();
    const rows = parseJsonl(readFileSync(JSONL, 'utf8'));
    assert.equal(readFileSync(COVERAGE, 'utf8'), coverageText(await coverRows(engine, BRANDED, rows)));
  });
});
