// src/once-per-turn.js：从卡牌脚本（Lua）的 initial_effect 认出「每回合一次」的效果，生成账本的表
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BRANDED } from '../src/decks/branded.js';
import { ONCE_PER_TURN_GISTS, ONCE_PER_TURN_OVERRIDES } from '../src/decks/branded-ledger.js';
import { ONCE_PER_TURN_GENERATED } from '../src/decks/branded-once-per-turn.js';
import { openEngineFiles } from '../src/engine-files.js';
import { buildOncePerTurn, oncePerTurnFileText } from '../src/once-per-turn.js';
import { ENGINE_DIR } from './helpers.js';

// 一张卡的脚本：initial_effect 的正文照 Project Ignis 的写法
const lua = (body) => `--test\nlocal s,id=GetID()\nfunction s.initial_effect(c)\n${body}\nend\nfunction s.other(e)\n\tlocal e9=Effect.CreateEffect(e:GetHandler())\n\te9:SetCountLimit(1,id)\n\te9:SetType(EFFECT_TYPE_IGNITION)\n\tc:RegisterEffect(e9)\nend\n`;
const build = (scripts, overrides = []) => buildOncePerTurn(Object.keys(scripts).map(Number), (name) => scripts[Number(name.slice(1, -4))] ?? null, overrides);

test('有 SetCountLimit 的可发动效果：描述号的低位 n、卡片上的第几个效果（按登记先后）', () => {
  const got = build({
    100: lua(`\tlocal e1=Effect.CreateEffect(c)
\te1:SetDescription(aux.Stringid(id,0))
\te1:SetType(EFFECT_TYPE_IGNITION)
\te1:SetRange(LOCATION_HAND)
\te1:SetCountLimit(1,id)
\tc:RegisterEffect(e1)
\tlocal e2=Effect.CreateEffect(c)
\te2:SetType(EFFECT_TYPE_SINGLE)
\tc:RegisterEffect(e2)
\tlocal e3=Effect.CreateEffect(c)
\te3:SetDescription(aux.Stringid(id,1))
\te3:SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_O)
\te3:SetCountLimit(1,{id,1})
\tc:RegisterEffect(e3)`),
  });
  assert.deepEqual(got, [
    { code: 100, n: 0, label: '①' },
    { code: 100, n: 1, label: '③' },
  ]);
});

// 一个效果的几行：eff('e1', ['SetDescription(aux.Stringid(id,0))', …]) → local e1=… 、e1:… 、c:RegisterEffect(e1)
const eff = (v, sets, create = 'Effect.CreateEffect(c)') => [`\tlocal ${v}=${create}`, ...sets.map((x) => `\t${v}:${x}`), `\tc:RegisterEffect(${v})`].join('\n');

test('复制出来的效果算同一个（只列一次）；同一个计数（id 和 {id,0}）落在两个效果上是「共用一次」', () => {
  const got = build({
    200: lua([
      eff('e1', ['SetDescription(aux.Stringid(id,0))', 'SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_O)', 'SetCode(EVENT_SUMMON_SUCCESS)', 'SetCountLimit(1,id)']),
      eff('e2', ['SetCode(EVENT_SPSUMMON_SUCCESS)'], 'e1:Clone()'),
      eff('e3', ['SetDescription(aux.Stringid(id,1))', 'SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_O)', 'SetRange(LOCATION_GRAVE)', 'SetCountLimit(1,{id,0})']),
    ].join('\n')),
  });
  assert.deepEqual(got, [
    { code: 200, n: 0, label: '①', shared: '①②共用一次' },
    { code: 200, n: 1, label: '②', shared: '①②共用一次' },
  ]);
});

test('不发动的效果（永续、召唤手续）有计数也不进表；没写描述的报 0；不写计数的 SetCountLimit(1) 也算，各算各的', () => {
  const got = build({
    300: lua([
      eff('e1', ['SetType(EFFECT_TYPE_FIELD)', 'SetCode(EFFECT_SPSUMMON_PROC)', 'SetRange(LOCATION_HAND)', 'SetCountLimit(1,id,EFFECT_COUNT_CODE_OATH)']),
      eff('e2', ['SetType(EFFECT_TYPE_ACTIVATE)', 'SetCode(EVENT_FREE_CHAIN)', 'SetCountLimit(1,{id,1})']),
      eff('e3', ['SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_CONTINUOUS)', 'SetRange(LOCATION_GRAVE)', 'SetCountLimit(1,{id,2})']),
      eff('e4', ['SetDescription(aux.Stringid(id,1))', 'SetType(EFFECT_TYPE_QUICK_O)', 'SetRange(LOCATION_MZONE)', 'SetCountLimit(1)']),
      eff('e5', ['SetDescription(aux.Stringid(id,2))', 'SetType(EFFECT_TYPE_QUICK_O)', 'SetRange(LOCATION_MZONE)', 'SetCountLimit(1)']),
    ].join('\n')),
  });
  assert.deepEqual(got, [
    { code: 300, n: 0, label: '②' },
    { code: 300, n: 1, label: '④' },
    { code: 300, n: 2, label: '⑤' },
  ]);
});

test('两个效果描述号相同：靠发动时在哪个区分开；区也分不开就报错', () => {
  const two = (r2, r3) => lua([
    eff('e2', ['SetDescription(aux.Stringid(id,1))', 'SetType(EFFECT_TYPE_QUICK_O)', `SetRange(${r2})`, 'SetCountLimit(1,{id,1})']),
    eff('e3', ['SetDescription(aux.Stringid(id,1))', 'SetType(EFFECT_TYPE_FIELD+EFFECT_TYPE_TRIGGER_O)', `SetRange(${r3})`, 'SetCountLimit(1,{id,2})']),
  ].join('\n'));
  assert.deepEqual(build({ 400: two('LOCATION_MZONE', 'LOCATION_GRAVE') }), [
    { code: 400, n: 1, zone: 'monsters', label: '①' },
    { code: 400, n: 1, zone: 'grave', label: '②' },
  ]);
  assert.throws(() => build({ 400: two('LOCATION_MZONE|LOCATION_GRAVE', 'LOCATION_GRAVE') }), /400 有两个效果的描述号都是 1/);
});

test('辅助函数造的效果：Fusion.CreateSummonEff 报系统字串 1170；不认识的辅助函数要在覆盖表里写 n', () => {
  assert.deepEqual(build({ 500: lua(eff('e1', ['SetCountLimit(1,id,EFFECT_COUNT_CODE_OATH)'], 'Fusion.CreateSummonEff({handler=c,exactcount=2})')) }), [
    { code: 500, n: 1170, label: '①' },
  ]);
  const odd = { 600: lua(eff('e1', ['SetCountLimit(1,id)'], 'Ritual.CreateProc({handler=c})')) };
  assert.throws(() => build(odd), /600 的 e1 由 Ritual\.CreateProc 造/);
  assert.deepEqual(build(odd, [{ code: 600, effect: 'e1', n: 1171, why: '测试' }]), [{ code: 600, n: 1171, label: '①' }]);
});

test('覆盖表改第几个效果：指一组复制里的哪一个都行；指不存在的变量名报错', () => {
  const scripts = {
    700: lua([
      eff('e1a', ['SetType(EFFECT_TYPE_SINGLE)']),
      eff('e1b', [], 'e1a:Clone()'),
      eff('e2', ['SetDescription(aux.Stringid(id,0))', 'SetType(EFFECT_TYPE_SINGLE+EFFECT_TYPE_TRIGGER_O)', 'SetCountLimit(1,id)']),
      eff('e2b', [], 'e2:Clone()'),
    ].join('\n')),
  };
  assert.deepEqual(build(scripts), [{ code: 700, n: 0, label: '②' }]);
  assert.deepEqual(build(scripts, [{ code: 700, effect: 'e2b', label: '①', why: '测试' }]), [{ code: 700, n: 0, label: '①' }]);
  assert.throws(() => build(scripts, [{ code: 700, effect: 'e9', label: '①', why: '测试' }]), /700 的 e9 不是/);
  assert.throws(() => build({ 1: null }), /没有 1 的卡牌脚本/);
});

describe('烙印的表（引擎的卡牌脚本）', () => {
  test('提交的 branded-once-per-turn.js 等于用引擎脚本和覆盖表重算的（文件全文也一样）', () => {
    const files = openEngineFiles(ENGINE_DIR);
    try {
      const codes = [...BRANDED.main, ...BRANDED.extra].map((e) => e.code);
      const text = oncePerTurnFileText(buildOncePerTurn(codes, files.scriptReader, ONCE_PER_TURN_OVERRIDES));
      assert.equal(readFileSync(new URL('../src/decks/branded-once-per-turn.js', import.meta.url), 'utf8'), text, '重跑 node scripts/once-per-turn.js');
    } finally { files.close(); }
  });

  test('第几个效果对得上卡片原文（ygocdb 的编号，覆盖表改过的和没改的各挑几张）', () => {
    const labels = (code) => ONCE_PER_TURN_GENERATED.filter((e) => e.code === code).map((e) => `${e.label}${e.zone ? `@${e.zone}` : ''}${e.shared ? '共用' : ''}`);
    assert.deepEqual(labels(55273560), ['②@monsters', '③@grave'], '白之圣女：②③描述号相同，靠区分开');
    assert.deepEqual(labels(41373230), ['③'], '灰烬龙：「这个卡名的③的效果1回合只能使用1次」');
    assert.deepEqual(labels(76666602), ['①', '③'], '吞喰圣痕之龙：「①③的效果1回合各能使用1次」（覆盖表）');
    assert.deepEqual(labels(44146295), ['②'], '冰剑龙：「②：自己·对方回合1次」（覆盖表）');
    assert.deepEqual(labels(60303688), ['①', '②'], '教导之圣女：「①②的效果1回合各能使用1次」（覆盖表）');
    assert.deepEqual(labels(62962630), ['①共用', '②共用'], '阿卢绯尔：「①②的效果1回合只能有1次使用其中任意1个」');
    assert.deepEqual(labels(36637374), ['①'], '烙印开幕：②是代替除外（永续），不发动，引擎不报');
  });

  test('每一项都有一句话概括，概括表里没有对不上的；覆盖表每条写了原因', () => {
    const keys = new Set(ONCE_PER_TURN_GENERATED.map((e) => `${e.code}:${e.label}`));
    assert.deepEqual([...keys].filter((k) => !ONCE_PER_TURN_GISTS[k]), []);
    assert.deepEqual(Object.keys(ONCE_PER_TURN_GISTS).filter((k) => !keys.has(k)), []);
    for (const o of ONCE_PER_TURN_OVERRIDES) assert.ok(o.why?.trim(), `${o.code} ${o.effect} 没写原因`);
    assert.ok(BRANDED.ledger.oncePerTurn.every((e) => e.gist));
  });
});
