'use strict';

/* ============================================================
   学习中心：教材数据（章节 + 随堂测验）
   内容对应本项目真实代码与 REA上手手册.md，答案均为 0 基索引
   ============================================================ */
const LESSONS = [
  {
    id: 1, title: '「破解」到底在破解什么', tag: '逆向入门',
    lead: '本项目的「破解」指静态看懂程序结构，再用自己的代码复刻一遍。不修改游戏文件，不绕过正版验证。',
    points: [
      ['REA 是什么', 'REA（Reverse Engineer Anything）让 AI「读」程序内部结构：列 PE 资源、列函数清单、反编译伪代码、按字节特征搜索、看调用关系。装上它，游戏本身一点变化都没有。'],
      ['静态只读是底线', '只做只读分析：不修改原版 exe、不绕过正版 / DLC 验证、不上传破解补丁、不联机作弊。游戏本体走正版渠道。'],
      ['学习路径', '先用静态分析理解「数据怎么存、逻辑怎么算」，再用纯前端代码从零复刻一份可玩实现——验证自己看懂原理的最好方式，就是亲手把它写一遍。'],
      ['证据链', '每一步分析都保留 SHA-256、文件偏移、函数地址等可复现证据；结论必须能追溯到具体字节或命令，而不是靠猜。'],
    ],
    codeLabel: '命令示例 · REA 6.7.0',
    code: [
      'npx -y rea-agents@latest doctor --json',
      'npx -y rea-agents@latest inspect-pe-resources "目标.exe" --json',
    ].join('\n'),
    quiz: [
      { q: 'REA 的主要用途是什么？', opts: ['给游戏打无限阳光补丁', '静态读取程序结构并给出可复现证据', '绕过正版验证', '加速游戏运行'], a: 1, why: 'REA 是静态分析工具，不修改游戏文件，也不改变游戏行为。' },
      { q: '下面哪项属于本项目允许做的事？', opts: ['上传破解补丁', '绕过 DLC 验证', '联机作弊', '只读分析 PE 资源结构'], a: 3, why: '合规边界里明确：可以做静态读结构与逆向思路学习。' },
      { q: '为什么最后要自己写一份网页复刻？', opts: ['为了使用原版素材', '为了把看懂的原理用可执行代码验证一遍', '为了替换正版游戏', '为了联网对战'], a: 1, why: '复刻是学习成果的验证，且全部代码与美术为原创手写。' },
      { q: '本项目对原版 exe 的态度是？', opts: ['打补丁改它', '只读分析、原封不动', '重打包发布', '提取里面的素材'], a: 1, why: '合规边界：静态只读是底线，不修改原版文件，素材也不提取。' },
      { q: '「证据链」要求每个结论都能追溯到？', opts: ['网上别人的帖子里', '具体字节或命令（如 SHA-256、文件偏移）', '游戏策划的访谈', '直觉和经验'], a: 1, why: '结论必须可复现：保留 SHA-256、文件偏移、函数地址等证据。' },
      { q: '复刻版项目里的代码与美术来自哪里？', opts: ['原版游戏反编译产物', 'GitHub 开源项目', '全部原创手写、程序化生成', '购买的正版 SDK'], a: 2, why: '看懂原理后从零复刻，代码与美术均为原创，不碰原版资源。' },
    ],
  },
  {
    id: 2, title: 'PE 文件与资源层', tag: '文件结构',
    lead: 'Windows 可执行文件（PE）可以粗略分成「资源层」和「代码区」：前者是壳，后者才是游戏逻辑。',
    points: [
      ['两层结构', '图标、版本信息、清单、菜单在资源目录；阳光怎么涨、僵尸怎么刷在代码段。资源层轻量可读，代码层通常需要 Ghidra + JDK 反编译。'],
      ['不用 Ghidra 也能读的那一层', 'inspect-pe-resources 直接解析资源目录，返回格式、架构、SHA-256、每类资源的条目数、图标尺寸以及每项的文件偏移。'],
      ['notepad.exe 演示结论', '对 364,544 字节的 notepad.exe 得到：PE32+ / x86_64、1 个根目录 + 30 个子目录、69 个目录条目 / 31 个资源条目、4 组共 22 个图标（16×16 到 48×48），语言 ID 全为 1033。'],
      ['文件偏移 ≠ 加载地址', '文件偏移是字节在磁盘文件里的位置，加载地址是进程内存里的虚拟地址。分析时要靠 address-to-file-offset 互相换算，再谈「某个函数在哪」。'],
    ],
    codeLabel: '代码层命令 · 需 Ghidra 之后可用',
    code: [
      'npx -y rea-agents@latest analyze "目标.exe" --provider ghidra --json',
      'npx -y rea-agents@latest decompile "目标.exe" 0x1001234 --provider ghidra --json',
      'npx -y rea-agents@latest address-to-file-offset "目标.exe" 0x1001234 --provider ghidra --json',
    ].join('\n'),
    quiz: [
      { q: 'inspect-pe-resources 能直接读到什么？', opts: ['阳光增减的机器码', 'PE 资源目录、图标、版本与文件偏移', '僵尸生成函数伪代码', '存档数据库的明文'], a: 1, why: '它只读资源层；游戏逻辑在代码区，属于下一步。' },
      { q: 'notepad.exe 演示里，语言 ID 1033 表示？', opts: ['简体中文', '日语', '美式英语', '繁体中文'], a: 2, why: '手册记录：全部资源条目的语言均为 1033（美式英语）。' },
      { q: '想把「加载地址 0x1001234」换成文件内字节位置，用哪条命令？', opts: ['inspect-pe-resources', 'search --kind strings', 'address-to-file-offset', 'decompile'], a: 2, why: 'address-to-file-offset 专做加载地址 ↔ 文件偏移换算。' },
      { q: 'notepad.exe 演示得到的架构是？', opts: ['PE32 / x86', 'PE32+ / x86_64', 'ARM64', 'MS-DOS 实模式'], a: 1, why: '手册记录：364,544 字节的 notepad.exe 为 PE32+ / x86_64。' },
      { q: 'notepad.exe 演示里图标的情况是？', opts: ['没有图标', '1 个 256×256 图标', '4 组共 22 个，16×16 到 48×48', '图标无法读取'], a: 2, why: '资源层分析返回：4 组共 22 个图标，尺寸从 16×16 到 48×48。' },
      { q: '为什么读游戏逻辑通常比读资源层更费劲？', opts: ['逻辑被加密了', '资源层是明文结构，代码层需 Ghidra 反编译成伪代码', '代码层文件太大读不了', '逻辑不在 exe 里'], a: 1, why: '资源目录轻量可读；代码段是机器码，需要反编译工具辅助。' },
    ],
  },
  {
    id: 3, title: '从常量到数值表', tag: '配置驱动',
    lead: '逆向里找到的数值，复刻时集中放进 js/config.js；代码只读表，不把常量写死在逻辑里。',
    points: [
      ['四张表', 'CFG 存画布尺寸、格子、阳光节奏与伤害基数；PLANTS / ZOMBIES 存单位数值；LEVELS 存每关的 waves / per / types / unlock；SURVIVAL 存无尽模式成长曲线。'],
      ['数据驱动', '实体类只读 def.cost / def.hp / def.interval / def.dmg。加一种植物只需：在 PLANTS 加一条数据、在 sprites.js 的 drawPlant 加一个绘制分支、再放进 PLANT_ORDER。'],
      ['改数值立刻生效', '改 cost / hp / interval，或 CFG 的 START_SUN / SKY_SUN_INTERVAL / PREP_TIME，刷新页面即生效。浏览器没变化时，把 index.html 里的 ?v=17 改大强制刷新缓存。'],
      ['解锁表也是数据', 'LEVELS 每关带 unlock 字段；通关时 Progress.completeLevel 推进 maxLevel，并按 unlock 解锁对应植物。'],
    ],
    codeLabel: 'js/config.js 摘录',
    code: [
      'peashooter: { name: "豌豆射手", cost: 100, hp: 300, cd: 6,',
      '  kind: "shooter", interval: 1.4, dmg: CFG.PEA_DMG, shots: 1 }',
      'CFG: { START_SUN: 75, SKY_SUN_INTERVAL: 9.5, PREP_TIME: 16, WAVE_GAP: 5 }',
    ].join('\n'),
    quiz: [
      { q: 'CFG.PEA_DMG 的值是多少？', opts: ['25', '20', '100', '1800'], a: 0, why: 'config.js 中 PEA_DMG: 25，即一颗豌豆 25 伤害。' },
      { q: '想让天上掉阳光更频繁，应该改哪个？', opts: ['PLANTS.sunflower.interval', 'CFG.SKY_SUN_INTERVAL', 'CFG.ZOMBIE_DPS', 'LEVELS[0].per'], a: 1, why: 'SKY_SUN_INTERVAL 是天空阳光的生成间隔（默认 9.5 秒）。' },
      { q: '加一种新植物，哪一步不是必需的？', opts: ['在 PLANTS 加数据', '在 drawPlant 加绘制分支', '加入 PLANT_ORDER 才会出现在卡片栏', '修改 localStorage 的存档键'], a: 3, why: '存档结构无需改动，前三项才是新增植物的标准流程。' },
      { q: '向日葵的生产节奏是？', opts: ['每 9.5 秒产 25 阳光', '每 13 秒产 25 阳光', '每 13 秒产 50 阳光', '一次性产 75 阳光'], a: 1, why: 'PLANTS.sunflower：cost 50、interval 13、sun 25——每 13 秒 25 阳光。' },
      { q: '土豆地雷的种植花费和上膛时间是？', opts: ['25 阳光 / 15 秒', '50 阳光 / 6 秒', '150 阳光 / 40 秒', '125 阳光 / 25 秒'], a: 0, why: 'potatomine：cost 25、arm 15；1800 伤害一次炸死普通僵尸绰绰有余。' },
      { q: '双发射手和豌豆射手的区别在哪个字段？', opts: ['dmg 翻倍', 'interval 减半', 'shots: 2（gap 0.16 连发）', 'cost 更便宜'], a: 2, why: '两者 interval、dmg 相同，repeater 多了 shots: 2 与 gap: 0.16。' },
    ],
  },
  {
    id: 4, title: '主循环与状态机', tag: '运行时',
    lead: '一局游戏本质上是「每帧算一小步、再画一遍」，外加两层状态机控制什么时候算什么。',
    points: [
      ['rAF 驱动', 'main.js 用 requestAnimationFrame(frame) 循环：算 dt → Game.update(dt, t) → Game.render(ctx, t) → UI.updateHud(dt)。'],
      ['dt 必须封顶', 'dt = Math.min(0.05, (now - last) / 1000)。切标签页回来时时间差可能是几秒，不封顶会让僵尸一帧穿过整片草坪。'],
      ['两层状态', 'Game.state 管大局：title / playing / paused / clear / over；Game.phase 管关内节奏：prep（准备）→ wave（刷怪）→ gap（波间）。'],
      ['异常不能杀死循环', '每帧包在 try/catch 里，出错只在画布上提示 6 秒，下一帧继续；画布上下文丢失后重建背景缓存 _bgCache。'],
    ],
    codeLabel: 'js/main.js 主循环（简化）',
    code: [
      'function frame(now) {',
      '  const dt = Math.min(0.05, (now - last) / 1000);',
      '  last = now;',
      '  Game.update(dt, now / 1000);',
      '  Game.render(ctx, now / 1000);',
      '  requestAnimationFrame(frame);',
      '}',
    ].join('\n'),
    quiz: [
      { q: '为什么 dt 要写成 Math.min(0.05, …)？', opts: ['让僵尸更快', '防止切回页面时一次更新跨过数秒', '提高帧率', '减少内存占用'], a: 1, why: '封顶是常见的时间步保护，避免巨大 dt 破坏碰撞与移动。' },
      { q: '关内刷怪阶段对应哪个 phase？', opts: ['prep', 'gap', 'wave', 'paused'], a: 2, why: 'phase 只有 prep / wave / gap；paused 属于 Game.state。' },
      { q: '某一帧渲染抛异常会发生什么？', opts: ['自动重开本关', '整个游戏停止', '浏览器崩溃', '记录并提示后下一帧继续'], a: 3, why: 'try/catch 保证任何一帧出错都不杀死循环。' },
      { q: '主循环每一帧的执行顺序是？', opts: ['render → update → 算 dt', '算 dt → update → render → updateHud', 'updateHud → update → render', '只执行 update 和 render'], a: 1, why: 'frame 里先算 dt，再 Game.update、Game.render，最后 UI.updateHud。' },
      { q: 'prep、wave、gap 属于哪一层状态？', opts: ['Game.state', 'Game.phase', 'Progress.data', 'SFX 通道'], a: 1, why: '它们是关内节奏的 phase；Game.state 管的是 title / playing / paused 等大局。' },
      { q: '画布上下文丢失（如切换显卡）后会怎样？', opts: ['游戏永久黑屏', '自动重开当前关卡', '重建背景缓存 _bgCache 后继续', '切换到 DOM 渲染'], a: 2, why: '异常恢复策略的一部分：重建 _bgCache，下一帧继续。' },
    ],
  },
  {
    id: 5, title: '波次调度算法', tag: '关卡节奏',
    lead: '「一大波僵尸正在接近」不是随口一句台词，而是几个常量和一段队列逻辑算出来的。',
    points: [
      ['准备与波间', '开局 PREP_TIME = 16 秒用来种向日葵攒阳光；一波清空后 phase 变 gap，等 CFG.WAVE_GAP = 5 秒再开下一波。'],
      ['刷怪队列', 'beginWave 按关卡的 types / per 生成 spawnQueue，洗牌打乱顺序，但把队首（旗帜僵尸）留在最前，用来标示一波开始。'],
      ['间隔带随机', 'spawnInterval = SPAWN_BASE × (大波 ? 0.55 : 1) × (0.8 + random × 0.45)：普通约 2.9~4.5 秒一只，大波约 1.6~2.5 秒。'],
      ['大波与结算', '冒险模式最后一波、生存模式每 5 波是大波（数量 ×1.5）；当 spawnQueue 空且场上僵尸全灭，最后一波触发 levelClear，否则进入 gap。'],
    ],
    codeLabel: 'js/game.js 摘录',
    code: [
      'spawnInterval() {',
      '  const base = CFG.SPAWN_BASE * (this.bigWave ? 0.55 : 1);',
      '  return base * (0.8 + Math.random() * 0.45);',
      '}',
      'isBigWave(wave) {',
      '  if (this.mode === "survival") return wave % SURVIVAL.bigWaveEvery === 0;',
      '  return this.level.waves >= 2 && wave === this.level.waves;',
      '}',
    ].join('\n'),
    quiz: [
      { q: '冒险模式里「一大波僵尸」出现在？', opts: ['每一波', '第一波', '最后一波（关卡至少 2 波）', '随机某一波'], a: 2, why: 'isBigWave 在冒险模式下判定 wave === level.waves。' },
      { q: '大波时刷怪间隔约为普通的？', opts: ['0.55 倍', '1.5 倍', '2 倍', '完全不变'], a: 0, why: 'SPAWN_BASE 在大波时乘 0.55，出怪更密集。' },
      { q: '一波结束进入下一波的条件是？', opts: ['计时到 16 秒', '队列空且场上僵尸全灭，再等 5 秒', '阳光够 100', '玩家点「下一波」'], a: 1, why: '清空后 phase = gap，phaseTimer = CFG.WAVE_GAP。' },
      { q: '刷怪基础间隔 SPAWN_BASE 是多少秒？', opts: ['1.6', '2.9', '3.6', '5'], a: 2, why: 'CFG.SPAWN_BASE = 3.6，普通波经随机抖动后约 2.9~4.5 秒一只。' },
      { q: '洗牌后的刷怪队列，谁被留在队首？', opts: ['路障僵尸', '铁桶僵尸', '橄榄球僵尸', '旗帜僵尸'], a: 3, why: '旗帜僵尸专门用来标示一波开始，所以洗牌后固定留在最前。' },
      { q: '生存模式的大波按什么规则触发？', opts: ['第 1 波', '每 5 波一次，数量 ×1.5', '每 10 波一次', '阳光足够时'], a: 1, why: 'isBigWave 里 survival 分支：wave % SURVIVAL.bigWaveEvery === 0，数量 ×1.5。' },
    ],
  },
  {
    id: 6, title: '程序化美术与合成音效', tag: '零素材',
    lead: '全部画面和声音由代码实时生成，项目里没有任何提取自原版的图片或音频文件。',
    points: [
      ['Canvas 画一切', 'js/sprites.js 用路径、圆弧、渐变程序化画出所有植物、僵尸、阳光、小推车与草坪；assets 目录是空的。'],
      ['一套绘制两处复用', 'UI 的 drawPlantIcon 先把原点移到「地面中心」再按图标高度缩放，造一个假的 plant 对象传给 drawPlant，于是卡片、卡槽、选卡池共用同一份美术代码。'],
      ['音效也是算出来的', 'js/audio.js 用 WebAudio 振荡器合成点击、种植、射击、爆炸等音效，没有音频文件；首次 pointerdown / keydown 时 SFX.resume() 解锁音频上下文。'],
      ['为什么这样做', '版权上不碰原版素材；工程上改配色 / 尺寸立刻全局生效；教学上绘制逻辑本身就是一份图形学入门材料。'],
    ],
    codeLabel: 'js/ui.js 的 drawPlantIcon（简化）',
    code: [
      'ctx.translate(w / 2, h * 0.95);',
      'ctx.scale(scale, scale);',
      'drawPlant(ctx, { type, x: 0, y: 0, hp: def.hp, '
        + 'armed: true, armProgress: 1 }, 0.8);',
    ].join('\n'),
    quiz: [
      { q: '本项目植物图片的来源是？', opts: ['原版游戏素材包', '网络图片', 'Canvas 程序化绘制', 'SVG 图标库'], a: 2, why: 'README 明确：全部美术资源由代码实时绘制，不依赖外部图片。' },
      { q: 'drawPlantIcon 为什么要先 translate 再 scale？', opts: ['提高帧率', '把原点挪到地面中心，避免缩放后画到画布外', '改变配色', '生成阴影'], a: 1, why: '先定地面中心再缩放，植物才会被稳稳撑满图标画布。' },
      { q: '浏览器为什么要求首次交互后再播声音？', opts: ['音效文件太大', 'Canvas 限制', '自动播放策略要求用户手势解锁 AudioContext', '为了节省流量'], a: 2, why: '这是浏览器自动播放策略，所以 boot 里监听首次 pointerdown / keydown。' },
      { q: '本项目 assets 目录里有什么？', opts: ['僵尸图片', '背景音乐', '字体文件', '空的——素材全部程序化生成'], a: 3, why: 'README 明确 assets 目录为空，画面与声音都由代码实时生成。' },
      { q: '音效是怎么做出来的？', opts: ['录制的真人配音', 'WebAudio 振荡器实时合成', '从原版游戏提取', '第三方音效库'], a: 1, why: 'audio.js 用振荡器合成点击、种植、射击、爆炸等声音，没有任何音频文件。' },
      { q: '卡片栏、卡槽、选卡池共用同一份美术代码，靠的是？', opts: ['每处各画一份', 'drawPlantIcon 构造假 plant 对象转调 drawPlant', '截图缓存', 'CSS 精灵图'], a: 1, why: '一套绘制两处复用：图标与游戏内画面永远一致，改一处全局生效。' },
    ],
  },
  {
    id: 7, title: '碰撞与伤害结算', tag: '数值手感',
    lead: '把数值摆出来算一遍，就能明白「前排坚果 + 后排输出」为什么是万能套路。',
    points: [
      ['输出是可算的', '豌豆射手 interval 1.4 秒、dmg 25，理论 DPS ≈ 17.9；普通僵尸 200 血，单株约需 8 颗豌豆、约 11.2 秒。'],
      ['肉盾也是可算的', '僵尸啃食 dps = 100，坚果墙 4000 血能扛 40 秒，高坚果 8000 血能扛 80 秒——这就是前排拖时间的数值依据。'],
      ['状态挂在实体上', '寒冰豌豆命中后设 hit.slowTimer = 3.5，Zombie.update 里 spd = speed × (slowTimer > 0 ? 0.5 : 1)；啃食伤害按 target.damage(dps × dt) 逐帧结算。'],
      ['最后一道保险', '僵尸越过 CFG.LOSE_X = 82 时，该行小推车未用过就触发推车（MOWER_SPEED 420）清行；已用过则 lose。每行只能用一次。'],
    ],
    codeLabel: 'js/entities.js 摘录',
    code: [
      'if (this.slowTimer > 0) this.slowTimer -= dt;',
      'const spd = this.speed * (this.slowTimer > 0 ? 0.5 : 1);',
      'target.damage(this.dps * dt);',
      'if (this.slow) hit.slowTimer = 3.5;',
      'hit.damage(this.dmg);',
    ].join('\n'),
    quiz: [
      { q: '一株豌豆射手击杀 200 血普通僵尸约需多久？', opts: ['1.4 秒', '约 11 秒', '40 秒', '3.5 秒'], a: 1, why: '200 / 25 = 8 颗，间隔 1.4 秒，约 11.2 秒。' },
      { q: '坚果墙 4000 血、僵尸 dps 100，能扛多久？', opts: ['4 秒', '80 秒', '40 秒', '400 秒'], a: 2, why: '4000 / 100 = 40 秒；高坚果 8000 血才是 80 秒。' },
      { q: '寒冰豌豆的减速是如何实现的？', opts: ['直接把僵尸 speed 改成 0', '设 slowTimer = 3.5，更新时按 0.5 倍速移动', '删除该僵尸', '让子弹伤害翻倍'], a: 1, why: '减速是带时限的状态，不改动实体原始属性。' },
      { q: '铁桶僵尸 1300 血，单株豌豆射手击杀它约需多少颗豌豆？', opts: ['8 颗', '26 颗', '52 颗', '130 颗'], a: 2, why: '1300 / 25 = 52 颗，按 1.4 秒间隔约需 73 秒——铁桶面前该换大口径火力。' },
      { q: '樱桃炸弹的伤害和波及范围是？', opts: ['1800 伤害 / 3×3 范围（radius 1.5）', '600 伤害 / 单格', '1800 伤害 / 全屏', '80 伤害 / 抛物线落点'], a: 0, why: 'cherrybomb：dmg 1800、radius 1.5，即 3×3 格内一次清场，代价是种下即消失。' },
      { q: '僵尸越过 LOSE_X = 82 时，若该行小推车已用过，结果是？', opts: ['僵尸减速', '扣 100 阳光', '本关失败', '自动重来该波'], a: 2, why: '小推车每行只能用一次；已用过再越线就是 lose。' },
    ],
  },
  {
    id: 8, title: '存档、解锁与完整路线', tag: '串起来',
    lead: '把静态分析的路线图与网页复刻的工程结构对上，这一趟「破解 = 学习」就算走完了。',
    points: [
      ['存档结构', 'localStorage 键 pvz-clone-progress-v1，存 unlocked（已解锁植物）、cleared（已通关关卡）、carry（携带栏）、maxLevel、survivalBest；Progress.load 对损坏数据逐项兜底。'],
      ['解锁是硬条件', '选关格只对 id ≤ maxLevel 可点；通关时 completeLevel 把 maxLevel 推到 id + 1，并在 lv.unlock 存在时调用 Progress.unlock 解锁新植物。'],
      ['REA 六步路线', '① 资源层摸底 → ② 导入导出表 → ③ 字符串表搜 Sun / Zombie / Level / Wave → ④ 函数清单 → ⑤ 反编译锁定地址 → ⑥ 若为 SQLite 存档则读结构；每步保留证据链。'],
      ['合规边界', '✅ 学逆向思路、静态读结构、自用单机 mod、分析存档格式；❌ 绕过正版验证、上传破解补丁、联机作弊、传播盗版游戏本体。'],
    ],
    codeLabel: 'js/ui.js 的 Progress（简化）',
    code: [
      "Progress.load()  → JSON.parse(localStorage.getItem('pvz-clone-progress-v1'))",
      'Progress.save()  → localStorage.setItem(key, JSON.stringify(this.data))',
      'Progress.completeLevel(id) → maxLevel = min(10, max(maxLevel, id + 1))',
    ].join('\n'),
    quiz: [
      { q: '游戏进度存在哪里？', opts: ['cookie', 'localStorage 的 pvz-clone-progress-v1', '服务端数据库', 'URL 参数'], a: 1, why: '纯前端离线实现，进度只在浏览器本地。' },
      { q: '通关第 1 关会解锁什么？', opts: ['土豆地雷', '高坚果', '西瓜投手', '旗帜僵尸'], a: 0, why: 'LEVELS[0].unlock = "potatomine"，即土豆地雷。' },
      { q: '路线图里「字符串表」这一步主要用来？', opts: ['提取游戏图标', '锁定数值与关卡相关的常量字符串', '播放 BGM', '压缩文件'], a: 1, why: '搜 Sun / Zombie / Level / Wave 等关键词，缩小后续反编译范围。' },
      { q: '通关第 6 关解锁的植物是？', opts: ['寒冰射手', '双发射手', '大嘴花', '高坚果'], a: 3, why: 'LEVELS[5].unlock = "tallnut"；第 7 关解锁的才是西瓜投手。' },
      { q: '进度存档里 survivalBest 字段记录的是？', opts: ['最高通关关卡', '生存模式最佳成绩', '已解锁植物列表', '携带栏配置'], a: 1, why: '存档五项：unlocked / cleared / carry / maxLevel / survivalBest，最后一个就是生存模式最佳成绩。' },
      { q: '第 1 关（LEVELS[0]）的波次与每波数量是？', opts: ['1 波 / 每波 7 只', '2 波 / 每波 9 只', '10 波 / 每波 21 只', '5 波 / 每波 13 只'], a: 0, why: 'LEVELS[0]：waves 1、per 7、types 只有 normal，是纯新手教学关。' },
    ],
  },
];

/* ============================================================
   学习中心控制器：逐章解锁 + 随堂测验 + 进度存档
   ============================================================ */
function learnEl(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

const Learn = {
  key: 'pvz-learn-progress-v1',
  passed: [],
  current: 0,
  mode: 'read',       // read | quiz | result
  answers: [],
  lastPass: false,

  init() {
    this.load();
    const bind = (id, fn) => {
      document.getElementById(id).addEventListener('click', () => { SFX.click(); fn(); });
    };
    bind('btn-learn', () => this.open());
    bind('btn-learn-back', () => UI.showScreen('screen-title'));
    bind('btn-learn-quiz', () => this.startQuiz());
    bind('btn-learn-submit', () => this.submit());
    bind('btn-learn-retry', () => this.startQuiz());
    bind('btn-learn-next', () => this.show(this.current + 1));
  },

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.key) || '[]');
      this.passed = Array.isArray(raw) ? raw.filter(id => LESSONS.some(l => l.id === id)) : [];
    } catch (e) { this.passed = []; }
  },
  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.passed)); } catch (e) { /* 忽略 */ }
  },
  unlocked(i) {
    return i === 0 || this.passed.includes(LESSONS[i - 1].id);
  },

  open() {
    for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
    document.getElementById('screen-learn').classList.remove('hidden');
    const next = LESSONS.findIndex((l, i) => this.unlocked(i) && !this.passed.includes(l.id));
    this.show(next < 0 ? 0 : next);
  },

  show(i) {
    if (i < 0 || i >= LESSONS.length || !this.unlocked(i)) return;
    this.current = i;
    this.mode = 'read';
    this.answers = [];
    this.lastPass = false;
    document.getElementById('learn-content').classList.remove('hidden');
    document.getElementById('learn-quiz').classList.add('hidden');
    this.renderNav();
    this.renderContent();
    this.renderButtons();
    document.querySelector('.learn-main').scrollTop = 0;
  },

  renderNav() {
    const nav = document.getElementById('learn-nav');
    nav.innerHTML = '';
    LESSONS.forEach((l, i) => {
      const open = this.unlocked(i);
      const b = learnEl('button', 'learn-nav-item'
        + (i === this.current ? ' active' : '') + (open ? '' : ' locked'));
      b.appendChild(learnEl('span', 'ln-no', open ? String(i + 1).padStart(2, '0') : '🔒'));
      const tx = learnEl('span', 'ln-tx');
      tx.appendChild(learnEl('b', '', l.title));
      tx.appendChild(learnEl('small', '', this.passed.includes(l.id) ? '已通过 ✔'
        : open ? '未通过' : '待解锁'));
      b.appendChild(tx);
      if (open) b.addEventListener('click', () => { SFX.click(); this.show(i); });
      nav.appendChild(b);
    });
    document.getElementById('learn-stat').textContent =
      '已通过 ' + this.passed.length + ' / ' + LESSONS.length;
  },

  renderContent() {
    const L = LESSONS[this.current];
    const box = document.getElementById('learn-content');
    box.innerHTML = '';
    const head = learnEl('div', 'lc-head');
    head.appendChild(learnEl('span', 'lc-tag', L.tag));
    head.appendChild(learnEl('h3', '', '第 ' + (this.current + 1) + ' 章 · ' + L.title));
    box.appendChild(head);
    box.appendChild(learnEl('p', 'lc-lead', L.lead));
    for (const [h, p] of L.points) {
      const sec = learnEl('div', 'lc-point');
      sec.appendChild(learnEl('h4', '', h));
      sec.appendChild(learnEl('p', '', p));
      box.appendChild(sec);
    }
    const fig = learnEl('div', 'lc-figure');
    fig.appendChild(learnEl('div', 'lc-fig-label', L.codeLabel));
    fig.appendChild(learnEl('pre', '', L.code));
    box.appendChild(fig);
    box.appendChild(learnEl('p', 'lc-tip',
      '读完点「开始随堂测验」：' + L.quiz.length + ' 道题全部答对，才能解锁下一章。'));
  },

  startQuiz() {
    this.mode = 'quiz';
    this.lastPass = false;
    this.answers = LESSONS[this.current].quiz.map(() => -1);
    document.getElementById('learn-content').classList.add('hidden');
    const box = document.getElementById('learn-quiz');
    box.classList.remove('hidden');
    box.innerHTML = '';
    box.appendChild(learnEl('h3', 'lq-title', '随堂测验 · 第 ' + (this.current + 1) + ' 章'));
    LESSONS[this.current].quiz.forEach((item, qi) => {
      const q = learnEl('div', 'lq-item');
      q.appendChild(learnEl('div', 'lq-q', (qi + 1) + '. ' + item.q));
      const opts = learnEl('div', 'lq-opts');
      item.opts.forEach((o, oi) => {
        const b = learnEl('button', 'lq-opt', String.fromCharCode(65 + oi) + '. ' + o);
        b.addEventListener('click', () => {
          SFX.click();
          this.answers[qi] = oi;
          q.querySelectorAll('.lq-opt').forEach((n, k) => n.classList.toggle('picked', k === oi));
        });
        opts.appendChild(b);
      });
      q.appendChild(opts);
      box.appendChild(q);
    });
    this.renderButtons();
    document.querySelector('.learn-main').scrollTop = 0;
  },

  submit() {
    if (this.answers.some(a => a < 0)) { UI.toast('还有题目没有作答'); return; }
    const L = LESSONS[this.current];
    const score = L.quiz.filter((item, i) => this.answers[i] === item.a).length;
    const pass = score === L.quiz.length;
    if (pass && !this.passed.includes(L.id)) { this.passed.push(L.id); this.save(); }

    const box = document.getElementById('learn-quiz');
    box.querySelectorAll('.lq-item').forEach((q, qi) => {
      const item = L.quiz[qi];
      const ok = this.answers[qi] === item.a;
      q.querySelectorAll('.lq-opt').forEach((b, oi) => {
        b.disabled = true;
        b.classList.remove('picked');
        if (oi === item.a) b.classList.add('correct');
        else if (oi === this.answers[qi]) b.classList.add('wrong');
      });
      q.appendChild(learnEl('div', 'lq-why ' + (ok ? 'ok' : 'no'),
        (ok ? '✔ 回答正确。' : '✘ 正确答案：' + String.fromCharCode(65 + item.a) + '。') + item.why));
    });
    box.insertBefore(learnEl('div', 'lq-result ' + (pass ? 'ok' : 'no'),
      pass ? '本章通过！得分 ' + score + ' / ' + L.quiz.length + '，已解锁下一章。'
        : '得分 ' + score + ' / ' + L.quiz.length + '，需全部答对才能解锁下一章，可以再做一次。'),
    box.children[1]);

    this.mode = 'result';
    this.lastPass = pass;
    this.renderNav();
    this.renderButtons();
    if (pass && this.current === LESSONS.length - 1) UI.toast('全部 ' + LESSONS.length + ' 章通过，学习中心毕业！');
  },

  renderButtons() {
    const vis = {
      'btn-learn-quiz': this.mode === 'read',
      'btn-learn-submit': this.mode === 'quiz',
      'btn-learn-retry': this.mode === 'result' && !this.lastPass,
      'btn-learn-next': this.mode === 'result' && this.lastPass && this.current < LESSONS.length - 1,
    };
    for (const id in vis) document.getElementById(id).classList.toggle('hidden', !vis[id]);
  },
};

Learn.init();
// 与 ?level= / ?demo= 同样的深链：?learn=1 直接打开学习中心
if (new URLSearchParams(window.location.search).get('learn') === '1') Learn.open();
