import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { BRANDED } from '../src/decks/branded.js';
import { TREE } from '../src/decks/branded-tree.js';
import { checkDeck } from '../src/deck.js';
import { parseJsonl } from '../src/opening-report.js';
import { coveredHands } from '../src/route-coverage.js';
import { bestRoutes, buildTree, checkTree, checkTreeLeaves, leaflessRoutes, leavesOf, questionsOf, scoreTree, treeFileText, treeView, walkTree } from '../src/tree.js';

const rows = parseJsonl(readFileSync(new URL('../docs/opening-analysis.jsonl', import.meta.url), 'utf8'));
const coverage = parseJsonl(readFileSync(new URL('../docs/route-coverage.jsonl', import.meta.url), 'utf8'));
const hands = coveredHands(rows, BRANDED, coverage);
const clone = () => structuredClone(BRANDED);

describe('决策树数据（#52）', () => {
  test('叶子都指向存在的路线；当过至少一手最好路线的路线都有叶子，没有叶子的路线在 500 手里一手都不是最好路线', () => {
    const ids = new Set(BRANDED.routes.map((r) => r.id));
    const leaves = leavesOf(BRANDED.tree);
    for (const l of leaves) assert.ok(ids.has(l.route), `叶子指向 ${l.route}`);
    assert.deepEqual(checkTreeLeaves(BRANDED, BRANDED.tree, hands), []);
    for (const r of leaflessRoutes(BRANDED, BRANDED.tree, hands)) assert.equal(r.best, 0, r.id);
    assert.deepEqual(checkTree(BRANDED), []);
    assert.deepEqual(checkDeck(BRANDED), []);
  });

  test('提交的树等于脚本用路线数据和 500 手的路线覆盖数据重算的（文件全文也一样）', () => {
    assert.equal(hands.length, 500);
    assert.deepEqual(buildTree(BRANDED, hands), TREE);
    assert.equal(readFileSync(new URL('../src/decks/branded-tree.js', import.meta.url), 'utf8'), treeFileText(buildTree(BRANDED, hands)));
  });

  test('每个问题都真是分岔：一条路上不重复问同一张卡', () => {
    for (const l of leavesOf(TREE)) assert.equal(new Set(l.path.map((p) => p.card)).size, l.path.length);
    assert.ok(leavesOf(TREE).length >= 2);
  });

  test('checkTreeLeaves 查得出：当过最好路线却没有叶子的路线；一手都不是最好路线的不算问题', () => {
    const only = { route: 'white-albaz' };
    const hs = [{ hand: [1], value: 0, values: { 'white-saint': 24, 'white-albaz': 20 } }, { hand: [2], value: 0, values: { 'white-albaz': 20, aluber: 14 } }];
    assert.match(checkTreeLeaves(BRANDED, only, hs).join('\n'), /路线 white-saint 是 1 手的最好路线，却没有叶子指向它/);
    assert.ok(!checkTreeLeaves(BRANDED, only, hs).join('\n').includes('aluber'));
    assert.deepEqual(leaflessRoutes(BRANDED, only, hs).find((r) => r.id === 'aluber'), { id: 'aluber', best: 0 });
  });

  test('查得出：叶子指向不存在的路线、重复问同一张卡、缺一边、问了速查之外的卡、覆盖措辞指向树里没有的卡或是空的', () => {
    const t = (edit) => { const d = clone(); edit(d); return checkTree(d).join('\n'); };
    const firstLeaf = (n) => (n.route !== undefined ? n : firstLeaf(n.yes));
    const innerChild = (n) => [n.yes, n.no].find((c) => c.card !== undefined); // 根下面第一个还是问题的节点
    assert.match(t((d) => { firstLeaf(d.tree).route = 'nope'; }), /不存在的路线 nope/);
    assert.match(t((d) => { innerChild(d.tree).card = d.tree.card; }), /重复问了/);
    assert.match(t((d) => { delete d.tree.no; }), /缺「是」或「否」/);
    assert.match(t((d) => { d.tree.card = 14558127; }), /不在起手速查里/);
    assert.match(t((d) => { d.treeText.questions[14558127] = '？'; }), /不在树里/);
    assert.match(t((d) => { d.treeText.questions[d.tree.card] = ' '; }), /措辞是空的/);
  });
});

describe('questionsOf：树里问了几张不同的卡', () => {
  test('同一张卡在不同分支里重复问只算一次，叶子不算', () => {
    const tree = { card: 1, yes: { card: 2, yes: { route: 'a' }, no: { route: 'b' } }, no: { card: 2, yes: { route: 'c' }, no: { card: 3, yes: { route: 'd' }, no: { route: 'e' } } } };
    assert.deepEqual(questionsOf(tree), [1, 2, 3]);
    assert.deepEqual(questionsOf({ route: 'a' }), []);
    assert.equal(questionsOf(TREE).length, new Set(JSON.stringify(TREE).match(/"card":\d+/g)).size);
  });
});

describe('最好路线和导向正确率的口径', () => {
  test('bestRoutes：只看能走通的路线（覆盖数据的 values 里有的），并列都算，都走不通是空', () => {
    assert.deepEqual(bestRoutes({ values: { a: 30, b: 30, c: 20 } }), ['a', 'b']);
    assert.deepEqual(bestRoutes({ values: {} }), []);
    assert.deepEqual(bestRoutes({}), []);
  });

  test('scoreTree：命中并列的任一条算对；没有路线能走的手不算对但留在分母；严格口径要路线值等于最好场面值（模拟的最好值和路线值里最高的）', () => {
    const tree = { card: 1, yes: { route: 'a' }, no: { route: 'b' } };
    const rs = [
      { hand: [1], value: 30, values: { a: 30, b: 30 } }, // 并列，走 a：对、严格对
      { hand: [2], value: 30, values: { a: 30, b: 30 } }, // 并列，走 b：对、严格对
      { hand: [1], value: 40, values: { a: 30, b: 20 } }, // 走 a 是最好路线，但没到最好场面值：对、严格不对
      { hand: [2], value: 30, values: { a: 30, b: 20 } }, // 走 b，最好是 a：错
      { hand: [2], value: 10, values: {} }, // 没有路线能走：不算
      { hand: [1], value: 20, values: { a: 25 } }, // 路线比跑模拟时的最好值还高（新路线）：对、严格对
    ];
    const s = scoreTree(tree, rs);
    assert.deepEqual([s.total, s.withRoute, s.noRoute, s.correct, s.strict], [6, 5, 1, 4, 3]);
    assert.deepEqual(s.perRoute, { a: { reached: 3, correct: 3 }, b: { reached: 3, correct: 1 } });
    assert.deepEqual(s.single, { route: 'a', correct: 5 });
  });

  test('walkTree：手里有就走是', () => {
    const tree = { card: 1, yes: { card: 2, yes: { route: 'x' }, no: { route: 'y' } }, no: { route: 'z' } };
    assert.equal(walkTree(tree, [1, 2]), 'x');
    assert.equal(walkTree(tree, [1, 3]), 'y');
    assert.equal(walkTree(tree, [3]), 'z');
  });

  test('buildTree：一手都没赢过的路线，靠自己的起手也有叶子；只有一条路线就不问', () => {
    const t = buildTree(BRANDED, []);
    assert.deepEqual(new Set(leavesOf(t).map((l) => l.route)), new Set(BRANDED.routes.map((r) => r.id)));
    assert.deepEqual(buildTree({ ...BRANDED, routes: [BRANDED.routes[0]] }, []), { route: BRANDED.routes[0].id });
  });

  test('提交的树的导向正确率和报告里写的一样，比永远指同一条路线强', () => {
    const s = scoreTree(TREE, hands);
    assert.equal(s.total, 500);
    const text = readFileSync(new URL('../docs/opening-analysis.md', import.meta.url), 'utf8');
    assert.ok(text.includes(`**正确导向 ${s.correct} / 500 手**`));
    assert.ok(s.correct > s.single.correct);
  });
});

describe('treeView', () => {
  test('问题措辞：有覆盖用覆盖，没有用默认；平铺的叶子和嵌套的一致；指向的路线不存在就抛错', () => {
    const routes = BRANDED.routes.map((r) => ({ id: r.id, name: r.name, needs: { code: r.needs }, end: { interrupts: 1 }, steps: r.steps }));
    const v = treeView(BRANDED, routes);
    let asked = 0;
    const walk = (n) => { if (n.card) { asked++; assert.equal(n.question, BRANDED.treeText.questions[n.card.code] ?? `手里有「${n.card.md}」吗？`); walk(n.yes); walk(n.no); } };
    walk(v.root);
    assert.ok(asked > 0);
    assert.deepEqual(v.leaves.map((l) => l.route.id), leavesOf(TREE).map((l) => l.route));
    assert.throws(() => treeView(BRANDED, routes.slice(1)), /不存在/);
  });
});
