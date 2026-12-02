// 烙印的展开路线。前两条出处 Game8「烙印デッキのレシピと回し方・対策」（https://game8.jp/yugioh-masterduel/534262，2026-11-20 版）；
// 后面几条补自 B站专栏「烙印展开路线图汇总」（東京西瓜，路线图）和 T³ 文库 Mas《【MD 烙印】展开路线一览》的译文（Duel Simulator 回放），
// 还有几条取自本仓的 500 手随机起手模拟（docs/opening-analysis.md，#37）里搜索比已知路线更好的手（#41），每条的 source 写出处。
// 每条路线是引擎可重放的步骤序列：每步一句我们自己的说明（text）和这一步要给引擎的回应（do）。回应的写法见 src/route.js。
// 路线只写「从哪些牌出发」（hand 是起手 5 张：出处说的初动卡，其余是填充用的无关牌），不写具体的洗牌顺序。
// end 是出处写的我方回合结束时的终场（出处没写剩几张手牌时，按起手张数减去用掉的算）；测试把引擎重放出来的终场和它对照。
// 每条路线另带：source（出处 { name, url, date }，date 是页面版本日期）、verified（引擎重放验证的日期）、mismatch（教程和引擎结果不一致处的说明，一致就不写这个字段）。
export const C = {
  albaz: 73819701, // 白之落胤
  albazOrig: 68468459, // 阿尔白斯之落胤（白之落胤规则上算它；11-24 公告后白之落胤只能带 1 张，路线里第一次要用的那张改用它）
  whiteSaint: 55273560, // 白之圣女 艾克利西亚
  quem: 45883110, // 引导之圣女 库妸㽗
  cartesia: 95515789, // 赫之圣女 卡尔塔西亚
  aluber: 62962630, // 阿卢绯尔
  brandedFusion: 44362883, albionBranded: 87746184, blackEcclesia: 78397661, // 烙印融合、烙印龙阿尔比昂、黑衣龙之艾克利西亚
  opening: 36637374, red: 82738008, lubellion: 70534340, mirrorjade: 44146295, // 烙印开幕、赫之烙印、神炎龙、冰剑龙
  granguignol: 24915933, dragonDevours: 76666602, virtuous: 30271097, titaniklad: 41373230, retribution: 17751597, // 赫焉龙、吞喰圣痕之龙、落胤与圣女、灰烬龙、烙印断罪
  lockBird: 94145021, superPoly: 48130397, sarcophagus: 75500286,
  nadir: 1984618, dogmatika: 60303688, // 天底的使徒、教导之圣女 艾克利西亚
  highSpirits: 29948294, fuwalos: 42141493, rindbrumm: 51409648, // 烙印之气炎、多多迷宝・软绵雀精、击铁龙 猎宝机装
  shroudedAlbion: 25451383, mercourier: 19096726, // 黑衣龙 阿尔比昂、铁兽鸟 墨丘利耶
  sword: 74405783, // 三英的相剑师
  kitt: 19304410, magnamhut: 33854624, // 铁兽守宝团 炎工之姬特、渊兽 玛格纳姆特
  ash: 14558127, maxxC: 23434538, fara: 82344137, swordsoul: 82489470, // 灰流丽、增殖的Z、原初之神 法拉、轩辕的相剑师（手坑）
};

const SOURCE = { name: 'Game8', url: 'https://game8.jp/yugioh-masterduel/534262', date: '2026-11-20' };
const BILI_ROUTES = { name: 'B站专栏 東京西瓜「烙印展开路线图汇总」', url: 'https://www.bilibili.com/opus/1209923211067654167', date: '2026-06-04' };
const MAS_ROUTES = { name: 'T³ 文库 Mas「展开路线一览」', url: 'https://docs.ihex.dev/public/yugioh/md/branded-md-mas-combo-routes/', date: '2026-06-05' };
const VERIFIED = '2026-11-24';
// 本仓的随机起手模拟：一条路线取自报告里的哪一手（seed 是那一手的发牌种子，报告里能按它找到搜出的步骤）；date 是报告那一版的日期
const simSource = (seed) => ({ name: `本仓 500 手模拟（seed ${seed}）`, url: 'https://github.com/mimi-dev-lab/mimi-yugioh/blob/main/docs/opening-analysis.md', date: '2026-11-26' });
const VERIFIED_SIM = '2026-11-26';
const VERIFIED_62 = '2026-12-02'; // #62 补的路线和改过的路线

// 「弃一张手牌」「给对方看一只怪兽」这类出处没指定是哪张的步骤用 pickFirst（src/route.js）：按下面的先后取第一张手里有的，路线在别的起手上也走得通。
// 回合一开始「弃一张用不上的手牌」：只挑展开里用不上的（填充牌、手坑、陷阱），能开始或接上展开的卡不在里面，手里只有那些时这一步走不通
const DISCARD_SPARE = [C.sarcophagus, C.maxxC, C.swordsoul, C.fara, C.kitt, C.magnamhut, C.fuwalos, C.dogmatika, C.shroudedAlbion, C.lockBird, C.ash, C.superPoly, C.virtuous, C.retribution];
// 结束阶段「弃一张手牌」：这时手里剩下的牌这回合都不会再用，哪张都行，没用的在前，墨丘利耶（终场在手牌也能打断）和圣女排最后
const DISCARD_ANY = [...DISCARD_SPARE, C.red, C.brandedFusion, C.opening, C.nadir, C.quem, C.highSpirits, C.aluber, C.albazOrig, C.whiteSaint, C.cartesia, C.mercourier];
// 烙印之气炎给对方看的怪兽：展开里用不上的在前。引擎只列出额外卡组里有同种族融合怪兽的（龙族送灰烬龙等、魔法师族的圣女送赫焉龙、炎工之姬特送吞喰圣痕之龙）
const HIGH_SPIRITS_REVEAL = [C.dogmatika, C.kitt, C.magnamhut, C.shroudedAlbion, C.fuwalos, C.quem, C.albazOrig, C.whiteSaint, C.cartesia];
// 同时从额外卡组送去墓地的融合怪兽：只挑这条路线之后用不到的（烙印龙阿尔比昂、神炎龙要留给后面融合）
const HIGH_SPIRITS_SENT = [C.granguignol, C.dragonDevours, C.titaniklad, C.rindbrumm];

const act = (code) => ({ idle: 'activate', code });
const chain = (code) => ({ chain: code });
const pick = (...codes) => ({ pick: codes });
const pickFirst = (codes) => ({ pickFirst: codes });
const place = { place: 0 }; // 第一个空格
const position = { position: 0 }; // 表侧攻击表示

// 起手的四张填充牌：2 超融合、黄金柜、抽牌小丑与封锁鸟，都不影响展开（路线 hand = 初动卡 + 它们）
const FILLER = [C.superPoly, C.superPoly, C.sarcophagus, C.lockBird];
// 两卡展开的起手有两张初动卡，填充牌少一张：去掉一张超融合
const FILLER_TWO_CARD = FILLER.slice(1);

// 多条路线逐字相同的步骤和步骤段。只有说明（text）和回应（do）都一样才共用；说明略有不同的（例如多半句）各条自己写。
// 两个概念别混：黑衣龙之艾克利西亚（C.blackEcclesia，同调怪兽，白之落胤线的中段）≠ 黑衣龙 阿尔比昂（C.shroudedAlbion，手牌的龙族怪兽，只在气炎＋黑衣龙 阿尔比昂线当「给对方看」的素材）。
const endTurn = { text: '结束回合，进结束阶段', do: ['end-turn'] };
const finish = { text: '放行剩下的连锁窗口，直到我方回合结束', do: ['finish'] };

// 白之落胤线中段
const albazSendsAlbionAndSummons = { text: '手牌的白之落胤发动①：从额外卡组把烙印龙阿尔比昂送去墓地，自己特殊召唤', do: [act(C.albaz), pick(C.albionBranded), 'pass', place, position] };
const albazCallsSaint = { text: '白之落胤②：从卡组特殊召唤白之圣女', do: ['yes', 'pass', pick(C.whiteSaint), place, position, 'pass'] };
const albazSaintSynchroEcclesia = { text: '白之落胤＋白之圣女同调召唤黑衣龙之艾克利西亚', do: [{ idle: 'special-summon', code: C.blackEcclesia }, pick(C.whiteSaint), pick(C.albaz), place, position, 'pass', 'pass'] };
const ecclesiaCallsQuem = { text: '黑衣龙之艾克利西亚除外自己，从卡组特殊召唤引导之圣女 库妸㽗', do: [act(C.blackEcclesia), 'pass', pick(C.quem), place, position] };
const quemSendsCartesia = { text: '库妸㽗①：从卡组把赫之圣女 卡尔塔西亚送去墓地', do: ['yes', 'pass', pick(C.cartesia), 'pass'] };
// 白之落胤＋白之圣女同调三英的相剑师，三英检索卡尔塔西亚（白之圣女新线、气炎＋阿尔白斯之落胤线共用）
const albazSaintSynchroSword = { text: '白之落胤＋白之圣女同调召唤三英的相剑师，而不是黑衣龙之艾克利西亚：三英留在场上，对手回合能让一张表侧表示的卡效果无效', do: [{ idle: 'special-summon', code: C.sword }, pick(C.whiteSaint), pick(C.albaz), place, position, 'pass'] };
const swordSearchesCartesia = { text: '三英的相剑师同调召唤成功：从卡组把魔法师族的赫之圣女 卡尔塔西亚加入手牌', do: ['yes', 'pass', pick(C.cartesia), 'pass'] };
const endPhaseSaintCartesiaReturn = { text: '结束阶段：墓地的白之圣女和卡尔塔西亚各自回到手牌', do: [chain(C.whiteSaint), 'pass', 'pass', chain(C.cartesia), 'pass', 'pass'] };
// 结束阶段 开幕 → 阿卢绯尔 → 赫之烙印 → 卢绯里昂：从墓地的烙印龙阿尔比昂检索烙印开幕，到融合出神炎龙 卢绯里昂为止
const albionOpeningToLubellion = [
  { text: '墓地的烙印龙阿尔比昂：从卡组把烙印开幕加入手牌', do: [chain(C.albionBranded), 'pass', pick(C.opening), { option: 0 }] },
  { text: '发动烙印开幕：弃掉刚回手的白之圣女（它这回合已经用完，留着没用；手里的手坑留给对手回合），从卡组守备表示叫出阿卢绯尔', do: [chain(C.opening), place, 'pass', pick(C.whiteSaint), pick(C.aluber), { option: 1 }, place, 'yes', 'pass'] },
  { text: '阿卢绯尔：从卡组把赫之烙印加入手牌', do: [pick(C.red)] },
  { text: '发动赫之烙印：墓地的白之落胤回手，并选择融合', do: [chain(C.red), place, pick(C.albaz), 'pass', 'yes'] },
  { text: '白之落胤＋阿卢绯尔融合召唤神炎龙 卢绯里昂', do: [pick(C.lubellion), pick(C.albaz), pick(C.aluber), place, position] },
];
// 墓地里有白之圣女（开幕弃的）时，库妸㽗②也能在卢绯里昂出场时发动，引擎把卢绯里昂的效果并进连锁窗口问，所以写成连锁发动；库妸㽗②留给冰剑龙出场那次
const lubellionDiscardsCartesia = { text: '卢绯里昂的效果：弃手牌的卡尔塔西亚（库妸㽗②先不发动，留到冰剑龙出场时叫回卡尔塔西亚）', do: [chain(C.lubellion), pick(C.cartesia), 'pass', 'pass'] };
// 卢绯里昂融合出冰剑龙 镜翠幻种，到我方回合结束
const lubellionFusionToTurnEnd = [
  { text: '卢绯里昂＋除外状态的白之落胤融合召唤冰剑龙 镜翠幻种', do: [pick(C.mirrorjade), pick(C.lubellion), pick(C.albaz), place, position] },
  { text: '冰剑龙从额外卡组出场（任何卡离开额外卡组都会触发），库妸㽗②：把墓地的卡尔塔西亚特殊召唤', do: ['yes', pick(C.cartesia), 'pass', place, position] },
  { text: '结束阶段：除外的黑衣龙之艾克利西亚回到场上', do: ['pass', chain(C.blackEcclesia), place] },
  finish,
];

// 烙印融合线和阿卢绯尔线共用的几步（第二次融合的素材不同，各自写）
const fusionSummonsAlbion = { text: '发动烙印融合：用卡组的阿尔白斯之落胤和卡尔塔西亚融合召唤烙印龙阿尔比昂', do: [act(C.brandedFusion), place, 'pass', pick(C.albionBranded), pick(C.albazOrig), pick(C.cartesia), place, position] };
const granguignolSendsDevours = { text: '格兰吉尼奥尔①：从额外卡组把吞喰圣痕之龙送去墓地', do: ['yes', 'pass', pick(C.dragonDevours), 'pass'] };
const devoursSearchesVirtuous = { text: '结束阶段：墓地的吞喰圣痕之龙检索落胤与圣女', do: ['yes', 'pass', pick(C.virtuous)] };
const virtuousSendsTitaniklad = { text: '发动落胤与圣女：送灰烬龙 落尘劣种去墓地，破坏烙印龙阿尔比昂', do: [chain(C.virtuous), place, { option: 0 }, pick(C.titaniklad), pick(C.albionBranded), 'pass', 'pass'] };
const albionSetsRetribution = { text: '墓地的烙印龙阿尔比昂：从卡组把烙印断罪盖放', do: [chain(C.albionBranded), 'pass', pick(C.retribution), { option: 1 }, place] };

// 阿卢绯尔线的全部步骤（烙印开幕线拿到阿卢绯尔之后照走）
const aluberLine = [
  { text: '通常召唤阿卢绯尔（用掉这回合的召唤权）', do: [{ idle: 'summon', code: C.aluber }, place, 'pass'] },
  { text: '阿卢绯尔：从卡组把烙印融合加入手牌', do: ['yes', 'pass', pick(C.brandedFusion), 'pass'] },
  fusionSummonsAlbion,
  { text: '烙印龙阿尔比昂①：除外墓地的卡尔塔西亚和场上的阿卢绯尔，融合召唤赫焉龙 格兰吉尼奥尔', do: ['yes', 'pass', pick(C.granguignol), pick(C.cartesia), pick(C.aluber), place, position] },
  granguignolSendsDevours,
  endTurn,
  devoursSearchesVirtuous,
  virtuousSendsTitaniklad,
  { text: '墓地的灰烬龙：从卡组特殊召唤白之落胤', do: [chain(C.titaniklad), 'pass', pick(C.albaz), { option: 1 }, place, position] },
  albazCallsSaint,
  albionSetsRetribution,
  finish,
];

export const ROUTES = [
  {
    id: 'white-albaz',
    name: '基本展开｜白之落胤初动',
    source: SOURCE,
    verified: VERIFIED_62,
    needs: C.albaz,
    // 起手：白之落胤 + FILLER 四张
    hand: [C.albaz, ...FILLER],
    end: { monsters: [C.mirrorjade, C.quem, C.cartesia, C.blackEcclesia], spellTraps: [], hand: 4 },
    steps: [
      albazSendsAlbionAndSummons,
      albazCallsSaint,
      albazSaintSynchroEcclesia,
      ecclesiaCallsQuem,
      quemSendsCartesia,
      endTurn,
      endPhaseSaintCartesiaReturn,
      ...albionOpeningToLubellion,
      lubellionDiscardsCartesia,
      ...lubellionFusionToTurnEnd,
    ],
  },
  {
    id: 'branded-fusion',
    name: '基本展开｜烙印融合初动',
    source: SOURCE,
    verified: VERIFIED,
    needs: C.brandedFusion,
    // 起手：烙印融合 + FILLER
    hand: [C.brandedFusion, ...FILLER],
    end: { monsters: [C.granguignol, C.albaz, C.whiteSaint], spellTraps: [C.retribution], hand: 4 },
    steps: [
      fusionSummonsAlbion,
      { text: '烙印龙阿尔比昂①：用墓地的阿尔白斯之落胤和卡尔塔西亚融合召唤赫焉龙 格兰吉尼奥尔', do: ['yes', 'pass', pick(C.granguignol), pick(C.albazOrig), pick(C.cartesia), place, position] },
      granguignolSendsDevours,
      endTurn,
      devoursSearchesVirtuous,
      virtuousSendsTitaniklad,
      { text: '墓地的灰烬龙：从卡组特殊召唤白之落胤', do: [chain(C.titaniklad), 'pass', pick(C.albaz), { option: 1 }, place, position] },
      albazCallsSaint,
      albionSetsRetribution,
      finish,
    ],
  },
  {
    id: 'aluber',
    name: '基本展开｜阿卢绯尔初动',
    source: BILI_ROUTES,
    verified: VERIFIED,
    needs: C.aluber,
    // 起手：阿卢绯尔 + FILLER。阿卢绯尔检索烙印融合，之后和烙印融合线几乎一样，只是第二次融合用阿卢绯尔当素材
    hand: [C.aluber, ...FILLER],
    end: { monsters: [C.granguignol, C.albaz, C.whiteSaint], spellTraps: [C.retribution], hand: 4 },
    steps: aluberLine,
  },
  {
    id: 'white-saint',
    name: '基本展开｜白之圣女初动',
    source: simSource(1046371689),
    verified: VERIFIED_SIM,
    needs: C.whiteSaint,
    // 起手：白之圣女 + FILLER。模拟里那一手另有教导之圣女和封印的黄金柜（多盖一张落胤与圣女，3 个打断）；只拿白之圣女时去掉那几步，留下三英 + 卡尔塔西亚两个打断。
    // 取代 B站专栏路线图的旧版（黑衣龙之艾克利西亚叫库妸㽗，到我方回合结束 0 个打断）
    hand: [C.whiteSaint, ...FILLER],
    end: { monsters: [C.sword, C.cartesia], spellTraps: [], hand: 4 },
    steps: [
      { text: '通常召唤白之圣女', do: [{ idle: 'summon', code: C.whiteSaint }, place, 'pass'] },
      { text: '白之圣女②：解放自己，从卡组特殊召唤白之落胤（规则上算阿尔白斯之落胤）', do: [chain(C.whiteSaint), 'pass', pick(C.albaz), place, position] },
      { text: '白之落胤②：从卡组特殊召唤第二张白之圣女（第一张刚解放进了墓地）', do: ['yes', 'pass', pick(C.whiteSaint), place, position, 'pass'] },
      albazSaintSynchroSword,
      swordSearchesCartesia,
      { text: '墓地有白之落胤（规则上算阿尔白斯之落胤），手牌的卡尔塔西亚能自己特殊召唤；它在对手回合能用手牌、场上的怪兽融合召唤，再算一个打断', do: [act(C.cartesia), 'pass', place, position, 'pass'] },
      endTurn,
      finish,
    ],
  },
  {
    id: 'branded-fusion-aluber',
    name: '三卡展开｜烙印融合＋阿卢绯尔＋超融合',
    source: simSource(2607126297),
    verified: VERIFIED_SIM,
    needs: C.brandedFusion,
    // 起手：烙印融合 + 阿卢绯尔 + 超融合 + 铁兽鸟 墨丘利耶 + 抽牌小丑与封锁鸟。和烙印融合线不同：不融合烙印龙阿尔比昂再叫格兰吉尼奥尔（终场 0 个打断的怪兽），
    // 而是直接融合击铁龙 猎宝机装，让烙印断罪和墨丘利耶的条件（场上有以阿尔白斯之落胤为素材的融合怪兽）成立。
    // 模拟里那一手的墨丘利耶是黑衣龙 阿尔比昂回卡组底后抽到的（随洗牌变，抽到别的就少一个打断）；这里把墨丘利耶直接放进起手、去掉黑衣龙那一步，路线不依赖洗牌
    hand: [C.brandedFusion, C.aluber, C.superPoly, C.mercourier, C.lockBird],
    end: { monsters: [C.aluber, C.rindbrumm], spellTraps: [C.superPoly, C.retribution], hand: 2 },
    steps: [
      { text: '通常召唤阿卢绯尔', do: [{ idle: 'summon', code: C.aluber }, place, 'pass'] },
      { text: '阿卢绯尔：从卡组把烙印断罪加入手牌（烙印融合手里已经有了，这次拿终场用的陷阱）', do: ['yes', 'pass', pick(C.retribution), 'pass'] },
      { text: '发动烙印融合：用卡组的阿尔白斯之落胤和鸟兽族的软绵雀精融合召唤击铁龙 猎宝机装。它对手回合能无效一次融合、同调、超量、连接怪兽的效果，也是烙印断罪和墨丘利耶要的那只融合怪兽', do: [act(C.brandedFusion), place, 'pass', pick(C.rindbrumm), pick(C.fuwalos), pick(C.albazOrig), place, position, 'pass'] },
      { text: '盖放超融合：对手回合弃一张手牌发动，能拿对方场上的怪兽当素材', do: [{ idle: 'spell-set', code: C.superPoly }, place, 'pass'] },
      { text: '盖放烙印断罪：对方发动带特殊召唤的效果时，让击铁龙回额外卡组来无效它', do: [{ idle: 'spell-set', code: C.retribution }, place, 'pass'] },
      { text: '结束回合；铁兽鸟 墨丘利耶留在手里，场上有击铁龙时能从手牌无效对方一次怪兽效果', do: ['end-turn'] },
      finish,
    ],
  },
  {
    id: 'high-spirits-fuwalos',
    name: '两卡展开｜烙印之气炎＋软绵雀精',
    source: BILI_ROUTES,
    verified: VERIFIED_62,
    needs: C.highSpirits,
    // 起手：烙印之气炎 + 软绵雀精（路线图写「任意气炎能用的怪兽」）+ FILLER_TWO_CARD。气炎拿到白之落胤后，和白之落胤线一样
    hand: [C.highSpirits, C.fuwalos, ...FILLER_TWO_CARD],
    end: { monsters: [C.mirrorjade, C.quem, C.cartesia, C.blackEcclesia], spellTraps: [], hand: 3 },
    steps: [
      { text: '回合一开始发动烙印之气炎：给对方看软绵雀精，从额外卡组把同是鸟兽族的击铁龙 猎宝机装送去墓地，再弃软绵雀精检索白之落胤', do: [chain(C.highSpirits), place, 'pass', pick(C.fuwalos), pick(C.rindbrumm), 'yes', pick(C.albaz), 'pass'] },
      albazSendsAlbionAndSummons,
      albazCallsSaint,
      albazSaintSynchroEcclesia,
      ecclesiaCallsQuem,
      quemSendsCartesia,
      endTurn,
      endPhaseSaintCartesiaReturn,
      ...albionOpeningToLubellion,
      lubellionDiscardsCartesia,
      ...lubellionFusionToTurnEnd,
    ],
  },
  {
    id: 'high-spirits-shrouded',
    name: '两卡展开｜烙印之气炎＋黑衣龙 阿尔比昂',
    source: BILI_ROUTES,
    verified: VERIFIED_62,
    needs: C.highSpirits,
    // 起手：烙印之气炎 + 黑衣龙 阿尔比昂（路线图写「任意龙族」）+ FILLER_TWO_CARD。气炎送的是灰烬龙，结束阶段由它叫库妸㽗，黑衣龙之艾克利西亚就能改叫铁兽鸟
    hand: [C.highSpirits, C.shroudedAlbion, ...FILLER_TWO_CARD],
    end: { monsters: [C.mirrorjade, C.quem, C.cartesia, C.blackEcclesia, C.mercourier], spellTraps: [], hand: 3 },
    steps: [
      { text: '回合一开始发动烙印之气炎：给对方看黑衣龙 阿尔比昂，从额外卡组把同是龙族的灰烬龙 落尘劣种送去墓地，再弃黑衣龙 阿尔比昂检索白之落胤', do: [chain(C.highSpirits), place, 'pass', pick(C.shroudedAlbion), pick(C.titaniklad), 'yes', pick(C.albaz), 'pass'] },
      albazSendsAlbionAndSummons,
      albazCallsSaint,
      albazSaintSynchroEcclesia,
      { text: '黑衣龙之艾克利西亚除外自己，从卡组特殊召唤铁兽鸟 墨丘利耶（库妸㽗留给灰烬龙叫）', do: [act(C.blackEcclesia), 'pass', pick(C.mercourier), place, position, 'pass'] },
      endTurn,
      { text: '结束阶段：墓地的灰烬龙从卡组特殊召唤引导之圣女 库妸㽗', do: [chain(C.titaniklad), 'pass', pick(C.quem), { option: 1 }, place, position] },
      quemSendsCartesia,
      { text: '墓地的白之圣女和卡尔塔西亚各自回到手牌', do: [chain(C.whiteSaint), 'pass', 'pass', chain(C.cartesia), 'pass', 'pass'] },
      ...albionOpeningToLubellion,
      lubellionDiscardsCartesia,
      ...lubellionFusionToTurnEnd,
    ],
  },
  {
    id: 'high-spirits-albaz',
    name: '两卡展开｜烙印之气炎＋阿尔白斯之落胤',
    source: simSource(339283851),
    verified: VERIFIED_SIM,
    needs: C.highSpirits,
    // 起手：烙印之气炎 + 阿尔白斯之落胤 + FILLER_TWO_CARD（模拟里那一手还盖了一张超融合，4 个打断；这里不盖，和别的路线一样只算展开本身）。
    // 和另两条气炎线不同：给对方看的是阿尔白斯之落胤自己（龙族，送灰烬龙），中段同调三英的相剑师而不是黑衣龙之艾克利西亚
    hand: [C.highSpirits, C.albazOrig, ...FILLER_TWO_CARD],
    end: { monsters: [C.mirrorjade, C.quem, C.sword, C.cartesia], spellTraps: [], hand: 4 },
    steps: [
      { text: '回合一开始发动烙印之气炎：给对方看阿尔白斯之落胤，从额外卡组把同是龙族的灰烬龙 落尘劣种送去墓地（结束阶段靠它叫库妸㽗），再弃阿尔白斯之落胤检索白之落胤', do: [chain(C.highSpirits), place, 'pass', pick(C.albazOrig), pick(C.titaniklad), 'yes', pick(C.albaz), 'pass'] },
      albazSendsAlbionAndSummons,
      albazCallsSaint,
      albazSaintSynchroSword,
      swordSearchesCartesia,
      { text: '结束回合，进结束阶段（卡尔塔西亚先留在手里，结束阶段当开幕和卢绯里昂的弃牌）', do: ['end-turn'] },
      { text: '结束阶段：墓地的灰烬龙从卡组特殊召唤引导之圣女 库妸㽗', do: [chain(C.titaniklad), 'pass', pick(C.quem), { option: 1 }, place, position] },
      quemSendsCartesia,
      endPhaseSaintCartesiaReturn,
      { text: '墓地的烙印龙阿尔比昂：从卡组把烙印开幕加入手牌', do: ['yes', 'pass', pick(C.opening), { option: 0 }] },
      { text: '发动烙印开幕：弃一张卡尔塔西亚，从卡组守备表示叫出阿卢绯尔', do: [chain(C.opening), place, 'pass', pick(C.cartesia), pick(C.aluber), { option: 1 }, place, 'yes', 'pass'] },
      ...albionOpeningToLubellion.slice(2),
      { text: '卢绯里昂的效果：弃手牌的另一张卡尔塔西亚', do: [chain(C.lubellion), pick(C.cartesia), 'pass', 'pass'] },
      lubellionFusionToTurnEnd[0],
      lubellionFusionToTurnEnd[1],
      finish,
    ],
  },
  {
    id: 'nadir-servant',
    name: '基本展开｜天底的使徒初动',
    source: MAS_ROUTES,
    verified: VERIFIED_62,
    needs: C.nadir,
    // 起手：天底的使徒 + FILLER（出处第 06 条）。天底发动后这回合不能从额外卡组特殊召唤，所以不做融合，靠墓地的融合怪兽在结束阶段铺场；要投入教导之圣女
    hand: [C.nadir, ...FILLER],
    end: { monsters: [C.albaz, C.quem, C.cartesia], spellTraps: [C.virtuous, C.retribution], hand: 4 },
    steps: [
      { text: '发动天底的使徒：从额外卡组把灰烬龙 落尘劣种送去墓地，从卡组检索白之落胤（这回合不能再从额外卡组特殊召唤）', do: [act(C.nadir), place, 'pass', pick(C.titaniklad), pick(C.albaz), 'pass'] },
      { text: '手牌的白之落胤发动①：从额外卡组把吞喰圣痕之龙送去墓地，自己特殊召唤', do: [act(C.albaz), pick(C.dragonDevours), 'pass', place, position] },
      { text: '白之落胤②：从卡组特殊召唤教导之圣女 艾克利西亚', do: ['yes', 'pass', pick(C.dogmatika), place, position] },
      { text: '教导之圣女②：从卡组把落胤与圣女（规则上也算教导卡）加入手牌', do: ['yes', 'pass', pick(C.virtuous), 'pass'] },
      { text: '盖放落胤与圣女，留到对手回合用', do: [{ idle: 'spell-set', code: C.virtuous }, place, 'pass'] },
      endTurn,
      { text: '结束阶段：墓地的吞喰圣痕之龙检索第二张落胤与圣女（起手里本来就有一张时卡组里已经没有了，手里那张够下一步用，改拿一张用不上的，如铁兽守宝团 炎工之姬特）', do: [chain(C.dragonDevours), 'pass', pickFirst([C.virtuous, C.kitt, C.mercourier]), 'pass'] },
      { text: '墓地的灰烬龙：从卡组特殊召唤引导之圣女 库妸㽗', do: [chain(C.titaniklad), 'pass', pick(C.quem), { option: 1 }, place, position] },
      { text: '库妸㽗①：从卡组把赫之圣女 卡尔塔西亚送去墓地', do: ['yes', 'pass', pick(C.cartesia)] },
      { text: '从手牌发动落胤与圣女：从额外卡组把烙印龙阿尔比昂送去墓地，破坏场上的教导之圣女腾出格子', do: [chain(C.virtuous), place, { option: 0 }, pick(C.albionBranded), pick(C.dogmatika), 'pass'] },
      { text: '落胤与圣女把烙印龙阿尔比昂从额外卡组送去墓地（任何卡离开额外卡组都会触发），库妸㽗②：把墓地的卡尔塔西亚特殊召唤', do: ['yes', pick(C.cartesia), 'pass', place, position] },
      { text: '墓地的烙印龙阿尔比昂：从卡组把烙印断罪盖放', do: ['pass', 'yes', 'pass', pick(C.retribution), { option: 1 }, place] },
      finish,
    ],
  },
  {
    id: 'high-spirits-any',
    name: '两卡展开｜烙印之气炎＋任意一只怪兽',
    source: simSource(2499966514),
    verified: VERIFIED_62,
    needs: C.highSpirits,
    // 起手：烙印之气炎 + 教导之圣女 艾克利西亚（给对方看的那只；模拟里那一手给对方看的是卡尔塔西亚，龙族、魔法师族、炎工之姬特都行，见 HIGH_SPIRITS_REVEAL）+ FILLER_TWO_CARD。
    // 和另三条气炎线不同：送去墓地的融合怪兽这条线只用来满足「这回合有融合怪兽进墓地」（白之圣女结束阶段回手），不用它自己的效果（灰烬龙、吞喰圣痕之龙不再叫库妸㽗、检索），所以给对方看的怪兽不挑；卡尔塔西亚在主阶段就特召上场，结束阶段只靠阿尔比昂接开幕。
    // 模拟那一手另有一张卡尔塔西亚留在手里当开幕的弃牌；这里开幕弃刚回手的白之圣女，卢绯里昂在结束阶段弃手里剩下的一张（DISCARD_ANY），不依赖那张
    hand: [C.highSpirits, C.dogmatika, ...FILLER_TWO_CARD],
    end: { monsters: [C.mirrorjade, C.sword, C.cartesia], spellTraps: [], hand: 2 },
    steps: [
      { text: '回合一开始发动烙印之气炎：给对方看手里一只用不上的怪兽（这里是教导之圣女），从额外卡组把和它对得上的融合怪兽送去墓地，再弃掉给对方看的那只检索白之落胤。这条线之后只用到「这回合有融合怪兽进了墓地」（结束阶段白之圣女靠它回手），送的是哪一只都行，所以给对方看的怪兽也不挑', do: [chain(C.highSpirits), place, 'pass', pickFirst(HIGH_SPIRITS_REVEAL), pickFirst(HIGH_SPIRITS_SENT), 'yes', pick(C.albaz), 'pass'] },
      albazSendsAlbionAndSummons,
      albazCallsSaint,
      albazSaintSynchroSword,
      swordSearchesCartesia,
      { text: '墓地有白之落胤（规则上算阿尔白斯之落胤），手牌的卡尔塔西亚能自己特殊召唤；现在就叫上场，对手回合它能融合召唤，算一个打断', do: [act(C.cartesia), 'pass', place, position, 'pass'] },
      endTurn,
      { text: '结束阶段：这回合有融合怪兽进了墓地（气炎送的那只），墓地的白之圣女回到手牌，给下一步开幕当弃牌', do: [chain(C.whiteSaint), 'pass', 'pass'] },
      ...albionOpeningToLubellion,
      { text: '卢绯里昂的效果：弃一张手牌（这里是封印的黄金柜；已经到结束阶段，手里剩下的牌这回合都用不上了，先弃最没用的），接着融合', do: ['yes', pickFirst(DISCARD_ANY), 'pass'] },
      lubellionFusionToTurnEnd[0],
      finish,
    ],
  },
  {
    id: 'opening-aluber',
    name: '基本展开｜烙印开幕初动',
    source: simSource(2763220987),
    verified: VERIFIED_62,
    needs: C.opening,
    // 起手：烙印开幕 + FILLER。模拟里那一手开幕弃墨丘利耶、把阿卢绯尔加入手牌后通常召唤，阿卢绯尔检索烙印融合；之后那一手融合击铁龙（要手里的阿尔白斯之落胤），
    // 这里改走阿卢绯尔线（融合素材都从卡组拿，不挑手牌），终场同阿卢绯尔线。开幕弃的是手里展开用不上的一张（DISCARD_SPARE）
    hand: [C.opening, ...FILLER],
    end: { monsters: [C.granguignol, C.albaz, C.whiteSaint], spellTraps: [C.retribution], hand: 3 },
    steps: [
      { text: '回合一开始发动烙印开幕：弃一张用不上的手牌（这里是封印的黄金柜），从卡组把阿卢绯尔加入手牌（也能直接守备特召；加入手牌的话，下面每一步和阿卢绯尔初动完全一样，记一条线就够）', do: [chain(C.opening), place, 'pass', pickFirst(DISCARD_SPARE), pick(C.aluber), { option: 0 }, 'pass'] },
      ...aluberLine.slice(0, 7),
      { text: '发动落胤与圣女：送灰烬龙 落尘劣种去墓地，破坏烙印龙阿尔比昂（墓地的烙印开幕这时也能发动，这条线不用它，选不发动）', do: [chain(C.virtuous), place, { option: 0 }, pick(C.titaniklad), pick(C.albionBranded), 'pass', 'no', 'pass'] },
      ...aluberLine.slice(8),
    ],
  },
  {
    id: 'cartesia-albaz',
    name: '两卡展开｜卡尔塔西亚＋阿尔白斯之落胤',
    source: simSource(3544632475),
    verified: VERIFIED_62,
    needs: C.cartesia,
    // 起手：赫之圣女 卡尔塔西亚 + 阿尔白斯之落胤 + FILLER_TWO_CARD。模拟里那一手（另有炎工之姬特、第二张卡尔塔西亚）也是先通常召唤卡尔塔西亚、马上发动它的融合效果；
    // 这里只用这两张：融合出烙印龙阿尔比昂，再用阿尔比昂的效果融合出冰剑龙 镜翠幻种，终场冰剑龙一个打断。阿尔白斯之落胤单独展不开（见起手速查），手里有卡尔塔西亚时走这条
    hand: [C.cartesia, C.albazOrig, ...FILLER_TWO_CARD],
    end: { monsters: [C.mirrorjade], spellTraps: [], hand: 3 },
    steps: [
      { text: '通常召唤赫之圣女 卡尔塔西亚（用掉这回合的召唤权）', do: [{ idle: 'summon', code: C.cartesia }, place, 'pass'] },
      { text: '发动场上卡尔塔西亚的融合效果（主要阶段能用，召唤后的连锁窗口里就能发动）：用手牌的阿尔白斯之落胤和场上的自己融合召唤烙印龙阿尔比昂。阿尔白斯之落胤自己召唤只能拿对方场上的怪兽当素材，先攻时用不上，要靠卡尔塔西亚把它从手牌拿去融合', do: [chain(C.cartesia), 'pass', pick(C.albionBranded), pick(C.albazOrig), pick(C.cartesia), place, position] },
      { text: '烙印龙阿尔比昂①（融合召唤成功时）：除外场上的自己和墓地的阿尔白斯之落胤，融合召唤冰剑龙 镜翠幻种。阿尔比昂留在场上对手回合没有打断，换成冰剑龙就有一个', do: ['yes', 'pass', pick(C.mirrorjade), pick(C.albionBranded), pick(C.albazOrig), place, position, 'pass'] },
      endTurn,
      finish,
    ],
  },
];
