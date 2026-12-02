// 验证技能的 plugin-verify：up 在 Node 太旧时立刻说清楚怎么修，不去起服务（不然要等 yv launch 15 秒超时）；
// shot 把截图时的提交号写进 .json，fresh 查一个目录里的截图是不是都来自当前 HEAD
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PV = new URL('../.claude/skills/verify-yugioh/scripts/plugin-verify', import.meta.url).pathname;

test('plugin-verify up：PATH 上的 node 低于 22 就立刻停，说怎么修', (t) => {
  const bin = mkdtempSync(join(tmpdir(), 'pv-node-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  // 假的旧 node：只会报版本，别的什么都不做（真起服务的话这里会失败得很慢）
  writeFileSync(join(bin, 'node'), '#!/bin/sh\n[ "$1" = --version ] && echo v20.11.0 && exit 0\nexit 1\n');
  chmodSync(join(bin, 'node'), 0o755);
  const t0 = Date.now();
  const r = spawnSync(PV, ['up'], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }, timeout: 10000 });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /v20\.11\.0/);
  assert.match(r.stderr, /Node 22\+/);
  assert.match(r.stderr, /PATH/);
  assert.ok(Date.now() - t0 < 5000, `用了 ${Date.now() - t0} ms`);
});

const HEAD = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' }).stdout.trim();
const script = (path, text) => { writeFileSync(path, text); chmodSync(path, 0o755); };

test('plugin-verify shot：截图的 .json 里记着截图时的提交号（git rev-parse HEAD）', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pv-shot-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const [bin, ev, run, mini] = ['bin', 'ev', 'run', 'mini'].map((d) => join(dir, d));
  for (const d of [bin, ev, run, join(mini, 'bin')]) mkdirSync(d, { recursive: true });
  // 假的 node 代替 plugin-shot.mjs（不开浏览器）：照它的样子给每张写 .png 和 .json；假的 panel-login 随便签一个 cookie
  script(join(bin, 'node'), `#!/usr/bin/python3
import json, sys
a = json.loads(sys.argv[2])
for s in a["shots"]:
    open(f"{a['evidence']}/{s['name']}.png", "w").write("png")
    open(f"{a['evidence']}/{s['name']}.json", "w").write(json.dumps({"requests": 1, "foreign": [], "hostLoad": [], "overflowX": False}))
`);
  script(join(mini, 'bin', 'panel-login'), '#!/usr/bin/python3\nprint("session=x")\n');
  writeFileSync(join(run, 'run.json'), JSON.stringify({ id: 'test', base: 'http://localhost:1', evidence: ev, home: run }));
  const r = spawnSync(PV, ['--run', run, 'shot', 'deck'], { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, MAC_MINI_REPO: mini }, timeout: 20000 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const got = JSON.parse(readFileSync(join(ev, 'deck.json'), 'utf8'));
  assert.match(HEAD, /^[0-9a-f]{40}$/);
  assert.equal(got.commit, HEAD);
  assert.equal(typeof got.dirty, 'boolean', '截的时候有没有没提交的改动');
  assert.equal(got.requests, 1, '原来的记录不丢');
});

test('plugin-verify fresh：不是当前 HEAD 截的（别的提交号、没有提交号、没有 .json）列出来、退出 1；都是就退出 0', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'pv-fresh-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (name, json) => {
    writeFileSync(join(dir, `${name}.png`), 'png');
    if (json) writeFileSync(join(dir, `${name}.json`), JSON.stringify(json));
  };
  put('now', { commit: HEAD });
  put('now-compare'); // 并排图跟着 now.json
  put('old', { commit: '0'.repeat(40) });
  put('nocommit', { requests: 3 });
  put('nojson');
  put('dirty', { commit: HEAD, dirty: true }); // 提交号对，但截的时候有没提交的改动
  const r = spawnSync(PV, ['fresh', dir], { encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  for (const name of ['old.png', 'nocommit.png', 'nojson.png', 'dirty.png']) assert.match(r.stderr, new RegExp(`  ${name}: `));
  assert.doesNotMatch(r.stderr, /  now(-compare)?\.png/);
  assert.match(r.stderr, /4 of 6 screenshots/);
  assert.match(r.stderr, /dirty\.png: [0-9a-f]{40} with uncommitted changes/);
  for (const name of ['old', 'nocommit', 'nojson', 'dirty']) rmSync(join(dir, `${name}.png`));
  const ok = spawnSync(PV, ['fresh', dir], { encoding: 'utf8', timeout: 10000 });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /all 2 screenshots/);
  assert.equal(spawnSync(PV, ['fresh', join(dir, 'empty')], { encoding: 'utf8' }).status, 1, '没有截图不算都新');
});
