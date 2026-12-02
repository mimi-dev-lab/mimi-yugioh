import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { BRANDED } from '../src/decks/branded.js';
import { ZONES } from '../src/route-view.js';
import { ENGINE_DIR, start } from './helpers.js';

const isGame8 = (r) => r.source.url.startsWith('https://game8.jp/');
const isSim = (r) => r.source.url.endsWith('/docs/opening-analysis.md'); // 本仓 500 手模拟（#37）里找到的路线
const get = async (url, path) => { const res = await fetch(`${url}${path}`); return { status: res.status, body: await res.json() }; };

describe('路线接口：GET /routes、GET /route?id=', () => {
  test('GET /routes：Game8 两条 + B站、T³ 文库补的四条 + 模拟里找到的六条路线，各写需要的起手卡、终场打断数、来源和引擎验证日期', async () => {
    const server = await start({ YUGIOH_ENGINE: ENGINE_DIR });
    try {
      const { status, body } = await get(server.url, '/routes');
      assert.equal(status, 200);
      assert.deepEqual(body.routes.map((r) => r.id), ['white-albaz', 'branded-fusion', 'aluber', 'white-saint', 'branded-fusion-aluber', 'high-spirits-fuwalos', 'high-spirits-shrouded', 'high-spirits-albaz', 'nadir-servant', 'high-spirits-any', 'opening-aluber', 'cartesia-albaz']);
      const albaz = body.routes.find((r) => r.id === 'white-albaz');
      assert.deepEqual([albaz.name, albaz.needs.code, albaz.needs.md, albaz.needs.jp], ['基本展开｜白之落胤初动', 73819701, '白之落胤', '白き竜の落胤']);
      assert.equal(albaz.interrupts, 2); // 终场：冰剑龙 镜翠幻种 1 + 赫之圣女 卡尔塔西亚 1，另两只 0
      assert.equal(body.routes.find((r) => r.id === 'branded-fusion').needs.md, '烙印融合');
      assert.deepEqual(body.routes.filter((r) => !isGame8(r) && !isSim(r)).map((r) => r.needs.md), ['惨绝戏之导化 阿卢绯尔', '烙印之气炎', '烙印之气炎', '天底的使徒']);
      const nadir = body.routes.find((r) => r.id === 'nadir-servant');
      assert.equal(nadir.interrupts, 3); // 终场：赫之圣女 卡尔塔西亚 1 + 盖着的落胤与圣女 1 + 烙印断罪 1
      const shrouded = body.routes.find((r) => r.id === 'high-spirits-shrouded');
      assert.equal(shrouded.interrupts, 3); // 终场：冰剑龙 镜翠幻种 1 + 赫之圣女 卡尔塔西亚 1 + 铁兽鸟 墨丘利耶 1（场上也能用），库妸㽗、黑衣龙之艾克利西亚 0
      assert.deepEqual(body.routes.filter(isGame8).map((r) => r.id), ['white-albaz', 'branded-fusion']);
      for (const r of body.routes.filter(isGame8)) assert.equal(r.source.date, '2026-11-20');
      for (const r of body.routes.filter((x) => !isGame8(x) && !isSim(x))) assert.match(r.source.url, /^https:\/\/(www\.bilibili\.com\/opus\/|docs\.ihex\.dev\/)/);
      // #62 改过的路线（开幕改弃白之圣女、天底线吞喰圣痕之龙的检索可以换一张）重新验证过
      const reverified = ['white-albaz', 'high-spirits-fuwalos', 'high-spirits-shrouded', 'nadir-servant'];
      for (const r of body.routes.filter((x) => !isSim(x))) assert.equal(r.verified, reverified.includes(r.id) ? '2026-12-02' : '2026-11-24', r.id);
      // 模拟里找到的路线：来源写那一手的种子（报告里按种子找得到搜出的步骤），打断数由共用的打断函数按终场算
      const sim = body.routes.filter(isSim);
      assert.deepEqual(sim.map((r) => [r.id, r.needs.md, r.source.name, r.interrupts]), [
        ['white-saint', '白之圣女 艾克利西亚', '本仓 500 手模拟（seed 1046371689）', 2], // 三英的相剑师 1 + 赫之圣女 卡尔塔西亚 1
        ['branded-fusion-aluber', '烙印融合', '本仓 500 手模拟（seed 2607126297）', 4], // 击铁龙 猎宝机装 1 + 烙印断罪 1 + 超融合 1 + 手里的铁兽鸟 墨丘利耶 1
        ['high-spirits-albaz', '烙印之气炎', '本仓 500 手模拟（seed 339283851）', 3], // 冰剑龙 镜翠幻种 1 + 三英的相剑师 1 + 赫之圣女 卡尔塔西亚 1，库妸㽗 0
        ['high-spirits-any', '烙印之气炎', '本仓 500 手模拟（seed 2499966514）', 3], // 冰剑龙 镜翠幻种 1 + 三英的相剑师 1 + 赫之圣女 卡尔塔西亚 1
        ['opening-aluber', '烙印开幕', '本仓 500 手模拟（seed 2763220987）', 1], // 同阿卢绯尔线：烙印断罪 1（场上有赫焉龙），赫焉龙、白之落胤、白之圣女 0
        ['cartesia-albaz', '赫之圣女 卡尔塔西亚', '本仓 500 手模拟（seed 3544632475）', 1], // 冰剑龙 镜翠幻种 1
      ]);
      const added62 = ['high-spirits-any', 'opening-aluber', 'cartesia-albaz'];
      for (const r of sim) assert.deepEqual([r.source.date, r.verified], ['2026-11-26', added62.includes(r.id) ? '2026-12-02' : '2026-11-26'], r.id);
    } finally { server.stop(); }
  });

  test('GET /route：每一步都由引擎重放出完整场面，和上一步的差异对得上场面的增减', async () => {
    const server = await start({ YUGIOH_ENGINE: ENGINE_DIR });
    try {
      for (const def of BRANDED.routes) {
        const { status, body } = await get(server.url, `/route?id=${def.id}`);
        assert.equal(status, 200, def.id);
        assert.equal(body.steps.length, def.steps.length, `${def.id} 每个路线步骤一个快照`);
        assert.equal(body.steps[0].text, def.steps[0].text);
        let before = body.start; // 起手
        assert.equal(before.hand.length, 5);
        for (const step of body.steps) {
          for (const zone of ZONES) {
            const codes = (cards) => cards.map((c) => c.code).sort((a, b) => a - b);
            const expected = codes(before[zone]);
            for (const c of step.diff[zone].out) expected.splice(expected.indexOf(c.code), 1);
            expected.push(...step.diff[zone].in.map((c) => c.code));
            assert.deepEqual(expected.sort((a, b) => a - b), codes(step.board[zone]), `${def.id} 第 ${step.n} 步 ${zone}：上一步 − 离开 + 进来 应等于这一步`);
            for (const c of step.board[zone]) assert.ok(c.md && c.jp && Number.isInteger(c.sequence), `${def.id} 第 ${step.n} 步 ${zone} 的卡缺名字或位置`);
          }
          before = step.board;
        }
        // 白之落胤线第 1 步：白之落胤从手牌出到场上，额外卡组的阿尔比昂被送去墓地
        if (def.id === 'white-albaz') {
          const first = body.steps[0];
          assert.deepEqual(first.diff.hand.out.map((c) => c.md), ['白之落胤']);
          assert.deepEqual(first.diff.monsters.in.map((c) => c.md), ['白之落胤']);
          assert.deepEqual(first.diff.grave.in.map((c) => c.md), ['烙印龙 阿尔比昂']);
          assert.ok(first.board.monsters.find((c) => c.code === 73819701).fresh, '刚进场的卡带 fresh 标记');
          assert.deepEqual(first.activated.map((c) => c.md), ['白之落胤']);
        }
      }
    } finally { server.stop(); }
  });

  test('末步快照的场上卡和手牌数等于路线写的终场，否则路线必须带 mismatch', async () => {
    const server = await start({ YUGIOH_ENGINE: ENGINE_DIR });
    try {
      for (const def of BRANDED.routes) {
        const { body } = await get(server.url, `/route?id=${def.id}`);
        const last = body.steps.at(-1).board;
        const sorted = (cards) => cards.map((c) => c.code).sort((a, b) => a - b);
        const same = sorted(last.monsters).join() === [...def.end.monsters].sort((a, b) => a - b).join()
          && sorted(last.spellTraps).join() === [...def.end.spellTraps].sort((a, b) => a - b).join()
          && last.hand.length === def.end.hand;
        assert.ok(same || body.mismatch, `${def.id} 终场和教程不一致，却没有 mismatch`);
        assert.ok(body.engineDiff.length === 0 || body.mismatch, `${def.id} 引擎重放和教程有差异，却没有 mismatch`);
      }
    } finally { server.stop(); }
  });

  test('终场汇总：打断数等于 breakers 之和（条件见 test/interrupts.test.js），每个打断说明靠哪张卡、怎么打断，那张卡确实在终场里', async () => {
    const server = await start({ YUGIOH_ENGINE: ENGINE_DIR });
    try {
      const routes = (await get(server.url, '/routes')).body.routes;
      for (const def of BRANDED.routes) {
        const { body } = await get(server.url, `/route?id=${def.id}`);
        const sum = body.end.breakers.reduce((n, b) => n + b.interrupts, 0);
        assert.equal(body.end.interrupts, sum, def.id);
        assert.equal(routes.find((r) => r.id === def.id).interrupts, sum, `${def.id} 列表和单条的打断数一致`);
        assert.deepEqual(body.end.hand.length, body.steps.at(-1).board.hand.length);
        const present = [...body.end.monsters, ...body.end.spellTraps, ...body.end.hand].map((c) => c.code);
        for (const b of body.end.breakers) {
          assert.ok(b.md && b.interruptHow, `${def.id} ${b.code} 的打断说明`); assert.ok(b.interrupts > 0);
          assert.ok(present.filter((code) => code === b.code).length >= b.copies, `${def.id} ${b.md} 在终场里`);
        }
      }
      const fusion = (await get(server.url, '/route?id=branded-fusion')).body;
      assert.ok(fusion.end.spellTraps.some((c) => c.md === '烙印断罪'), '烙印融合线终场盖着烙印断罪');
    } finally { server.stop(); }
  });

  test('没有的路线 id 是 404；缺 id 也是 404', async () => {
    const server = await start({ YUGIOH_ENGINE: ENGINE_DIR });
    try {
      assert.equal((await get(server.url, '/route?id=nope')).status, 404);
      assert.equal((await get(server.url, '/route')).status, 404);
    } finally { server.stop(); }
  });

  test('引擎数据缺失：/routes 和 /route 回明确的 503，/deck 照常', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'yugioh-noengine-'));
    const server = await start({ YUGIOH_ENGINE: empty });
    try {
      for (const path of ['/routes', '/route?id=white-albaz']) {
        const { status, body } = await get(server.url, path);
        assert.equal(status, 503, path);
        assert.match(body.error, /引擎数据/);
        assert.match(body.error, /prepare-engine/);
      }
      assert.equal((await get(server.url, '/deck')).status, 200);
      assert.equal((await get(server.url, '/health')).status, 200);
    } finally { server.stop(); }
  });
});
