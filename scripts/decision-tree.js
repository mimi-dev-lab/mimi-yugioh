// 决策树的生成（#52）：路线数据 + 500 手 JSONL + 路线覆盖数据 → src/decks/branded-tree.js（不手改；测试核对它等于这里重算的）。
// 用法：node scripts/decision-tree.js [JSONL] [--coverage docs/route-coverage.jsonl] [--out src/decks/branded-tree.js]；scripts/route-coverage.js 已经顺带重写这个文件，
// 只在改了起手速查（树能问的卡）而路线没改时单独跑它，再跑 scripts/opening-report.js 更新报告。
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BRANDED } from '../src/decks/branded.js';
import { JSONL_PATH, parseJsonl } from '../src/opening-report.js';
import { COVERAGE_PATH, coveredHands } from '../src/route-coverage.js';
import { TREE_PATH, buildTree, treeFileText } from '../src/tree.js';

const { values, positionals } = parseArgs({ options: { out: { type: 'string' }, coverage: { type: 'string' } }, allowPositionals: true });
const rows = parseJsonl(readFileSync(positionals[0] ?? JSONL_PATH, 'utf8'));
const coverage = parseJsonl(readFileSync(values.coverage ?? COVERAGE_PATH, 'utf8'));
const out = values.out ?? TREE_PATH;
writeFileSync(out, treeFileText(buildTree(BRANDED, coveredHands(rows, BRANDED, coverage))));
console.log(`${rows.length} 手 → ${out}`);
