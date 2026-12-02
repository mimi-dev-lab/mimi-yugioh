#!/bin/sh
# ./ci 的插件冒烟：游戏王插件在临时的网页工作区（只开 Webapp 的 Hermes 网关，插件用本仓的 plugin/，后端转给编的数据起的游戏王服务）里，
# 从侧栏点「游戏王」：首页是教程外壳，第一个页签「卡组一览」按作用分组列出每张卡（简中名、日文名）；点一张卡看效果说明和对手回合怎么打断；
# 桌面宽和手机宽各走一遍；展开路线：列表、点进白之落胤线（停在起手）翻到第 1 步、中间一步、终场（点下一步和按右方向键各一次），看终场汇总的打断数；起手速查：每张关键卡的路线和缺卡改走哪条，点一条路线跳到它的播放页（桌面宽、手机宽）。页面上不能有打牌、评分、记卡、进步曲线的字样，也没有百分比。
# 卡片弹窗：桌面悬停卡组一览、路线场面、终场汇总、起手速查的卡，手机点一下，弹窗整块在窗口里、关得掉。
# 每次的网络记录里不能有不同源的请求。照验证技能（.claude/skills/verify-yugioh）的 plugin-verify。
# 不碰线上：端口、数据目录都是这次临时的，卡图是编的单色小图，不连 NAS；证据放临时目录，过了就删，没过留着并打出路径。
# YUGIOH_SMOKE_KEEP=<目录>：过了也把截图拷到那个目录（连同每张的 .json，里面有截图时的提交号，plugin-verify fresh 查它）。
root=$(cd "$(dirname "$0")/.." && pwd) || exit 1
cd "$root" || exit 1
if [ "${CI_SKIP_PLUGIN_SMOKE:-}" = 1 ]; then echo "ci: skip plugin-smoke"; exit 0; fi
V=.claude/skills/verify-yugioh/scripts/plugin-verify
YV_EVIDENCE=$(mktemp -d) || exit 1
export YV_EVIDENCE
status=1
cleanup() {
  "$V" down >/dev/null 2>&1
  if [ "$status" = 0 ] && [ -n "${YUGIOH_SMOKE_KEEP:-}" ]; then
    mkdir -p "$YUGIOH_SMOKE_KEEP" && find "$YV_EVIDENCE" \( -name '*.png' -o -name '*.json' \) -exec cp {} "$YUGIOH_SMOKE_KEEP"/ \;
  fi
  [ "$status" = 0 ] && rm -rf "$YV_EVIDENCE" || echo "证据留在 $YV_EVIDENCE" >&2
}
trap cleanup EXIT
# seen 名字：这张截出来了，页面上不能有 NaN、undefined、Infinity
seen() {
  name=$1
  [ -f "$ev/$name.txt" ] || { echo "$name 没截出来，见上面 plugin-verify batch 的输出"; exit 1; }
  for bad in "NaN" "undefined" "Infinity"; do
    ! grep -qF "$bad" "$ev/$name.txt" || { echo "$name 上有「${bad}」，见 $ev/$name.txt"; exit 1; }
  done
}
# has 名字 文字…：页面上都要有；lacks 名字 文字…：都不能有
has() {
  name=$1; shift
  for want in "$@"; do
    grep -qF "$want" "$ev/$name.txt" || { echo "$name 上没有「${want}」，见 $ev/$name.txt"; exit 1; }
  done
}
lacks() {
  name=$1; shift
  for bad in "$@"; do
    ! grep -qF "$bad" "$ev/$name.txt" || { echo "$name 上有「${bad}」，见 $ev/$name.txt"; exit 1; }
  done
}

# 旧功能的字样：页面上哪儿都不能有
OLD="开始一手 继续这一手 结束回合 总分 场面分 速度加成 提示 记卡 进步 个人最好 基准 到期 %"
"$V" up || exit 1
ev=$(ls -d "$YV_EVIDENCE"/*/ | head -1)
# 截图一次截完（plugin-verify batch），再往下逐张查页面文字和 .json。清单一行一张，参数和 plugin-verify shot 一样；
# 空行隔开的每一段是一个浏览器，按顺序截，下一张只比上一张多点几下（同一个宽度，页签、卡、路线相同，步数往后）时接着上一张的页面走，
# 不重新载入（规则在 plugin-shot.mjs 开头）；几段同时跑（YUGIOH_SMOKE_JOBS 段，默认 6）。分段只为了快：哪张放哪段不影响查什么。
cat >"$YV_EVIDENCE/shots.txt" <<'SHOTS'
routes --tab 展开路线
route-start --route white-albaz --require-blocks
route-first --route white-albaz --step 1 --require-blocks
route-mid --route white-albaz --step 9 --require-blocks
route-end --route white-albaz --step last --keys --require-roles  # 场上的卡带作用标签，每块贴在自己的卡上（plugin-shot 量 yg-rects）
hover-end --route white-albaz --step last --hover "冰剑龙 镜翠幻种" --within .yg-end --close
guess-flow --route white-albaz --guess on,ask,space,ask,click,ask,next

route-phone-start --mobile --route white-albaz --step 起手
route-phone --mobile --route white-albaz --step 2 --require-blocks
route-phone-end --mobile --route white-albaz --step last
phone --mobile
phone-card --mobile --tap 灰流丽 --within .yg-deck --close
tap-route --mobile --route white-albaz --step 1 --tap-anim 白之落胤
hover-route --route white-albaz --step 1 --hover-anim 白之落胤 --close

route-fusion-end --route branded-fusion --step last --require-blocks
quick-jump-end --tab 起手速查 --jump white-saint --step last
guess-midplay --route branded-fusion --guess play,on,wait
glossary --tab 术语表
card-none --select 白之落胤
hover-deck --hover "冰剑龙 镜翠幻种" --close
hover-lookup --tab 起手速查 --hover 白之落胤 --within .yg-lookup --close

anim-auto --route branded-fusion --play-all
role-step --route white-saint --step 6
anim-jump --route white-albaz --step 3 --click-step 9
guess-reopen --route white-albaz --guess on,reopen
guess-focus --route white-albaz --step 2 --guess on,ask,autospace

guess-end --route branded-fusion --step 9 --guess on,auto,space
guess-auto --route branded-fusion --guess on,auto,space,space,off
anim-back --route white-albaz --step 3 --click-step 起手
guess-ask --design --route white-albaz --step 2 --guess on,ask

anim-phone-auto --mobile --route branded-fusion --step 2 --click-step 10
guess-phone --mobile --route white-albaz --step 2 --guess on,ask
guess-phone-after --mobile --route white-albaz --step 2 --guess on,ask,click
deck
card --select "冰剑龙 镜翠幻种"
anim-mid --route white-albaz --stage-at 3:0.4
quick --tab 起手速查
quick-jump --tab 起手速查 --jump aluber
quick-phone --mobile --tab 起手速查
quick-jump-phone --mobile --tab 起手速查 --jump nadir-servant --step 2
glossary-phone --mobile --tab 术语表
tap-deck --mobile --tab 起手速查 --tap 白之落胤 --within .yg-lookup --close
guess-off --route white-albaz --guess on,off,next

map --tab 展开地图
map-jump --tab 展开地图 --station block:opening-bridge --stop white-albaz

map-phone --mobile --tab 展开地图
map-jump-phone --mobile --tab 展开地图 --station end:white-saint
map-endgame --tab 展开地图 --expand sword-mirrorjade:sword-lock,trap-trio:set-and-close
map-endgame-phone --mobile --tab 展开地图 --expand sword-mirrorjade:sword-lock,trap-trio:set-and-close
map-tree-mid --tab 展开地图 --tree 否
map-tree-leaf --tab 展开地图 --tree 是,否
map-tree-all --tab 展开地图 --tree 整棵树
map-tree-mid-phone --mobile --tab 展开地图 --tree 否
map-tree-leaf-phone --mobile --tab 展开地图 --tree 是,否
map-tree-all-phone --mobile --tab 展开地图 --tree 整棵树
SHOTS
"$V" batch "$YV_EVIDENCE/shots.txt" --jobs "${YUGIOH_SMOKE_JOBS:-6}" || { echo "有截图没截成（没画出来、断言没过或有不同源的请求），见上面的输出"; exit 1; }
seen deck
has deck "游戏王 · 烙印教程" "卡组一览" "展开路线" "起手速查" "主卡组 40 张" "额外卡组 15 张" "Game8（2026-11-20 版）" \
  "初动" "检索" "素材" "打断" "手坑" "白之落胤" "白き竜の落胤" "冰剑龙 镜翠幻种" "灰流丽" "打断 1" "×3" "额外" "点一张卡看效果说明"
# shellcheck disable=SC2086
lacks deck $OLD
seen card
has card "冰剑龙 镜翠幻种" "氷剣竜ミラジェイド" "打断" "默认作用" "额外卡组 ×1" "干什么" "条件代价" "限制" "对手回合" "终场时能打断 1 次：" "关上"
lacks card "点一张卡看效果说明"
seen card-none
has card-none "白之落胤" "初动" "展开点" "主卡组 ×1" "终场时不提供打断"
seen phone
has phone "卡组一览" "初动" "白之落胤" "白き竜の落胤"
# shellcheck disable=SC2086
lacks phone $OLD
seen routes
has routes "基本展开｜白之落胤初动" "基本展开｜烙印融合初动" "需要的起手卡" "终场打断 2" "终场打断 1" "来源 Game8（2026-11-20 版）" "引擎验证于 2026-11-24"
lacks routes "还没做"
seen route-start
has route-start "起手" "起手 · 共 17 步" "落胤起跳" "圣女接力" "结束阶段大回收" "开幕搭桥" "冰剑龙封场" "这条路线由 5 块积木拼成" "要什么" "给什么" "上一步" "下一步" "连播" "墓地 0 张" "来源 Game8"
lacks route-start "花了什么" "中场的卡" "发动了" "个打断"
has route-start "先攻" "起手手牌" "除外 0 张"
seen route-first
has route-first "第 1 / 17 步" "上一步" "下一步" "连播" "发动了 白之落胤" "花了什么" "换来什么" "手牌→场上" "中场的卡和它们此刻的作用" "初动" "堆墓" "进墓是为了第 8 步检索烙印开幕" "墓地 1 张" "除外 0 张" "来源 Game8" "页面版本 2026-11-20" "引擎验证于 2026-12-02"
has route-first "积木" "落胤起跳" "第 1–2 步 · 这块的第 1 / 2 步" "要什么" "给什么" "白之落胤在手"
lacks route-first "个打断"
seen route-mid
has route-mid "第 9 / 17 步" "开幕搭桥" "第 8–13 步 · 这块的第 2 / 6 步"
has route-mid "资源账本" "通常召唤" "还没用" "每回合一次的效果" "这一步之前已用 · 7 个" "这一步新用 · 2 个" "烙印开幕 ①" "额外卡组 · 剩 13 / 15 张" "冰剑龙 镜翠幻种"
lacks route-mid "个打断"
seen route-end
has route-end "冰剑龙封场" "第 14–17 步 · 这块的第 4 / 4 步" "第 17 / 17 步 · 终场" "终场里每张卡的作用" "留场" "先攻结束" "2个打断" "靠这些卡" "打断 1：" "冰剑龙 镜翠幻种" "赫之圣女 卡尔塔西亚" "剩余手牌" "墓地 " "除外 "
lacks route-end "%" "还差" "估值" "评分" "总分"
seen route-fusion-end
has route-fusion-end "第 10 / 10 步 · 终场" "1个打断" "烙印断罪" "融合连发" "结束阶段大回收" "收网"
seen route-phone-start
has route-phone-start "起手 · 共 17 步"
lacks route-phone-start "花了什么"
seen route-phone
has route-phone "第 2 / 17 步" "花了什么" "落胤起跳" "圣女接力" "要什么" "给什么"
seen route-phone-end
has route-phone-end "2个打断" "靠这些卡"
# 术语表页签：每个作用词、解释；手机宽也能看
seen glossary
has glossary "术语表" "初动" "展开点" "检索" "堆墓" "素材" "资源回收" "防手坑" "诱饵" "解场" "打断" "留场" "手坑" "防着对手的手坑"
lacks glossary "%" "还差" "评分" "总分"
seen glossary-phone
has glossary-phone "防手坑" "诱饵"
# 路线里悬停作用标签：标签带原因（title）；步骤面板里原因整句可见
seen role-step
has role-step "赫之圣女 卡尔塔西亚" "打断" "防手坑" "不走卡组，灰流丽打不到"
seen quick
has quick "手里有哪张关键卡" "白之落胤" "烙印融合" "惨绝戏之导化 阿卢绯尔" "天底的使徒" "白之圣女 艾克利西亚" "烙印之气炎" "阿尔白斯之落胤" "手里有它：走" "基本展开｜白之落胤初动" "终场打断 2" "搭 多多迷宝・软绵雀精" "搭 黑衣龙 阿尔比昂" "搭 阿尔白斯之落胤" "缺 烙印融合" "手里有 惨绝戏之导化 阿卢绯尔 →" "检索烙印融合"
lacks quick "还没做" "读取速查" "%" "还差" "估值" "评分" "总分"
# shellcheck disable=SC2086
lacks quick $OLD
seen quick-phone
has quick-phone "缺 烙印融合" "基本展开｜烙印融合初动" "终场打断 1"
# 点一条速查里的路线：跳到展开路线页签里那条路线的播放页，停在起手；再翻到终场
seen quick-jump
has quick-jump "展开路线" "基本展开｜阿卢绯尔初动" "← 路线列表" "起手 · 共 12 步" "手牌"
lacks quick-jump "花了什么" "手里有哪张关键卡"
seen quick-jump-end
has quick-jump-end "基本展开｜白之圣女初动" "2个打断" "三英的相剑师" "赫之圣女 卡尔塔西亚"
seen quick-jump-phone
has quick-jump-phone "基本展开｜天底的使徒初动" "第 2 / 13 步" "花了什么"
# 卡片弹窗：悬停（桌面）/ 点一下（手机）弹出放大卡图 + 两个名字 + 作用 + 三件事 + 对手回合怎么打断；整块在窗口里；关得掉
popup() {
  name=$1
  node -e '
    const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const p = j.pop;
    const bad = [];
    if (!p) bad.push("没有弹窗");
    else if (p.left < 0 || p.top < 0 || p.right > p.vw || p.bottom > p.vh) bad.push(`弹窗超出窗口：${JSON.stringify(p)}`);
    if (process.argv[2] === "close" && !(j.closed && j.closed.esc && (j.closed.button !== false))) bad.push(`没关上：${JSON.stringify(j.closed)}`);
    if (bad.length) { console.error(bad.join("；")); process.exit(1); }
  ' "$ev/$name.json" "$2" || { echo "$name 的弹窗不对，见 $ev/$name.json"; exit 1; }
}
seen hover-deck
popup hover-deck close
grep -q '"text": ".*氷剣竜ミラジェイド.*干什么.*对手回合.*终场时能打断 1 次' "$ev/hover-deck.json" || { echo "hover-deck 的弹窗里缺日文名、干什么或对手回合，见 $ev/hover-deck.json"; exit 1; }
seen hover-route
popup hover-route close
seen hover-lookup
popup hover-lookup close
seen hover-end
popup hover-end close
seen tap-route
popup tap-route
grep -qF "× 关上" "$ev/tap-route.json" || { echo "tap-route 的弹窗里没有「× 关上」，见 $ev/tap-route.json"; exit 1; }
# 卡组一览在手机上点卡：弹窗（带「× 关上」），不开页面里的说明区
seen phone-card
popup phone-card close
grep -q '"text": ".*灰流うらら.*手坑.*× 关上.*干什么.*从手牌发动，不算终场的打断' "$ev/phone-card.json" || { echo "phone-card 的弹窗里缺日文名、作用、干什么、对手回合或「× 关上」，见 $ev/phone-card.json"; exit 1; }
lacks phone-card "点一张卡看效果说明"
seen tap-deck
popup tap-deck close
# 路线动画：下一步播完停住；点步号跳到那一步的结束帧；连播到终场；动画中间帧；只有本地请求（动画框架里也不联网）
seen anim-mid
has anim-mid "起手 · 共 17 步"
seen anim-jump
has anim-jump "第 9 / 17 步" "发动了 烙印开幕"
lacks anim-jump "个打断"
seen anim-back
has anim-back "起手 · 共 17 步"
seen anim-auto
has anim-auto "第 10 / 10 步 · 终场" "1个打断"
seen anim-phone-auto
has anim-phone-auto "个打断"
# 先猜再看：开关开着时每步动画前先停住，只写「第 n 步：想想下一步做什么？」，按空格 / 点一下 / 点「下一步」才播这一步；连播每步也停；开关记在浏览器本地；关着时和平常一样
# guess 名字 'JS 表达式'：对 <名字>.json 的 guess.log（每个动作之后的页面状态）求值，要为真
guess() {
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const log = j.guess && j.guess.log; if (!log || !(new Function("log", "return (" + process.argv[2] + ")"))(log)) { console.error(JSON.stringify(log, null, 1)); process.exit(1); }' "$ev/$1.json" "$2" || { echo "$1 的先猜再看不对：$2，见 $ev/$1.json"; exit 1; }
}
seen guess-ask
has guess-ask "先猜再看" "第 3 步：想想下一步做什么？" "第 2 / 17 步" "落胤起跳"
lacks guess-ask "花了什么" "发动了" "中场的卡" "%" "还差" "评分" "总分" "圣女接力" "开幕搭桥" "冰剑龙封场" "要什么"
guess guess-ask 'log[1].pending === "true" && log[1].step === 2 && log[1].mode === "idle" && log[1].prompt.includes("第 3 步：想想下一步做什么？") && !/花了什么|发动了/.test(log[1].panel) && log[1].panel.includes("第 3 步") && log[0].stored === "true"'
seen guess-flow
has guess-flow "第 3 / 17 步" "花了什么"
guess guess-flow 'log[1].step === 0 && log[2].step === 1 && log[2].pending === "false" && log[2].mode === "idle" && log[3].step === 1 && log[4].step === 2 && log[5].step === 2 && log[6].step === 3 && log[6].pending === "false" && log.filter((l) => l.act === "ask").every((l) => l.pending === "true")'
seen guess-phone
has guess-phone "先猜再看" "第 3 步：想想下一步做什么？" "落胤起跳"
lacks guess-phone "花了什么" "圣女接力" "要什么"
seen guess-phone-after
has guess-phone-after "第 3 / 17 步" "花了什么"
seen guess-auto
has guess-auto "第 2 / 10 步"
guess guess-auto 'log[1].pending === "true" && log[1].step === 0 && log[2].step === 1 && log[2].pending === "true" && log[3].step === 2 && log[3].pending === "true" && log[4].pending === "false" && log[4].guess === "false" && log[4].stored === "false"'
seen guess-reopen
guess guess-reopen 'log[1].guess === "true" && log[1].checked === "true" && log[1].stored === "true"'
seen guess-midplay
guess guess-midplay 'log[1].guess === "true" && log[1].mode === "idle" && log[1].pending === "false" && log[1].autoLabel === "连播" && log[2].mode === "idle" && log[2].step === log[1].step && log[2].pending === "false"'
seen guess-end
guess guess-end 'log[2].step === 10 && log[2].mode === "idle" && log[2].pending === "false" && log[2].autoLabel === "连播"'
seen guess-focus
guess guess-focus 'log[2].step === 2 && log[2].pending === "true" && log[2].autoLabel === "暂停"'
seen guess-off
has guess-off "第 1 / 17 步" "花了什么"
guess guess-off 'log[2].step === 1 && log[2].pending === "false" && log[2].guess === "false" && log[2].checked === "false"'
for name in guess-ask guess-phone guess-phone-after guess-flow guess-auto; do
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
done
for name in hover-deck hover-route anim-mid anim-jump anim-back anim-auto anim-phone-auto hover-lookup hover-end tap-route tap-deck; do
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
done
for name in tap-route anim-mid anim-jump anim-back anim-auto anim-phone-auto hover-route; do
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (!j.cdp || j.cdp.foreign.length || j.cdp.total < 1) { console.error(JSON.stringify(j.cdp)); process.exit(1); }' "$ev/$name.json" || { echo "$name 的网络记录里有非本地请求，或没记到请求，见 $ev/$name.json"; exit 1; }
done
for name in anim-jump anim-auto anim-phone-auto hover-route; do
  grep -q '"jsErrors": \[\]' "$ev/$name.json" || { echo "$name 里有没接住的 JS 异常，见 $ev/$name.json"; exit 1; }
done
for name in glossary glossary-phone role-step deck card phone phone-card routes route-start route-first route-mid route-end route-fusion-end route-phone-start route-phone route-phone-end quick quick-phone quick-jump quick-jump-end quick-jump-phone; do
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
done
# 步号条和按钮整条看得见：动画滚到窗口里、弹窗开着时，也不被网页工作区的窗口头部盖住（每个按钮上下沿 elementFromPoint 都落在自己身上）
for name in hover-route anim-mid route-mid; do
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (!j.bar || !j.bar.clear) { console.error(JSON.stringify(j.bar)); process.exit(1); }' "$ev/$name.json" || { echo "$name 的步号条被盖住了，见 $ev/$name.json"; exit 1; }
done
# 展开地图：地铁图每个站都画在图里（json 的 map），9 条路线 9 个终场站；点站跳到路线播放器那一步（枢纽站要先在图下面选路线），窄屏图在框里左右滑、页面不出横向滚动条
seen map
has map "展开地图" "汇流地铁图" "起手" "枢纽 · 7 条路线" "落胤起跳" "结束阶段大回收" "冰剑龙封场" "终场 · 基本展开" "个打断" "只看"
lacks map "%" "还差" "估值"
seen map-jump
has map-jump "第 8 / 17 步" "开幕搭桥" "基本展开｜白之落胤初动"
seen map-phone
has map-phone "汇流地铁图" "落胤起跳"
seen map-jump-phone
has map-jump-phone "第 8 / 8 步 · 终场" "基本展开｜白之圣女初动"
for name in map map-phone; do
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const m = j.map; if (!m || m.stations < 20 || m.ends !== 12 || m.edges < 20 || m.outside.length) { console.error(JSON.stringify(m)); process.exit(1); }' "$ev/$name.json" || { echo "$name 的地铁图不对（站数、终场站数、边数，或有站画在图外），见 $ev/$name.json"; exit 1; }
done
node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (!j.map.scrolls) { console.error(JSON.stringify(j.map)); process.exit(1); }' "$ev/map-phone.json" || { echo "map-phone 的图没有在框里左右滑（图比框宽才对），见 $ev/map-phone.json"; exit 1; }
for name in map map-jump map-phone map-jump-phone; do
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
  grep -q '"jsErrors": \[\]' "$ev/$name.json" || { echo "$name 里有没接住的 JS 异常，见 $ev/$name.json"; exit 1; }
done
node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); if (!j.mapJump || j.mapJump.route !== "white-albaz" || j.mapJump.step !== 8) { console.error(JSON.stringify(j.mapJump)); process.exit(1); }' "$ev/map-jump.json" || { echo "map-jump：枢纽站跳到的不是白之落胤第 8 步，见 $ev/map-jump.json"; exit 1; }
# 展开地图的终场倒推：3 个目标终场，每个有起手卡、终场打断的卡、积木；点开「缺了怎么补」出换一块 / 跳过 / 改走别的路线，每个补法都有能跳的路线；不显示百分比、估值、还差；手机宽不出横向滚动条、没有东西画出卡片框
seen map-endgame
has map-endgame "终场倒推" "关键卡" "起手" "终场打断" "要拼的" "块积木" "缺了怎么补" "三英压场" "换一块" "跳过它" "改走别的路线" "收网" "500 手模拟里"
lacks map-endgame "%" "还差" "估值"
seen map-endgame-phone
has map-endgame-phone "终场倒推" "缺了怎么补" "换一块"
for name in map-endgame map-endgame-phone; do
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const e = j.endgame; if (!e || e.sections !== 3 || e.blocks.some((n) => n < 3) || e.keyCards.some((n) => n < 3) || e.outside.length || e.expanded.length !== 2 || e.expanded.some((x) => !x.options.length || x.options.some((o) => !o.jumps))) { console.error(JSON.stringify(e)); process.exit(1); }' "$ev/$name.json" || { echo "$name 的终场倒推不对（目标数、积木数、关键卡数、补法和它们的跳转，或有东西画出卡片框），见 $ev/$name.json"; exit 1; }
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
  grep -q '"jsErrors": \[\]' "$ev/$name.json" || { echo "$name 里有没接住的 JS 异常，见 $ev/$name.json"; exit 1; }
done
# 展开地图的决策树：一问一答走到一半（问题、已答的、是 / 否 / 返回）、走到叶子（路线能点）、整棵树（每个叶子带走到它的回答）；手机宽不出横向滚动条、没有东西画出块的框；不显示百分比、估值、还差
for name in map-tree-mid map-tree-mid-phone; do seen $name; has $name "决策树" "没有 天底的使徒" "吗？" "是" "否" "返回上一题" "重新开始"; lacks $name "%" "还差" "估值"; done
for name in map-tree-leaf map-tree-leaf-phone; do seen $name; has $name "决策树" "有 天底的使徒" "没有 白之落胤" "照这条路线展开" "起手"; lacks $name "%" "还差" "估值"; done
for name in map-tree-all map-tree-all-phone; do seen $name; has $name "决策树" "一问一答" "整棵树" "有 天底的使徒" "没有 天底的使徒" "终场打断"; lacks $name "%" "还差" "估值"; done
for name in map-tree-mid map-tree-mid-phone map-tree-leaf map-tree-leaf-phone map-tree-all map-tree-all-phone; do
  node -e 'const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); const t = j.tree; const n = process.argv[2]; const ok = t && !t.outside.length && (n.includes("-mid") ? t.mode === "ask" && t.question && t.answers.length === 1 && !t.leaf : n.includes("-leaf") ? t.mode === "ask" && t.leaf === "nadir-servant" && t.answers.length === 2 : t.mode === "all" && t.leaves >= 9); if (!ok) { console.error(JSON.stringify(t)); process.exit(1); }' "$ev/$name.json" "$name" || { echo "$name 的决策树不对（模式、问题、已答的回答、叶子，或有东西画出块的框），见 $ev/$name.json"; exit 1; }
  grep -q '"overflowX": false' "$ev/$name.json" || { echo "$name 有横向滚动条，见 $ev/$name.json"; exit 1; }
  grep -q '"jsErrors": \[\]' "$ev/$name.json" || { echo "$name 里有没接住的 JS 异常，见 $ev/$name.json"; exit 1; }
done
status=0
echo "游戏王插件在网页工作区里画出来了：卡组一览按作用分组（简中名、日文名、张数、打断数），点卡出效果说明和对手回合怎么打断，桌面宽和手机宽都能用；展开路线列表和逐步播放（起手、第 1 步、中间一步、终场汇总，桌面宽和手机宽），路线动画（下一步播完停住、点步号跳、连播到终场、中间帧、动画里悬停和点卡、动画框里没有非本地请求）；起手速查按关键卡列出路线和缺卡改走哪条，点一条跳到它的播放页；展开地图的汇流地铁图（桌面宽、手机宽，点站跳到路线的那一步）和终场倒推（3 个目标终场、点开缺了怎么补）；没有旧功能的字样"
