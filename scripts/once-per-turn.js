// 「每回合一次」表的生成：引擎的卡牌脚本 → src/decks/branded-once-per-turn.js（不手改；测试核对它等于这里重算的）。规则见 src/once-per-turn.js 文件头。
// 用法：node scripts/once-per-turn.js [--engine 目录] [--out 文件]；换了引擎数据的版本（scripts/prepare-engine.js 的 SCRIPTS_SHA）、卡组加了卡、或改了覆盖表之后跑一遍。
// 引擎目录默认 $YUGIOH_ENGINE，再默认 ~/.cache/mimi-yugioh/engine（和测试、./ci 同一份）。
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { BRANDED } from '../src/decks/branded.js';
import { ONCE_PER_TURN_OVERRIDES } from '../src/decks/branded-ledger.js';
import { openEngineFiles } from '../src/engine-files.js';
import { buildOncePerTurn, oncePerTurnFileText } from '../src/once-per-turn.js';
import { engineDirFrom } from './opening-common.js';

const { values } = parseArgs({ options: { engine: { type: 'string' }, out: { type: 'string' } } });
const files = openEngineFiles(engineDirFrom(values.engine));
const codes = [...BRANDED.main, ...BRANDED.extra].map((e) => e.code);
const entries = buildOncePerTurn(codes, files.scriptReader, ONCE_PER_TURN_OVERRIDES);
files.close();
const out = values.out ?? 'src/decks/branded-once-per-turn.js';
writeFileSync(out, oncePerTurnFileText(entries));
console.log(`${new Set(codes).size} 张卡、${entries.length} 个每回合一次的效果 → ${out}`);
