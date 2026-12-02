# 设计：环境变量、引擎数据、数据目录

从 [DESIGN.md](../../DESIGN.md) 拆出来的一篇；总原则和别的篇见那里。

## 环境变量

试用功能的开关（`src/features.js`：`ledger`、`subway`、`endgame`、`tree`，对应 #45 的试用块）：`YUGIOH_FEATURES_OFF=ledger,tree` 关掉哪几个，不认识的名字启动就报错；默认全开。关掉的功能接口里不带它的数据（例如没有 `steps[].ledger`），页面不显示那一块，别的功能不受牵连；`GET /routes` 的 `features` 说每个开关现在开没开。

| 环境变量 | 默认 | 用途 |
|---|---|---|
| `PORT` | `4519` | 端口（`0` = 随便挑一个空闲的） |
| `YUGIOH_DATA` | `~/.mimi-yugioh` | 数据目录（仓外、不进 git） |
| `YUGIOH_ENGINE` | `$YUGIOH_DATA/engine` | 引擎数据目录（卡库、脚本）：`scripts/prepare-engine.js` 下载到这里，测试、`./ci` 和离线分析脚本（`scripts/opening-*.js`，见「随机起手模拟」）和 `scripts/once-per-turn.js`用 `~/.cache/mimi-yugioh/engine`。服务启动时用它重放展开路线（`/routes`、`/route`）；目录里没有数据时这两个接口回 503，别的接口照常 |
| `YUGIOH_URL` | `http://127.0.0.1:4519` | 插件后端转发到哪个服务（只许本机）；在 Hermes 网关的环境里设 |
| `YUGIOH_DEPLOY_DIR`、`YUGIOH_AGENTS_DIR`、`YUGIOH_LAUNCHCTL`、`YUGIOH_NPM`、`YUGIOH_SMOKE_BASE`、`YUGIOH_LOG` | mini 上的真实位置 | 只给部署、冒烟的演练换成临时的（部署目录、LaunchAgents 目录、launchctl 和 npm 命令、冒烟连的地址、日志） |
| `YUGIOH_NAS`、`YUGIOH_NAS_IMAGES` | `lifan222@192.168.10.124`、`mimi-projects/mimi-yugioh/images/cn` | 只有 `scripts/sync-card-images.js` 读：NAS 的 ssh 地址和卡图目录（相对它的家目录） |

## 引擎数据

`scripts/prepare-engine.js` 下载两样公开数据到引擎数据目录，版本固定在脚本顶部的两个 sha：

- `scripts/`：Project Ignis CardScripts 的 `SCRIPTS_SHA` 那一版（卡牌脚本，Lua）
- `cards.cdb`：Project Ignis BabelCDB 的 `CDB_SHA` 那一版（卡库，SQLite，卡名是日文）
- `VERSION`：记下上面两个 sha；目录已经是这个版本就不重复下载

引擎里没有 Master Duel 的禁限表，要自己生成（以后的票）。卡图不进仓，在 NAS。

## 数据目录

服务只读 `images/`，不写数据目录。

| 文件 | 内容 |
|---|---|
| `images/<卡号>.webp` | 卡图，`scripts/sync-card-images.js` 从 NAS 复制来，只放卡组用到的几十张；不进仓。cn 卡图上印的是另一套译名，页面一律把 `md_name` 写在图下方；NAS 上没有的卡（现在是 82344137 原初之神 法拉）页面在图的位置写卡名 |
| `engine/` | 引擎数据（见「引擎数据」），可再生 |
| `hands.jsonl`、`quiz.jsonl`、`search/`、`active.json` | 旧版（打一手、记卡、搜索缓存）留下的，#28 起服务不读不写，留在原地不删；要删由用户说。格式见 git 历史里 #28 之前的本文件 |
