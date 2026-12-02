# 设计：路线动画

从 [DESIGN.md](../../DESIGN.md) 拆出来的一篇；总原则和别的篇见那里。

## 路线动画

`GET /route-anim` 的页面（`src/anim-page.js`）放在插件页的 SDK `SandboxedFrame` 里：网页工作区的 CSP（`script-src 'self' blob: <hash>`）不许插件页自己跑内联脚本，而 SandboxedFrame 的 `data:text/html` 地址会交给网关的 guest 外壳页（opaque origin，允许内联脚本）。页面是三层：外壳页（`<hyperframes-player interactive disable-click-to-play muted>`，CSP 头，和插件页的消息）、合成页（作为播放器的 `srcdoc`：内联的 HyperFrames 运行时 + 轨道表引擎 + 舞台标记）、卡图（CSS 类里的 data: 地址，每个密码一份；没有图的卡画卡名牌）。

- **动作来自引擎**：每步的卡片移动取自 `steps[].moves`（起点区 → 终点区，按发生顺序；deck / extra 是堆，从那里出来的卡在堆的位置现身，进去的卡飞到堆里消失），不从 diff 推断；`summon` 是 fusion / synchro / xyz / link / ritual 时，`material` 标了的素材在舞台中间（额外怪兽区那一排的正中）聚拢，特效（融合是三层菱形，同调等是一圈星，星数 = 怪兽的真实等级 / 阶级 / 连接数），召唤的怪兽从额外卡组飞来落进格子，素材再去它们的去处；`activated` 的卡先亮一下并标连锁号（按 activated 的顺序），这一步才出现的卡在移动完了再亮；守备表示的怪兽横放（转 90 度），里侧的盖着卡背；最后一步结束后打断的卡亮一圈。
- **作用标签**：每张卡在每个位置结束时带它此刻的作用标签（中场取 `roles`，手牌取 `handRoles` / `startHandRoles`，墓地和除外不带），1–2 个照术语表着色的小块，放在卡面的下沿（卡的子元素，卡飞到哪跟到哪，不跟着守备横放转，不压卡名）；作用变了或换了区，旧的在这一步开始时收起，新的在这一步的动作都完了时出现，所以播放中不会有标签停在旧位置；终场不另画「打断」横幅，「打断」只在作用标签里出现一次。颜色由 `buildRouteAnim` 的 `roleTerms`（卡组数据的术语表）给。`test/anim-plan.test.js` 查每个结束帧的标签和 `roles` / `handRoles` 一致、整条时间轴上看得见的标签都长在看得见的卡上；verify-yugioh 的每张路线截图向动画框要 `yg-rects`，量每块标签是不是贴在自己的卡上（`.json` 的 `stage`）。每个位置结束时所有卡的位置、层级、转角、暗化和快照一致（`planRoute` 对不上就抛错；`test/anim-plan.test.js` 用 `frameAt` 把每条路线每个结束帧和快照逐张对照）。
- **特效不盖字**：光环、冲击波、拖尾、闪光都在卡、卡名和区域标签的下面（层级低）；横幅和发动牌只在舞台最上面的专用条里（`NOTICE`，不放任何区；`test/anim-stage.test.js` 查它和每个区的卡、卡名、标签、含额外怪兽区都不相交）；卡名 15 px、最多三行，在卡下面。守备横放的卡缩放到横着的宽度比一格间距窄 16 px，不碰相邻格的框。融合 / 同调的素材在额外怪兽区那一排的正中聚拢。
- **时间轴**：`planRoute` 记一张轨道表（每个元素的每个属性一串 `[起, 止, 起值, 止值, 缓动]`，同一属性的段不许重叠），`anim-engine.js` 在 seek(t) 时算值写样式；不用 gsap（GreenSock 标准许可，不是开源许可）。
- **位置和时间点**：位置 0 = 起手（5 张手牌从卡组抽出），1..N = 第几步；每段末尾留 0.85 s 让特效收完，`ends[k]` 是段末前 0.05 s（卡停稳、特效收完）。下一步 = 从 `ends[k]` 播到 `ends[k+1]`；跳 = seek 到 `ends[k]`。
- **不联网**：运行时内联（含 `__hyperframes=`，播放器据此不去 CDN 注入）；外壳页头上有 CSP（`default-src 'none'`，脚本、样式只许内联，图片、字体只许 data:，`connect-src 'none'`），任何回退的外网请求都会被浏览器拦成明显的失败；服务不下载任何东西。验证：`test/anim-page.test.js` 查页面里没有请求来源，plugin-smoke 记下动画框里每个请求，不许有非本地的。网页工作区自己加载时会向 Google Fonts 要一个字体（不是插件的，插件去不掉）。
- **消息**（插件页 ↔ 外壳页，协议写在 `anim-page.js` 头部）：插件页发 `seek` / `playRange` / `pause`，插件页还发 `keys { space }`（在 `yg-ready` 时和切开关时发，告诉框空格要不要转；外壳页再转给合成页），框发 `yg-ready` / `yg-time` / `yg-ended`、卡的悬停 / 点击（带框里的矩形）、左右键，以及空格（只有收到过 `keys { space: true }` 才转并拦下默认动作，关着时框里的空格和以前一样）。插件页只收 `event.source === frame.contentWindow` 的消息。
- **第三方文件**：`vendor/hyperframes/`，版本、md5、许可证见 NOTICE.md；换版本是原样换文件。
- 已知的限制：手机宽（390 px）动画整体缩到约一半，卡下的名字很小，靠点一下弹窗看字；Xyz 素材（overlay）和场地区（魔陷区第 5 格）动画还不支持，遇到会抛错（现有卡组没有）。
