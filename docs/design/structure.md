# 设计：结构

从 [DESIGN.md](../../DESIGN.md) 拆出来的一篇；总原则和别的篇见那里。

## 结构

```
src/server.js        本地服务（Node 22 内置 http，只监听 127.0.0.1:4519）：/health、卡组一览、展开路线、卡图；环境变量只在这里取；启动时用引擎重放每条路线并缓存
src/deck.js          卡组：展开张数、`cardOf`（一张卡的展示数据，等级 / 阶级 / 连接数在这里并进去）、检查卡组数据（40/15 张、禁限、每张卡的名字、作用、三件事、打断数和怎么打断）、卡组一览（每张卡带默认作用标签）；纯函数
src/banlist.js       Master Duel 禁限表（自己维护，现行 11-24 公告的表（12-04 适用），只收和卡组有关的条目）
src/duel-session.js  决斗会话：包住规则引擎 ocgcore-wasm，一手牌一个会话；开局（卡组、起手、种子）、当前提示和合法选项、提交选择、查场面、存档回滚；纯逻辑，卡库和脚本由调用方注入
src/route.js         展开路线重放：把一条路线的步骤喂给决斗会话，走到我方回合结束，返回终场和每一步之后的场面，并和路线上写的终场对照；回应的写法（含 `pickFirst`）和放行模式（`passExtraChains`：放行路线没写的连锁窗口，`lenientIndices` 认同一个发动换了提示形式，靠 `playRoute` 返回的 `yesEffects`）写在文件头
src/route-view.js    路线的展示数据：把 playRoute 重放出的每一步场面配上卡名、算和上一步的差异、标刚进来的卡、汇总终场和打断数；纯函数，引擎由调用方注入
src/interrupts.js    终场打断数（效果描述号的编码 `descriptionOf` 和解码 `effectIndexOf` 也只在这里）：按卡组数据里每张卡的打断条件（from / perTurn / needs / pay / ownTurnLock / tags）和终场的 used（自己回合发动过的效果）算一个终场能打断几次、靠哪几张卡；路线终场汇总、起手速查、搜索、随机起手模拟都只调它；纯函数
src/roles.js         作用标签：检查卡组数据里的 roleTags（词在术语表里、每张卡有默认作用、原因在一条路线内不重复），并算路线每一步中场每张卡此刻的作用（这一步写的 / 沿用 / 默认）、手牌里哪些卡此刻有作用（手坑、终场算进打断数的手牌）；纯函数
src/blocks.js        积木：检查卡组数据里的 blocks（名字、颜色唯一，每条路线每一步恰好归一块）、给路线配上积木分段（`routeBlocks`）、取每块积木的操作序列写法（`blockVariants`，来自路线数据里它对应的那几步）、算一手的展开能不能只用积木拼出来（`coverHand`，严格和放宽两个口径）、哪些路线用到某块积木（`routesUsing`）、某个操作有没有出现在积木写法里（`opInBlocks`）、一手里哪些积木的写法整段出现了（`blocksSeenIn`）；操作「一样」的标准只有 `blocks.js` 里一个键函数；纯函数
src/ledger.js        资源账本：检查卡组数据里的 ledger（「每回合一次」表），并算路线每一步走完后的账本（通常召唤用了没、「每回合一次」效果分「这一步之前用过的」和「这一步新用的」两组、额外卡组剩几张和关键卡在哪）；全部来自引擎重放的状态，发动了表里没有的效果就报错；纯函数
src/once-per-turn.js 「每回合一次」表的生成：读卡牌脚本（Lua）里 initial_effect 的 SetCountLimit、SetDescription、SetType、SetRange、Clone 和 RegisterEffect，认出每回合一次的可发动效果（描述号的低位 n、卡片上第几个效果、同号时靠区分开、共用一次），加上覆盖表；规则写在文件头；纯函数，脚本由调用方注入
src/endgame.js       终场倒推（试用，#51）：查终场目标数据（路线、积木、关键卡都存在、积木和路线分段一致）、`rankEndgames`（「怎么挑」的规则）、`buildEndgames`（页面数据：每个目标的起手卡、终场打断的卡、积木，缺一块时的补法由别的路线推出）；纯函数
src/tree.js          决策树（试用，#52）：`questionsOf`（树里问了几张不同的卡）、`buildTree`（从路线数据和 500 手的路线覆盖数据贪心生成：每个节点选「手里有 X 吗」里让叶子路线命中手数增加最多的卡）、`bestRoutes` / `scoreTree`（最好路线和导向正确率的口径，写在文件头）、`checkTree`（叶子指向存在的路线、不在一条路上重复问）、`checkTreeLeaves` / `leaflessRoutes`（当过最好路线的路线都有叶子，要 500 手的数据）、`treeView`（页面数据，问题措辞用覆盖表或默认）；纯函数
src/features.js      试用功能的开关（ledger、subway、endgame、tree）：名字、默认全开、`featuresFrom(关掉的名字)`；读环境变量只在 server.js
src/subway.js        汇流地铁图（试用，#50）：由积木分段和重放过的路线推出起手站（路线要的起手卡）、枢纽站（积木，经过的不同路线 ≥2 条才叫枢纽）、终场站（每条路线一个）、边（路线里相邻两站，合并成一条记路线 id），每站带 stops（点它跳到的路线步骤）和布局（列 = 离起手站最长距离，行按重心排）；积木先后在路线间不一致（有环）就抛错；纯函数
src/lookup.js        起手速查：检查卡组数据里的 lookup（目标路线存在、起手里的卡对得上路线数据）、把它展开成 GET /routes 的 lookup（卡名、目标路线的名字和打断数）；纯函数
src/decks/branded.js         烙印卡组数据：卡表、卡名、作用、三件事、打断数和怎么打断
src/decks/branded-routes.js  烙印的展开路线（引擎可重放的步骤序列）：Game8 两条，另有从 B站专栏路线图、T³ 文库 Mas 的展开一览补的几条，和本仓随机起手模拟（docs/opening-analysis.md）里搜出的几条，每条带出处
src/decks/branded-levels.js  烙印每只怪兽的等级 / 阶级 / 连接数（单独一处，测试对照引擎卡库）
src/decks/branded-roles.js   烙印的作用标签：术语表（词、解释、颜色）、每张卡的默认作用和原因、每条路线每一步中场卡的覆盖；不改卡表行
src/decks/branded-blocks.js  烙印的积木：10 块（名字、颜色、要什么、给什么，尽量不超过 16 块）和每条路线每一步归哪块（`SEGMENTS`：路线 id → `{ block, from, to }`）；不改卡表行和路线步骤
src/decks/branded-once-per-turn.js  烙印每张卡的「每回合一次」效果（引擎报的效果描述号的低位 n，必要时加发动时的区，卡片上第几个，共用一次）：由 `scripts/once-per-turn.js` 生成，不手改，测试核对等于重算
src/decks/branded-ledger.js  烙印的账本数据里手写的两样：覆盖表（脚本推不出卡片上第几个效果的特例，每条写原因）和每个效果的一句话概括（gist）；`branded.js` 把它和生成的表合成 `ledger.oncePerTurn`，不改卡表行
src/decks/branded-tree.js  烙印的决策树数据：由 `scripts/route-coverage.js`（或单独的 `scripts/decision-tree.js`）生成，不手改，测试核对等于重算
src/decks/branded-tree-text.js  决策树分岔问题的措辞覆盖表（卡的密码 → 问题）
src/decks/branded-endgames.js  烙印的目标终场：`{ hands（模拟手数）, list }`，list 是 3 个（路线、积木、关键卡、500 手里的手数 `seen`），挑法写在文件头；经 `BRANDED.endgames` 进来，不改卡表行
src/decks/branded-lookup.js  烙印的起手速查数据：关键卡 → 路线，缺卡改走哪条（只指向 branded-routes.js 里的路线 id）
src/search.js        最好场面搜索（离线分析用，#37）：在决斗会话里做有限偏离的深度优先搜索（存档回滚、置换表），按场面值评估终场；上限按节点数；纯逻辑，见「随机起手模拟」
src/opening-sim.js   随机起手模拟：发牌（mulberry32）、总种子派生每手种子、一手的模拟（搜索 + 已知路线取更好的）、记录重放和对照、`keyCardsIn`（手里的关键卡）、`hasExpansion`（搜出的步骤里有没有发动或召唤）；纯逻辑，引擎、「现在」由调用方注入
src/opening-report.js  随机起手模拟的报告：JSONL 的行 + 路线覆盖数据 → 统计（含积木覆盖率）→ docs/opening-analysis.md 的文字；纯函数
src/route-coverage.js  路线覆盖（#60、#62）：500 手里现有每条路线能不能走通（要的起手卡在手里 + 引擎重放，路线没写的连锁窗口放行；照原样的另记）、每条走得通的路线的场面值，覆盖数据 docs/route-coverage.jsonl 的格式、和 JSONL 对齐的检查、`coveredHands`（给决策树的手）、统计（N/500、走不通的手按起手类型排）和报告第一节的文字；引擎由调用方注入
src/engine-files.js  读引擎数据：cards.cdb（node:sqlite）和卡牌脚本，给会话提供 cardReader、scriptReader、卡名；只读
src/anim-stage.js   路线动画的舞台：尺寸（800×859）、每个区的位置（横幅 / 发动牌专用条、怪兽区、魔陷区、额外怪兽区、手牌、左右两列堆）、颜色、守备横放的缩放、占位矩形；纯数据和几何
src/anim-plan.js    路线动画的计划：读一条重放过的路线，每步按引擎的 `moves`（含落点的 sequence）配动作（卡从哪个区飞到哪一格、融合 / 同调的素材和特效、发动的光和连锁号、守备横放），产出轨道表、每个位置的时间段和合成页的 HTML 片段；纯函数
src/anim-render.js  路线动画的合成页：样式、合成页里的交互脚本、轨道引擎、运行时、卡图（CSS 里的 data: 地址）拼成一页 HTML；`inlineJs`（内联脚本转义，anim-page 也用它）；纯函数，卡图和运行时由调用方给
src/anim-engine.js   合成页里跑的小时间轴引擎（字符串形式的浏览器脚本；轨道表 + seek(t)，不用 gsap），按 HyperFrames 运行时的 `window.__timelines` 约定登记
src/anim-page.js     路线动画的页面：合成页放进 `<hyperframes-player>`，外面包一层外壳页（CSP、和插件页之间的消息），做成 data: 地址；`buildRouteAnim` 是 GET /route-anim 的内容；纯函数
src/vendor-files.js  读 vendor/hyperframes/ 里的第三方文件（只读；boundary 表里的一个文件）
vendor/hyperframes/  HyperFrames 0.9.91 的播放器和运行时（Apache-2.0，原样放着；LICENSE、NOTICE.md 写了版本和 md5）；`./ci` 的 outbound 只扫 `src/` 和 `plugin/`，不扫这里
src/store.js         数据目录的读取（卡图）；唯一碰数据目录的地方
scripts/prepare-engine.js  把固定版本的 Project Ignis CardScripts 和 BabelCDB 的 cards.cdb 下载到引擎数据目录（唯一联网的地方）
scripts/fetch-card-names.js  按日文卡名向 ygocdb 查密码和简中名（md_name），整理卡组数据时手动跑；服务不联网
scripts/sync-card-images.js  把卡组用到的卡图从 NAS 经 ssh（stat + tar）复制到数据目录 images/；手动跑，`--dry-run` 只打出要复制的文件数
launchd/             在 mac mini 上常驻用的 launchd 配置 jp.lifan.mimi-yugioh（见「在 mini 上常驻」）
scripts/opening-sim.js  随机起手模拟（离线，#37）：固定种子发 5 张先攻起手，每手搜最好场面并试已知路线，每手一行追加到 JSONL，可续跑、可 `--shard` 并行；手动跑，不进 ./ci
scripts/once-per-turn.js  引擎的卡牌脚本 + 覆盖表 → src/decks/branded-once-per-turn.js（换了引擎数据版本、卡组加了卡、改了覆盖表后跑）
scripts/decision-tree.js  路线数据 + 500 手 JSONL + 路线覆盖数据 → src/decks/branded-tree.js（route-coverage.js 已顺带重写；只改了速查时单独跑，再跑 opening-report.js）
scripts/opening-report.js  JSONL + docs/route-coverage.jsonl → docs/opening-analysis.md（纯计算）；`--merge` 把几个分片合成一份 JSONL
scripts/route-coverage.js  JSONL → 现有路线逐手重放 → docs/route-coverage.jsonl，并重新生成决策树和报告、打印第一节（改了路线之后跑，约 20 秒，不进 ./ci）
scripts/opening-common.js  opening-sim.js 和 opening-replay.js 共用：引擎数据目录的默认值、报错退出
scripts/opening-replay.js  从 JSONL 取一手（`--seed` 或 `--index`）搜出的步骤，在引擎里重放，打出终场和打断数并和记录对照
scripts/deploy.js    部署到 mini：导出 origin/main、核对、装依赖、换上、只重启自己的任务、冒烟；`--dry-run` 只演练
scripts/smoke.js     线上冒烟（只读）：部署的版本、/health、/deck、/routes（有路线、每条重放通过）、卡组用到的卡图
scripts/plugin-setup  把插件链进 Hermes 的插件目录（`--home <目录>` 沙盒用；`--live` 是上线那一步，单独一张票，要用户点头）
scripts/plugin-smoke.sh  ./ci 的插件冒烟：临时 Hermes 网页工作区里看卡组一览、点卡看说明、展开路线列表和逐步播放（起手、第 1 步、中间一步、终场），路线动画（下一步播完停住、点步号跳、连播到终场、中间帧、动画里悬停 / 点卡、网络记录里没有非本地请求；积木分段（步号条每段一块积木、面板写要什么 → 给什么、起手面板列全部积木；先猜再看时没播到的积木名不露）；guess-* 几条：先猜再看的停住提示（面板里没有这一步的内容）、空格 / 点 / 下一步揭晓、连播每步停、连播中切开关会停住、播到终场不留提示、焦点在按钮上空格不抢、开关记在本地），桌面宽和手机宽各一遍
scripts/ci-lock.sh   ./ci 的第一项：同一个检出同时只跑一份 ./ci，第二份等前一份结束（锁在 git 目录下的 ci-lock/，主人是 ./ci 的进程，进程没了锁就算放了）
scripts/check.js     ./ci 用的架构约定检查（boundary、deps-whitelist、outbound、test-isolation、plugin、plugin-loads）
plugin/              Hermes 插件「游戏王」（路由 /yugioh）：plugin.yaml、dashboard/（后端，只转发给本机服务）、webapp/plugin.js（页面）
.claude/skills/verify-yugioh/  在真页面上验证的技能：yv.mjs（临时服务）、plugin-verify（临时网页工作区）、plugin-shot.mjs（无头 Chromium）
test/                模块测试与起服务的测试（帮手 helpers.js：PORT=0、临时数据目录、打开引擎、按计划驱动会话）
ci                   合并前的统一检查（land 跑它），检查项在 checks/list（./ci 是 mac-mini 共用运行器的拷贝）
```
