// 路线覆盖（#60）：读随机起手模拟的 JSONL（不重跑搜索），每手把现在卡组数据里的每条路线照原样重放，记下走得通的路线，
// 写覆盖数据（一行一手，格式见 src/route-coverage.js 开头），再重新生成报告（第一节「路线覆盖」），并打印同一节的正文。
// 用法：node scripts/route-coverage.js [JSONL…] [--out docs/route-coverage.jsonl] [--report docs/opening-analysis.md] [--engine 引擎数据目录]
//   JSONL   一个或几个（opening-sim.js --shard 的各分片），默认 docs/opening-analysis.jsonl
//   改了路线数据之后跑；全部 500 手约 10 秒。参数不对、读不了 JSONL 退出 2。
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BRANDED } from '../src/decks/branded.js';
import { openEngine } from '../src/duel-session.js';
import { openEngineFiles } from '../src/engine-files.js';
import { JSONL_PATH, MD_PATH, buildReport, parseJsonl } from '../src/opening-report.js';
import { COVERAGE_PATH, coverageLines, coverageStats, coverageText, coverRows } from '../src/route-coverage.js';
import { engineDirFrom, failerFor } from './opening-common.js';

const fail = failerFor('route-coverage');
const { values, positionals } = parseArgs({ options: { out: { type: 'string' }, report: { type: 'string' }, engine: { type: 'string' } }, allowPositionals: true });
const inputs = positionals.length ? positionals : [JSONL_PATH];
let rows;
try { rows = parseJsonl(inputs.map((f) => readFileSync(f, 'utf8')).join('\n')); } catch (e) { fail(`读不了 ${inputs.join('、')}：${e.message}`); }

const engine = await openEngine(openEngineFiles(engineDirFrom(values.engine)));
const coverage = await coverRows(engine, BRANDED, rows);
const out = values.out ?? COVERAGE_PATH;
const report = values.report ?? MD_PATH;
writeFileSync(out, coverageText(coverage));
writeFileSync(report, buildReport(rows, BRANDED, { coverage }));
console.log(coverageLines(BRANDED, coverageStats(rows, BRANDED, coverage)).join('\n'));
console.log(`\n逐手结果写到 ${out}，报告写到 ${report}`);
