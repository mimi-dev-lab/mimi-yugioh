# 设计：决斗会话

从 [DESIGN.md](../../DESIGN.md) 拆出来的一篇；总原则和别的篇见那里。

## 决斗会话

`startSession(engine, { hand, deck, extra, seed })`：我方是 0 号玩家、先攻，起手 `hand` 直接放进手牌，`deck` 是剩下的主卡组（引擎按种子洗），`extra` 是额外卡组；对手用 40 张没有效果的通常怪兽凑数，它的提示由会话自动放弃，所以不会打断展开。

- `prompt()`：`{ kind, player, min, max, options[] }`；决斗结束时 `null`。`kind` 有 `idle`（主阶段：召唤、特招、发动、盖放、改变表示形式、进战斗、结束回合）、`cards`（选卡 / 选祭品，选 min–max 张）、`pick-one`（逐张选，末项可能是「选完」）、`chain`（连锁，末项可能是「不发动」）、`yes-no`、`option`、`position`、`place`（怪兽区 / 魔陷区的格子）。还没支持的引擎提示给 `unsupported`，`choose` 会抛错。
- `choose(indices)`：选项下标数组（单选放一个）。下标越界、重复、个数不在 min–max 内抛错，状态不变。
- `board()`：我方场面，每个区域是 `{ code, name, sequence, position }` 的列表（手牌、怪兽区含额外怪兽区、魔陷区含场地区、墓地、除外、主卡组、额外卡组；`position` 是引擎的 POS_* 位）。
- `events`：引擎发出的卡片移动消息的记录，按发生顺序，到我方回合结束为止。`{ type: 'move', code, from, to, reason, summon?, chain? }`（`from` / `to` 是 `{ controller, location, sequence, position }`，来自 MSG_MOVE；`summon` 是紧跟其后的 MSG_SUMMONING / MSG_SPSUMMONING 说的召唤方式：`normal`，或 `special` / `fusion` / `synchro` / `xyz` / `link` / `ritual`，特殊召唤的种类取自这次召唤前素材移动的 `reason`（REASON_MATERIAL 加 FUSION / SYNCHRO / XYZ / LINK / RITUAL）；`chain` 是发生时正在连锁的第几环）和 `{ type: 'chaining', code, controller, chain }`。路线重放按步切片。
- `checkpoint()` / `rollback(n)`：存档就是「已提交了几个选择」；回滚用同一个种子重新开局并重放前 n 个选择，所以回滚后的提示和场面和存档时一致。每次回滚要重建决斗、重新加载 `constant.lua` 和 `utility.lua`，再加重放 n 个选择的时间，所以越深越慢；要量就在 `rollback` 前后计时。
- `openHandSession(engine, deck, hand, seed)`：重放路线从它开会话：起手 `hand`，卡组是「主卡组 − 起手」（按卡组数据里的顺序交给引擎洗），种子由发牌的种子推出（同一个种子同一副洗牌）。同一手起手、同一个种子，洗牌和每一步的提示都一样；路线不该依赖洗牌，换种子也要走得通（测试查）。
- `scriptErrors`：引擎脚本报的错，正常的一手应该是空。
