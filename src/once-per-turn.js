// 「每回合一次」表的生成：读卡牌脚本（Project Ignis 的 Lua）里 s.initial_effect 的正文，认出带 SetCountLimit 的可发动效果，
// 生成资源账本用的表（src/decks/branded-once-per-turn.js，由 scripts/once-per-turn.js 写，不手改；测试核对它等于重算的）。
// 引擎（ocgcore-wasm）的消息只报卡密码和效果描述号，不报「这个效果每回合一次」，所以从脚本里读，不从引擎问。
//
// 每个效果读这些（只认 initial_effect 里一行一句的写法，别的函数里登记的效果不算）：
//   local eX=Effect.CreateEffect(c)              一个效果；local eY=eX:Clone() 复制当时的全部设置，之后各改各的
//   local eX=Fusion.CreateSummonEff(...)         辅助函数造的效果：设置照 HELPERS（来自那个函数的源码）；不认识的辅助函数推不出描述号
//   eX:SetDescription(aux.Stringid(id,n))        n = 引擎报的描述号的低位（src/interrupts.js 的 effectIndexOf）；没写描述时引擎报 0
//   eX:SetType(...)                              ACTIVATE / IGNITION / QUICK_* / TRIGGER_* 是可发动的；永续、召唤手续这类不发动，引擎不报，不进表
//   eX:SetRange(LOCATION_…)                      同一张卡两个效果描述号相同时（白之圣女的②③）靠发动时在哪个区分开
//   eX:SetCountLimit(1[,id | {id,k}][,…])       有它就是每回合一次；同一个计数（id 和 {id,0} 是同一个）落在卡片上不同的效果上，就是「共用一次」；
//                                                不写计数的（SetCountLimit(1)）是每张卡各算一次，也进表
//   c:RegisterEffect(eX)                         按登记先后数卡片上的第几个效果（①②③…）：复制出来的效果和原来的算同一个
// 第几个效果是按「脚本照卡片原文的顺序登记效果」推的；原文没编号的效果脚本也登记（「不能作为融合素材」），或者原文的一个效果脚本登记在别处时，
// 推出来的不对，在覆盖表里改（overrides：{ code, effect: 脚本里的变量名, label?, n?, why }，指一组复制出来的效果里的任何一个都行）。纯函数。

const ACTIVATED = /EFFECT_TYPE_(ACTIVATE|IGNITION|QUICK_O|QUICK_F|TRIGGER_O|TRIGGER_F)\b/;
const ZONES = { LOCATION_HAND: 'hand', LOCATION_MZONE: 'monsters', LOCATION_SZONE: 'spellTraps', LOCATION_GRAVE: 'grave', LOCATION_REMOVED: 'banished' };
const LABELS = '①②③④⑤⑥⑦⑧⑨';
// 辅助函数造的效果：proc_fusion_spell.lua 的 Fusion.CreateSummonEff 不给 desc 时 SetDescription(1170)、SetType(EFFECT_TYPE_ACTIVATE)
const HELPERS = { 'Fusion.CreateSummonEff': { n: 1170, type: 'EFFECT_TYPE_ACTIVATE' } };

const initialEffect = (code, text) => {
  const m = /^function s\.initial_effect\(c\)\s*$([\s\S]*?)^end\b/m.exec(text);
  if (!m) throw new Error(`${code} 的脚本里没有 s.initial_effect`);
  return m[1];
};

// SetCountLimit 的参数 → 计数的名字（同名 = 共用一次）；不写计数的每个效果自己一个
const counterOf = (code, args, self) => {
  const m = /^\s*\d+\s*(?:,\s*(\{[^}]*\}|[\w]+))?/.exec(args);
  if (!m?.[1]) return `per-card:${self}`;
  const [id, k = '0'] = m[1].replace(/[{}\s]/g, '').split(',');
  return `${id === 'id' ? code : id}:${k}`;
};

// 一张卡的脚本 → 登记了的效果 [{ name, head（这组复制里最早的变量名）, group（第几个效果，从 1 起）, n, type, range, counter }]
export function effectsOf(code, text) {
  const vars = new Map();
  const registered = [];
  let groups = 0;
  for (const line of initialEffect(code, text).split('\n')) {
    let m;
    if ((m = /^\s*local\s+(\w+)\s*=\s*Effect\.CreateEffect\(/.exec(line))) vars.set(m[1], { name: m[1], n: 0, type: '', range: '', counter: null });
    else if ((m = /^\s*local\s+(\w+)\s*=\s*(\w+):Clone\(\)/.exec(line))) {
      if (vars.has(m[2])) vars.set(m[1], { ...vars.get(m[2]), name: m[1], cloneOf: m[2], group: undefined });
    } else if ((m = /^\s*local\s+(\w+)\s*=\s*([A-Za-z_][\w.]*)\s*[({]/.exec(line))) {
      const helper = !/\bdesc\s*=/.test(line) && HELPERS[m[2]];
      vars.set(m[1], { name: m[1], n: helper ? helper.n : null, type: helper ? helper.type : null, range: '', counter: null, helper: m[2] });
    } else if ((m = /^\s*(\w+):(SetDescription|SetType|SetRange|SetCountLimit)\((.*)\)\s*$/.exec(line)) && vars.has(m[1])) {
      const e = vars.get(m[1]);
      if (m[2] === 'SetDescription') {
        const d = /^aux\.Stringid\(id,\s*(\d+)\)$|^(\d+)$/.exec(m[3]);
        e.n = d ? Number(d[1] ?? d[2]) : null;
      }
      if (m[2] === 'SetType') e.type = m[3];
      if (m[2] === 'SetRange') e.range = m[3];
      if (m[2] === 'SetCountLimit') e.counter = counterOf(code, m[3], m[1]);
    } else if ((m = /^\s*c:RegisterEffect\((\w+)\)/.exec(line)) && vars.has(m[1])) {
      const e = vars.get(m[1]);
      const source = e.cloneOf && vars.get(e.cloneOf);
      e.group = source?.group ?? ++groups;
      e.head = source?.head ?? e.name;
      registered.push(e);
    }
  }
  return registered;
}

// 卡组里每张卡 → 表 [{ code, n, zone?, label, shared? }]，按密码、再按卡片上的先后排；scriptReader('c<密码>.lua') 给脚本全文
export function buildOncePerTurn(codes, scriptReader, overrides = []) {
  const out = [];
  for (const code of [...new Set(codes)].sort((a, b) => a - b)) {
    const text = scriptReader(`c${code}.lua`);
    if (text == null) throw new Error(`没有 ${code} 的卡牌脚本`);
    const mine = overrides.filter((o) => o.code === code);
    const effects = effectsOf(code, text);
    for (const o of mine) if (!effects.some((e) => e.name === o.effect)) throw new Error(`覆盖表里 ${code} 的 ${o.effect} 不是 initial_effect 里登记的效果`);
    const rows = [];
    for (const e of effects) {
      if (!e.counter) continue;
      const o = mine.find((x) => x.effect === e.name || x.effect === e.head || effects.find((y) => y.name === x.effect)?.head === e.head);
      const n = o?.n ?? e.n;
      if (e.type === null && o?.n === undefined) throw new Error(`${code} 的 ${e.name} 由 ${e.helper} 造，推不出描述号和是不是可发动的：在覆盖表里写 n`);
      if (e.type !== null && !ACTIVATED.test(e.type)) continue;
      if (n === null) throw new Error(`${code} 的 ${e.name} 的描述号推不出来：在覆盖表里写 n`);
      const label = o?.label ?? LABELS[e.group - 1];
      if (rows.some((r) => r.n === n && r.label === label)) continue; // 复制出来的（召唤和特殊召唤各一个之类）
      rows.push({ n, label, range: e.range, counter: e.counter });
    }
    for (const r of rows) {
      const same = rows.filter((x) => x.n === r.n);
      if (same.length > 1) {
        const zones = r.range.split('|').map((s) => ZONES[s.trim()]);
        if (zones.length !== 1 || !zones[0] || same.some((x) => x !== r && x.range === r.range)) throw new Error(`${code} 有两个效果的描述号都是 ${r.n}，发动的区也分不开（${r.range || '没写'}）`);
        r.zone = zones[0];
      }
      const sharing = rows.filter((x) => x.counter === r.counter).map((x) => x.label);
      const shared = sharing.length > 1 ? `${[...new Set(sharing)].sort().join('')}共用一次` : undefined;
      out.push({ code, n: r.n, ...(r.zone ? { zone: r.zone } : {}), label: r.label, ...(shared ? { shared } : {}) });
    }
  }
  return out;
}

// 生成的文件全文（测试拿它和提交的文件逐字比）
export function oncePerTurnFileText(entries) {
  const row = (e) => `  { code: ${e.code}, n: ${e.n}${e.zone ? `, zone: '${e.zone}'` : ''}, label: '${e.label}'${e.shared ? `, shared: '${e.shared}'` : ''} },`;
  return `// 烙印卡组每张卡的「每回合一次」效果：由 scripts/once-per-turn.js 从引擎的卡牌脚本生成（规则见 src/once-per-turn.js 文件头），不手改；测试核对它等于重算的。
// 覆盖表和每个效果的一句话概括（gist）在 branded-ledger.js。
export const ONCE_PER_TURN_GENERATED = [
${entries.map(row).join('\n')}
];
`;
}
