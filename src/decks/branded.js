// 烙印（Branded）卡组数据：卡表、卡名、作用、三件事、终场打断数和对手回合怎么打断。
// 卡表照 Game8「烙印デッキのレシピと回し方・対策」（https://game8.jp/yugioh-masterduel/534262，2026-11-20 版取用，页面写着 Tier3、ミッド型）。
// 卡名：md_name 是 Master Duel 简体中文客户端的译名，取自百鸽 ygocdb 接口（scripts/fetch-card-names.js 查到后写死在这里）；jp 是日文名。
// 三件事（does / cost / limit）、作用、打断数和 interruptHow 是我们自己的概括，不是原文转载；打断数 = 这张卡在终场时，对手回合里能打断几次（手牌里的手坑不算），interruptHow 写怎么打断，打断数是 0 就留空。
// 打断的条件（from / perTurn / needs / pay / ownTurnLock / tags）照卡片原文（ygocdb，https://ygocdb.com/card/<密码>）写成结构化字段，由 src/interrupts.js 按终场判断；写法见那个文件开头和 DESIGN「卡组数据」。
// tags：albazFusion = 以阿尔白斯之落胤为融合素材的融合怪兽；mentionsAlbaz = 卡名记述了阿尔白斯之落胤（只给额外卡组的卡标，落胤与圣女的代价用）；albazName = 规则上算阿尔白斯之落胤（在哪都算）；albazNameOnField = 在场上算（黑衣龙 阿尔比昂只在场上、墓地算）；lightDark = 光或暗属性怪兽。
// 和 Game8 页面不一致的另一处：2026-11-24 公告的禁限表（12-04 起适用）把白之落胤限为 1 张，Game8 2026-11-25 的页面还写 ×2、没跟着改；这里白之落胤 ×1、阿尔白斯之落胤 ×2（两者规则上同名，合起来仍 3 张），其余照页面。
// 和 Game8 页面不一致的一处：路线 A 要用阿卢绯尔检索「赫之烙印」，但页面的卡表里没有它，只有烙印之气炎 ×3；这里按路线走得通改成 烙印之气炎 ×2 + 赫之烙印 ×1，其余照页面。
import { LEVELS } from './branded-levels.js';
import { BLOCKS, SEGMENTS as BLOCK_SEGMENTS } from './branded-blocks.js';
import { ONCE_PER_TURN_GISTS } from './branded-ledger.js';
import { ONCE_PER_TURN_GENERATED } from './branded-once-per-turn.js';
import { ENDGAMES } from './branded-endgames.js';
import { LOOKUP } from './branded-lookup.js';
import { DEFAULTS as ROLE_DEFAULTS, ROUTES as ROLE_ROUTES, TERMS as ROLE_TERMS } from './branded-roles.js';
import { ROUTES } from './branded-routes.js';
import { TREE } from './branded-tree.js';
import { QUESTIONS as TREE_QUESTIONS } from './branded-tree-text.js';

export const SOURCE = { name: 'Game8', url: 'https://game8.jp/yugioh-masterduel/534262', date: '2026-11-20' };

// 作用：卡组一览按它分组，先后就是页面上的先后；note 是写在组名下的一句含义（词义见 GLOSSARY.md「作用」）。
export const ROLES = [
  { name: '启动', note: '一张就能开始展开' },
  { name: '检索', note: '把别的卡拿进手牌，或先送去墓地备用' },
  { name: '融合素材', note: '当融合素材、帮忙融合召唤，或是展开中途经过的融合怪兽' },
  { name: '终场', note: '展开完留在场上，对手回合起作用' },
  { name: '手坑', note: '对手回合从手牌发动' },
];

export const CARDS = {
  73819701: { jp: "白き竜の落胤", md: "白之落胤", role: "启动", interrupts: 0, interruptHow: "", tags: ['albazName', 'albazNameOnField', 'lightDark'], does: "手牌里就能出场：送走额外卡组的一只阿尔白斯系怪兽自己上场，上场后再叫一只艾克利西亚怪兽（常叫白之圣女）", cost: "要把额外卡组的一只带阿尔白斯字样的怪兽送去墓地", limit: "当回合额外卡组只能出8星融合/同调怪兽；①②每回合各一次；规则上算阿尔白斯之落胤；禁限表限制卡（1张，12-04 起）" },
  68468459: { jp: "アルバスの落胤", md: "阿尔白斯之落胤", role: "启动", interrupts: 0, interruptHow: "", tags: ['albazName', 'albazNameOnField', 'lightDark'], does: "召唤/特召后弃一张手牌，把自己和对方场上的怪兽当素材融合召唤", cost: "要弃一张手牌；只能用这张自己场上的怪兽当素材", limit: "每回合一次" },
  62962630: { jp: "デスピアの導化アルベル", md: "惨绝戏之导化 阿卢绯尔", role: "启动", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "召唤/特召后从卡组检索一张烙印魔陷", cost: "只能用①②之一；每回合一次", limit: "检索对象限烙印魔法/陷阱" },
  44362883: { jp: "烙印融合", md: "烙印融合", role: "启动", interrupts: 0, interruptHow: "", does: "从手牌、卡组、场上取两只怪兽当素材，融合召唤以阿尔白斯之落胤为素材的融合怪兽", cost: "发动回合额外卡组只能出融合怪兽", limit: "禁限表限制卡（1张）；每回合只能发动一张" },
  29948294: { jp: "烙印の気炎", md: "烙印之气炎", role: "检索", interrupts: 0, interruptHow: "", does: "给对方看手牌一只怪兽，从额外卡组送一只同种族的8星融合怪兽去墓地，可再弃那只怪兽检索阿尔白斯系怪兽", cost: "手牌要有怪兽；额外卡组要有对应的8星融合怪兽", limit: "①②每回合只能用其中一个；融合怪兽进墓的回合结束阶段可回手" },
  36637374: { jp: "烙印開幕", md: "烙印开幕", role: "启动", interrupts: 0, interruptHow: "", does: "速攻魔法：弃一张手牌，从卡组把一只死狱乡怪兽加入手牌或守备表示特召（阿卢绯尔）", cost: "要弃一张手牌", limit: "发动后当回合额外卡组只能出融合怪兽；①②每回合各一次" },
  1984618: { jp: "天底の使徒", md: "天底的使徒", role: "启动", interrupts: 0, interruptHow: "", does: "从额外卡组送一只怪兽去墓地，再从卡组/墓地检索攻击力不高于它的教导怪兽或阿尔白斯之落胤", cost: "要从额外卡组送一只怪兽", limit: "每回合只能发动一张；发动后当回合额外卡组不能特召" },
  95515789: { jp: "赫の聖女カルテシア", md: "赫之圣女 卡尔塔西亚", role: "融合素材", interrupts: 1, interruptHow: "在场上时对手回合的主要阶段也能用：用手牌、场上的怪兽融合召唤8星以上融合怪兽", perTurn: 1, needs: { anyOf: [{ extra: 24915933, handOrField: 'lightDark' }, { extra: [87746184, 38811586], handOrField: 'albazName' }, { extra: [87746184, 38811586], field: 'albazNameOnField' }] }, tags: ['lightDark'], does: "阿尔白斯系怪兽在场/墓时可手牌特召；主要阶段可用手牌场上的怪兽融合召唤8星以上融合怪兽；融合怪兽进墓的回合结束阶段回手", cost: "①需要阿尔白斯之落胤在场上或墓地", limit: "①②③每回合各一次" },
  55273560: { jp: "白の聖女エクレシア", md: "白之圣女 艾克利西亚", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "解放自己，从手牌/卡组特召相剑怪兽或阿尔白斯之落胤；融合怪兽进墓的回合结束阶段回手；对方场上怪兽更多时可手牌特召", cost: "②要解放自己", limit: "①的方法每回合一次，②③各一次" },
  45883110: { jp: "導きの聖女クエム", md: "引导之圣女 库妸㽗", role: "检索", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "召唤/特召时从卡组送一只阿尔白斯系卡去墓地；额外卡组的卡离场时，把墓地的阿尔白斯系怪兽特召", cost: "②要选墓地里除自己外的阿尔白斯系怪兽", limit: "①②每回合各一次" },
  25451383: { jp: "黒衣竜アルビオン", md: "黑衣龙 阿尔比昂", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['albazNameOnField', 'lightDark'], does: "墓地/手牌时，送一只阿尔白斯系怪兽或烙印魔陷：手牌送则自己特召，卡组送则回卡组底", cost: "要从手牌/卡组送一张阿尔白斯系卡去墓地", limit: "②每回合一次；在场墓时卡名当阿尔白斯之落胤" },
  19304410: { jp: "鉄獣の炎工 キット", md: "铁兽守宝团 炎工之姬特", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "场上有铁兽/护宝炮妖怪兽时手牌特召；进墓时从墓地守备表示特召铁兽或阿尔白斯系怪兽", cost: "①要场上有铁兽或护宝炮妖怪兽", limit: "①②每回合各一次" },
  60303688: { jp: "教導の聖女エクレシア", md: "教导之圣女 艾克利西亚", role: "检索", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "额外卡组出怪兽后可手牌特召；上场时检索一张教导卡", cost: "检索发动后当回合额外卡组不能特召", limit: "①②每回合各一次" },
  33854624: { jp: "深淵の獣マグナムート", md: "渊兽 玛格纳姆特", role: "检索", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "墓地一只光/暗怪兽除外，自己从手牌特召；特召时结束阶段从卡组/墓地检索一只龙族", cost: "要除外墓地一只光或暗属性怪兽", limit: "①②每回合各一次；禁限表限制卡（1张）" },
  48130397: { jp: "超融合", md: "超融合", role: "融合素材", interrupts: 1, interruptHow: "盖着留到对手回合发动：弃一张手牌，用双方场上的怪兽当素材融合召唤（能拿走对方的怪兽）", pay: { discard: 1 }, does: "速攻魔法：弃一张手牌，用双方场上的怪兽当素材融合召唤", cost: "要弃一张手牌", limit: "对应这张的发动不能再连锁发动效果" },
  75500286: { jp: "封印の黄金櫃", md: "封印的黄金柜", role: "检索", interrupts: 0, interruptHow: "", does: "从卡组除外一张卡，第二个自己的准备阶段回手", cost: "无代价，但要等两个回合", limit: "禁限表限制卡（1张）" },
  30271097: { jp: "The Fallen ＆ The Virtuous", md: "落胤与圣女", role: "终场", interrupts: 1, interruptHow: "盖着留到对手回合发动：从额外卡组送一只阿尔白斯系怪兽去墓地，破坏场上一张表侧表示卡", perTurn: 1, pay: { extra: 'mentionsAlbaz' }, does: "速攻魔法：额外卡组送一只阿尔白斯系怪兽，破坏场上一张表侧卡；或者在场/墓有艾克利西亚时，复活墓地的一只怪兽", cost: "破坏效果要送额外卡组的怪兽；复活效果要场上或墓地有艾克利西亚", limit: "准限制卡（2张）；每回合只能发动一张；也当烙印卡、教导卡" },
  82489470: { jp: "軒轅の相剣師", md: "轩辕的相剑师", role: "手坑", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "对方怪兽攻击宣言时手牌特召并无效那次攻击", cost: "只能在对方攻击宣言时用", limit: "②每回合一次" },
  19096726: { jp: "鉄獣鳥 メルクーリエ", md: "铁兽鸟 墨丘利耶", role: "手坑", interrupts: 1, interruptHow: "自己场上有以阿尔白斯之落胤为素材的融合怪兽时，对方发动怪兽效果，把手牌或场上的这张送去墓地，无效那个效果", from: ['hand', 'field'], perTurn: 1, needs: { field: 'albazFusion' }, tags: ['lightDark'], does: "自己场上有以阿尔白斯之落胤为素材的融合怪兽时，对方发动怪兽效果，把手牌或场上的这张送去墓地，无效那个效果（一般留在手牌用）；被除外时检索阿尔白斯系怪兽", cost: "要场上有以阿尔白斯之落胤为素材的融合怪兽", limit: "①②每回合各一次" },
  14558127: { jp: "灰流うらら", md: "灰流丽", role: "手坑", interrupts: 0, interruptHow: "", does: "对方发动检索/从卡组特召/从卡组送墓的效果时，从手牌弃掉，无效那个效果", cost: "要弃自己", limit: "每回合一次" },
  23434538: { jp: "増殖するG", md: "增殖的Z", role: "手坑", interrupts: 0, interruptHow: "", does: "从手牌送去墓地，当回合每次对方特召怪兽自己抽一张", cost: "要送自己去墓地", limit: "每回合一次；禁限表限制卡（1张）" },
  42141493: { jp: "マルチャミー・フワロス", md: "多多迷宝・软绵雀精", role: "手坑", interrupts: 0, interruptHow: "", does: "自己场上没有卡时从手牌弃掉，当回合对方每从卡组/额外卡组特召就自己抽一张", cost: "自己场上不能有卡", limit: "发动的回合其他欢聚友伴怪兽的效果只能发动一次" },
  94145021: { jp: "ドロール＆ロックバード", md: "抽牌小丑与封锁鸟", role: "手坑", interrupts: 0, interruptHow: "", does: "对方在抽牌阶段以外把卡从卡组加入手牌时，从手牌送墓，当回合双方不能再从卡组加入手牌", cost: "要从手牌送去墓地", limit: "对应对方的检索使用" },
  82344137: { jp: "始まりの神ファーラ", md: "原初之神 法拉", role: "手坑", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "手牌里它和一张魔陷给对方看，之后不能对应那张魔陷的发动", cost: "要给对方看手牌的魔陷卡", limit: "①②③每回合各一次" },
  17751597: { jp: "烙印断罪", md: "烙印断罪", role: "终场", interrupts: 1, interruptHow: "对方发动带特殊召唤的怪兽效果或魔法陷阱时，让自己场上一只以阿尔白斯之落胤为素材的融合怪兽（或墓地两只）回额外卡组，无效那次发动并破坏", perTurn: 1, needs: { anyOf: [{ field: 'albazFusion' }, { grave: { of: 'albazFusion', n: 2 } }] }, does: "陷阱：对方发动包含特召效果的怪兽效果或魔陷时无效并破坏，代价是让一只以阿尔白斯之落胤为素材的融合怪兽回额外卡组", cost: "要把场上一只或墓地两只以阿尔白斯之落胤为素材的融合怪兽回额外卡组", limit: "①②每回合只能用其中一个" },
  82738008: { jp: "赫の烙印", md: "赫之烙印", role: "检索", interrupts: 0, interruptHow: "", does: "选墓地的死狱乡怪兽或阿尔白斯之落胤回手，之后可用手牌场上的怪兽除外融合召唤8星以上融合怪兽", cost: "要选墓地的目标；融合时素材被除外", limit: "每回合只能发动一张；融合出的怪兽当回合不能直接攻击" },
  87746184: { jp: "烙印竜アルビオン", md: "烙印龙 阿尔比昂", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "融合召唤时用手牌/场上/墓地的怪兽再融合召唤一只8星以下融合怪兽；进墓的回合结束阶段检索或盖放一张烙印魔陷", cost: "融合素材要除外", limit: "①②每回合各一次" },
  44146295: { jp: "氷剣竜ミラジェイド", md: "冰剑龙 镜翠幻种", role: "终场", interrupts: 1, interruptHow: "送一只以阿尔白斯之落胤为素材的融合怪兽去墓地，除外场上一只怪兽（对方回合也能用，每回合一次）", perTurn: 1, ownTurnLock: 0, pay: { extra: 'albazFusion' }, tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "每回合一次，送一只以阿尔白斯为素材的融合怪兽去墓地，除外场上一只怪兽；被对方弄离场时结束阶段破坏对方全部怪兽", cost: "每次要送额外卡组一只融合怪兽", limit: "除外效果下个回合不能再用；场上只能有一只" },
  70534340: { jp: "神炎竜ルベリオン", md: "神炎龙 卢绯里昂", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "融合召唤时弃一张手牌，把场上/墓地/除外的怪兽洗回卡组，融合召唤一只8星以下融合怪兽", cost: "要弃一张手牌", limit: "每回合一次；当回合自己不能出非融合怪兽" },
  41373230: { jp: "灰燼竜バスタード", md: "灰烬龙 落尘劣种", role: "检索", interrupts: 0, interruptHow: "", tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "进墓的回合结束阶段，从卡组选一只教导怪兽或阿尔白斯之落胤，加入手牌或特召", cost: "要在进墓的回合才能用", limit: "③每回合一次" },
  24915933: { jp: "赫焉竜グランギニョル", md: "赫焉龙 格兰吉尼奥尔", role: "终场", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "融合召唤时从卡组/额外卡组送一只6星以上光暗怪兽去墓地；对方的怪兽效果造成特召时，除外自己，从卡组特召教导怪兽或从额外卡组特召死狱乡怪兽", cost: "②要除外自己", limit: "①②每回合各一次" },
  51409648: { jp: "撃鉄竜リンドブルム", md: "击铁龙 猎宝机装", role: "终场", interrupts: 1, interruptHow: "融合、同调、超量、连接怪兽的效果发动时，无效那个效果", perTurn: 1, tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "融合/同调/超量/连接怪兽的效果发动时无效它，之后可让场上一只怪兽回手；对方回合墓地里时可复活阿尔白斯之落胤", cost: "要融合怪兽的效果发动时才能用", limit: "①②每回合各一次" },
  11765832: { jp: "共命の翼ガルーラ", md: "共命之翼 迦楼拉", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "战斗伤害变两倍；进墓时抽一张", cost: "——", limit: "②每回合一次" },
  38811586: { jp: "真炎竜アルビオン", md: "真炎龙 阿尔比昂", role: "终场", interrupts: 0, interruptHow: "", tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "对方不能选它为效果对象；对方回合从双方墓地各复活一只怪兽", cost: "②要选双方墓地各一只", limit: "不能当融合素材；②③每回合各一次" },
  72578374: { jp: "空隙の原星竜", md: "空隙原星龙", role: "终场", interrupts: 0, interruptHow: "", tags: ['lightDark'], does: "融合召唤时按光暗素材数量破坏对方场上的卡；被除外时让场上一只光暗龙族4星升到8星", cost: "破坏数量受光暗素材数限制", limit: "①②每回合各一次" },
  76666602: { jp: "聖痕喰らいし竜", md: "吞喰圣痕之龙", role: "检索", interrupts: 0, interruptHow: "", tags: ['albazFusion', 'mentionsAlbaz', 'lightDark'], does: "特召时洗回墓地/除外的卡最多两张；进墓的回合结束阶段检索一张教导或铁兽卡", cost: "要在进墓的回合才能检索", limit: "①③每回合各一次；场上或墓地有艾克利西亚时不受其他效果影响" },
  78397661: { jp: "黒き竜のエクレシア", md: "黑衣龙之艾克利西亚", role: "融合素材", interrupts: 0, interruptHow: "", tags: ['mentionsAlbaz', 'lightDark'], does: "任一方的主要阶段，自己除外到结束阶段，从卡组/墓地特召阿尔白斯之落胤或4星以下的阿尔白斯系怪兽", cost: "除外自己直到结束阶段", limit: "①②每回合各一次" },
  74405783: { jp: "三英の相剣師", md: "三英的相剑师", role: "终场", interrupts: 1, interruptHow: "让场上一张表侧表示卡的效果无效；墓地有艾克利西亚或阿尔白斯之落胤时连它一起破坏", perTurn: 1, tags: ['mentionsAlbaz', 'lightDark'], does: "场上一张表侧表示卡的效果无效，墓地有艾克利西亚或阿尔白斯之落胤时可连它一起破坏；同调召唤时检索一只魔法师族", cost: "无效效果要选场上表侧卡", limit: "①②每回合各一次" },
  54757758: { jp: "沼地のドロゴン", md: "沼地泥龙", role: "终场", interrupts: 0, interruptHow: "", does: "在怪兽区时对方不能选它和同属性怪兽为效果对象，可宣言属性", cost: "——", limit: "②每回合一次" },
};

export const MAIN = [
  { code: 73819701, count: 1 }, // 白き竜の落胤
  { code: 68468459, count: 2 }, // アルバスの落胤
  { code: 62962630, count: 3 }, // デスピアの導化アルベル
  { code: 44362883, count: 1 }, // 烙印融合
  { code: 29948294, count: 2 }, // 烙印の気炎
  { code: 36637374, count: 1 }, // 烙印開幕
  { code: 1984618, count: 2 }, // 天底の使徒
  { code: 95515789, count: 2 }, // 赫の聖女カルテシア
  { code: 55273560, count: 2 }, // 白の聖女エクレシア
  { code: 45883110, count: 1 }, // 導きの聖女クエム
  { code: 25451383, count: 1 }, // 黒衣竜アルビオン
  { code: 19304410, count: 1 }, // 鉄獣の炎工 キット
  { code: 60303688, count: 1 }, // 教導の聖女エクレシア
  { code: 33854624, count: 1 }, // 深淵の獣マグナムート
  { code: 48130397, count: 2 }, // 超融合
  { code: 75500286, count: 1 }, // 封印の黄金櫃
  { code: 30271097, count: 2 }, // The Fallen ＆ The Virtuous
  { code: 82489470, count: 1 }, // 軒轅の相剣師
  { code: 19096726, count: 1 }, // 鉄獣鳥 メルクーリエ
  { code: 14558127, count: 3 }, // 灰流うらら
  { code: 23434538, count: 1 }, // 増殖するG
  { code: 42141493, count: 3 }, // マルチャミー・フワロス
  { code: 94145021, count: 2 }, // ドロール＆ロックバード
  { code: 82344137, count: 1 }, // 始まりの神ファーラ
  { code: 17751597, count: 1 }, // 烙印断罪
  { code: 82738008, count: 1 }, // 赫の烙印
];

export const EXTRA = [
  { code: 87746184, count: 2 }, // 烙印竜アルビオン
  { code: 44146295, count: 1 }, // 氷剣竜ミラジェイド
  { code: 70534340, count: 1 }, // 神炎竜ルベリオン
  { code: 41373230, count: 1 }, // 灰燼竜バスタード
  { code: 24915933, count: 2 }, // 赫焉竜グランギニョル
  { code: 51409648, count: 1 }, // 撃鉄竜リンドブルム
  { code: 11765832, count: 1 }, // 共命の翼ガルーラ
  { code: 38811586, count: 1 }, // 真炎竜アルビオン
  { code: 72578374, count: 1 }, // 空隙の原星竜
  { code: 76666602, count: 1 }, // 聖痕喰らいし竜
  { code: 78397661, count: 1 }, // 黒き竜のエクレシア
  { code: 74405783, count: 1 }, // 三英の相剣師
  { code: 54757758, count: 1 }, // 沼地のドロゴン
];

// 账本的「每回合一次」表：哪些效果是从卡牌脚本生成的，每个效果的一句话概括是手写的（两边都按 密码:第几个效果 对上）
const ONCE_PER_TURN = ONCE_PER_TURN_GENERATED.map((e) => ({ ...e, gist: ONCE_PER_TURN_GISTS[`${e.code}:${e.label}`] }));
export const BRANDED = { name: '烙印', source: SOURCE, roles: ROLES, cards: CARDS, main: MAIN, extra: EXTRA, levels: LEVELS, routes: ROUTES, lookup: LOOKUP, roleTags: { terms: ROLE_TERMS, defaults: ROLE_DEFAULTS, routes: ROLE_ROUTES }, blocks: { list: BLOCKS, segments: BLOCK_SEGMENTS }, ledger: { oncePerTurn: ONCE_PER_TURN }, endgames: ENDGAMES, tree: TREE, treeText: { questions: TREE_QUESTIONS } };
