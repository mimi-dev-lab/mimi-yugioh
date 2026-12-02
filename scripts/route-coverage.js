// 路线覆盖（#60）：读随机起手模拟的 JSONL（不重跑搜索），每手把现在卡组数据里的每条路线照原样重放，记下走得通的路线，
// 写覆盖数据（一行一手，格式见 src/route-coverage.js 开头），按它重新生成决策树（src/tree.js 的 buildTree），再重新生成报告（第一节「路线覆盖」），并打印同一节的正文。
// 用法：node scripts/route-coverage.js [JSONL…] [--out docs/route-coverage.jsonl] [--tree src/decks/branded-tree.js] [--report docs/opening-analysis.md] [--engine 引擎数据目录]
//   JSONL   一个或几个（opening-sim.js --shard 的各分片），默认 docs/opening-analysis.jsonl
//   改了路线数据之后跑；全部 500 手约 20 秒。参数不对、读不了 JSONL 退出 2。
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BRANDED } from '../src/decks/branded.js';
import { openEngine } from '../src/duel-session.js';
import { openEngineFiles } from '../src/engine-files.js';
import { JSONL_PATH, MD_PATH, buildReport, parseJsonl } from '../src/opening-report.js';
import { COVERAGE_PATH, coverageLines, coverageStats, coverageText, coveredHands, coverRows } from '../src/route-coverage.js';
import { TREE_PATH, buildTree, treeFileText } from '../src/tree.js';
import { engineDirFrom, failerFor } from './opening-common.js';

const fail = failerFor('route-coverage');
const { values, positionals } = parseArgs({ options: { out: { type: 'string' }, tree: { type: 'string' }, report: { type: 'string' }, engine: { type: 'string' } }, allowPositionals: true });
const inputs = positionals.length ? positionals : [JSONL_PATH];
let rows;
try { rows = parseJsonl(inputs.map((f) => readFileSync(f, 'utf8')).join('\n')); } catch (e) { fail(`读不了 ${inputs.join('、')}：${e.message}`); }

const engine = await openEngine(openEngineFiles(engineDirFrom(values.engine)));
const coverage = await coverRows(engine, BRANDED, rows);
const out = values.out ?? COVERAGE_PATH;
const report = values.report ?? MD_PATH;
const treeOut = values.tree ?? TREE_PATH;
const tree = buildTree(BRANDED, coveredHands(rows, BRANDED, coverage));
writeFileSync(out, coverageText(coverage));
writeFileSync(treeOut, treeFileText(tree));
writeFileSync(report, buildReport(rows, { ...BRANDED, tree }, { coverage }));
console.log(coverageLines(BRANDED, coverageStats(rows, BRANDED, coverage)).join('\n'));
console.log(`\n逐手结果写到 ${out}，决策树写到 ${treeOut}，报告写到 ${report}`);
