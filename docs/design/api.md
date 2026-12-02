# 设计：接口

从 [DESIGN.md](../../DESIGN.md) 拆出来的一篇；总原则和别的篇见那里。

## 接口

只听 127.0.0.1，只读。错误是 `{ error }`；没有的路径 404（旧版的 `/hand*`、`/home`、`/cards`、`/quiz*` 都删了，也是 404）。

| 路径 | 作用 |
|---|---|
| `GET /health` | `{ ok: true }` |
| `GET /deck` | 卡组一览：`name`、`source`（`{ name, url, date }`）、`roles`（作用的先后，每项 `{ name, note }`）、`roleTerms`（作用标签的术语表，每项 `{ name, note, color }`）、`cards`（主卡组在前、额外卡组在后，各自照卡组数据的顺序；页面按每张卡 `roleTags` 的第一个词分组；每张 `code`、`md`、`jp`、`level` / `rank` / `link`（怪兽才有）、`role`、`zone`（`main` / `extra`）、`count`、`does / cost / limit`、`interrupts`、`interruptHow`、`roleTags`（默认作用，1–2 个词）、`roleWhy`（一句原因））。不含卡图 |
| `GET /routes` | `{ routes, lookup }`。`routes[]` 是展开路线列表，每条 `id`、`name`、`needs`（起手卡 `{ code, md, jp }`）、`interrupts`（终场打断数）、`steps`（步数）、`source`、`verified`、`mismatch`、`engineDiff`。`lookup[]` 是起手速查，一项一张关键卡：`card`（`{ code, md, jp }`）、`routes[]`（手里有它走哪条：`id`、`name`、`interrupts`、`steps`，两卡展开另有 `with`，搭的那张卡 `{ code, md, jp }`，单卡起手是 `null`）、`fallbacks[]`（缺卡改走哪条：`lack`、`have[]`（都是 `{ code, md, jp }`）、`route`（同 `routes[]` 的一项）、`how`）。目标路线的名字、打断数、步数取自重放出的路线，和 `routes[]` 里同 id 的一致，页面不用再请求。引擎数据缺失或重放不通 503 `{ error }`（没有 `lookup`） |
| `GET /endgames` | 终场倒推（试用功能 endgame；`YUGIOH_FEATURES_OFF` 里有 endgame 时 404）：`hands`（模拟手数）、`endgames[]`（`id`、`name`、`interrupts`、`seen`、`route`、`start`（起手卡）、`keyCards[]`（终场打断的卡，带 `interruptHow`）、`blocks[]`（积木，带 `usedBy` 和 `missing`：`swaps[]` 换一块、`skips[]` 跳过、`without[]` 改走不用它的路线，每项指向路线和步）、`alsoRoutes[]`）。引擎问题 503 |
| `GET /tree` | 决策树（试用功能 tree；`YUGIOH_FEATURES_OFF` 里有 tree 时 404）：`root`（嵌套：问题节点 `{ id, card, question, yes, no }`，叶子 `{ id, route }`，`route` 带 `id`、`name`、`needs`、`interrupts`、`steps`）、`leaves[]`（平铺的叶子，`path[]` 是走到它的回答 `{ card, question, has }`）。引擎问题 503 |
| `GET /subway` | 汇流地铁图（试用功能 subway；`YUGIOH_FEATURES_OFF` 里有 subway 时 404）：`stations[]`（`id`、`kind`：`start` / `hub` / `stop` / `end`，`label`，`layer`、`row` 布局，`stops[]` = 点它跳到的 `{ route, routeName, step }`；起手站另有 `card`；枢纽和普通站有 `block`、`color`、`needs`、`gives`；终场站有 `interrupts`、`monsters`）、`edges[]`（`from`、`to`、`routes[]`）、`layers`、`rows`、`routes[]`。起手站的步是那张卡第一次用上的一步，枢纽的步是积木在那条路线里的第一步，终场站是最后一步。引擎问题 503 |
| `GET /route?id=X` | 一条路线：`id`、`name`、`needs`、`source`、`verified`、`mismatch`、`engineDiff`、`start`（起手场面）、`steps`（每步的说明、场面快照、差异）、`end`（终场汇总），格式见「路线快照」。没有这个 id 404；缺 id 也是 404；引擎问题 503 |
| `GET /route-anim?id=X` | 一条路线的动画页：`id`、`src`（`data:text/html;base64,…`，页面放进 SDK 的 SandboxedFrame；带卡图、HyperFrames 播放器和运行时，几 MB）、`starts` / `ends`（每个位置一项：0 = 起手，1..N = 第几步；开始帧、结束帧的秒数，结束帧 = 这一步走完、卡都停稳的那一刻）、`duration`、`stage`（`{ w, h }` = 800×859）。第一次请求时拼，按路线缓存。没有这个 id 404；引擎问题 503 |
| `GET /card-image?code=N` | 一张卡图，`{ code, type, base64 }`（插件经 `ctx.rest` 只读 JSON，页面拼成 data: 地址）；数据目录 `images/` 里没有就 404；`code` 只收纯数字 |
