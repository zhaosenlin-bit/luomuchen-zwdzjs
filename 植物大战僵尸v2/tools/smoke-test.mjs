/* =========================================================================
 *  smoke-test.mjs — 无浏览器逻辑自测
 *  用 vm + DOM 桩加载全部脚本，验证核心规则是否真的跑得通
 *  运行：node tools/smoke-test.mjs
 * ========================================================================= */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/* ---------------- Canvas / DOM 桩 ---------------- */
function makeCtx() {
  const grad = { addColorStop() {} };
  const noop = () => {};
  const ctx = {
    canvas: { width: 800, height: 600 },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: [] }),
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    bezierCurveTo: noop, quadraticCurveTo: noop, arc: noop, arcTo: noop,
    ellipse: noop, rect: noop, fill: noop, stroke: noop, clip: noop,
    fillRect: noop, strokeRect: noop, clearRect: noop, fillText: noop,
    strokeText: noop, drawImage: noop, setTransform: noop, setLineDash: noop,
  };
  return ctx;
}

function makeEl(tag = 'div') {
  const el = {
    tagName: tag,
    style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    children: [],
    innerHTML: '',
    textContent: '',
    appendChild(c) { this.children.push(c); },
    addEventListener() {},
    removeEventListener() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    getContext: () => makeCtx(),
    width: 800, height: 600,
    onclick: null,
    focus() {},
    querySelector: () => null,
  };
  return el;
}

const elems = {};
const document = {
  body: makeEl('body'),
  createElement: (t) => (t === 'canvas' ? Object.assign(makeEl('canvas'), { getContext: () => makeCtx() }) : makeEl(t)),
  getElementById: (id) => {
    if (!elems[id]) elems[id] = makeEl('div');
    return elems[id];
  },
  addEventListener() {},
  hidden: false,
};

const store = {};
const localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};

const sandbox = {
  console,
  document,
  localStorage,
  Math,
  Date,
  JSON,
  Object,
  Array,
  String,
  Number,
  Boolean,
  parseInt,
  parseFloat,
  isNaN,
  setTimeout: () => 0,
  clearTimeout: () => {},
  setInterval: () => 0,
  clearInterval: () => {},
  requestAnimationFrame: () => 0,
  performance: { now: () => Date.now() },
  window: {
    innerWidth: 900,
    innerHeight: 700,
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: () => 0,
  },
  URLSearchParams: class { constructor() {} has() { return false; } get() { return null; } },
  location: { search: '' },
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const f of ['config.js', 'art.js', 'audio.js', 'entities.js', 'game.js', 'ui.js']) {
  const code = readFileSync(`${ROOT}/js/${f}`, 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}

// 顶层 const 不会挂到 globalThis 上，显式导出一次
vm.runInContext(
  'globalThis.__x = { Game, UI, PLANTS, ZOMBIES, LEVELS, CFG, Plant, Zombie, Sun, Progress };',
  sandbox,
);
const { Game, UI, PLANTS, ZOMBIES, LEVELS, CFG, Plant, Zombie, Sun, Progress } = sandbox.__x;

/* ---------------- 断言 ---------------- */
let pass = 0, fail = 0;
const fails = [];
function ok(cond, label, extra = '') {
  if (cond) { pass++; }
  else { fail++; fails.push(`${label}${extra ? ' — ' + extra : ''}`); }
}

var LR = 2;            // 当前关卡的一条陆地行
function boot(index = 0) {
  Game.init(document.getElementById('game'));
  UI.init();
  Game.startLevel(index);
  Game.waveTimer = 99999;          // 停住波次，便于隔离测试
  Game.spawnQueue = [];
  Game.skySunTimer = 99999;
  LR = 0;
  for (let r = 0; r < CFG.ROWS; r++) { if (!Game.isWater(r)) { LR = r; break; } }
  return Game;
}

function step(sec, dt = 1 / 60) {
  const n = Math.round(sec / dt);
  for (let i = 0; i < n; i++) Game.update(dt);
}

/* [1] 初始状态 */
boot(0);
ok(Game.state === 'game', '进入关卡后 state=game');
ok(Game.sun === 50, '初始阳光 50', `实际 ${Game.sun}`);
ok(UI.seedRects.length === 2, '1-1 开局有豌豆射手+向日葵两张卡', `实际 ${UI.seedRects.length}`);
ok(Game.grid.length === 5 && Game.grid[0].length === 9, '网格 5x9');
ok(Game.mowers.length === 5, '五行割草机');

/* [2] 种植扣阳光 + 冷却 */
boot(1);                      // 1-2 才有向日葵
Game.sun = 200;
Game.cooldowns.sunflower = 0;
ok(Game.plantAt(0, 0, 'sunflower') === true, '种植向日葵成功');
ok(Game.sun === 150, '扣掉 50 阳光', `实际 ${Game.sun}`);
ok(Game.cooldowns.sunflower > 0, '种植后进入冷却');
ok(Game.plantAt(0, 1, 'sunflower') === false, '冷却中不能重复种');
ok(Game.grid[0][0] instanceof Plant, '网格记录植物');

/* [3] 向日葵产阳光 */
const before = Game.suns.length;
step(9);
ok(Game.suns.length > before, '向日葵产出了阳光', `${before} -> ${Game.suns.length}`);

/* [4] 豌豆射手射击并有伤害 */
boot(0);
Game.sun = 999;
Game.plantAt(0, 2, 'peashooter');
const z1 = new Zombie('normal', 2, 600);
Game.zombies.push(z1);
const hp0 = z1.hp;
step(12);
ok(z1.hp < hp0, '豌豆击中僵尸', `${hp0} -> ${z1.hp.toFixed(0)}`);
ok(z1.hp > 0, '12 秒内没被打死（节奏合理）', `hp=${z1.hp.toFixed(0)}`);

/* [5] 僵尸啃食植物 */
boot(0);
const nut = new Plant('wallnut', 5, 0);
Game.grid[0][5] = nut;
Game.plants.push(nut);
const z2 = new Zombie('normal', 0, 620);
Game.zombies.push(z2);
step(20);
ok(nut.hp < nut.maxHp, '坚果被啃', `hp=${nut.hp.toFixed(0)}`);
ok(z2.state === 'eat' || nut.dead, '僵尸进入啃食状态', z2.state);

/* [6] 僵尸啃穿坚果后继续前进 */
boot(0);
const nut2 = new Plant('wallnut', 5, 0);
nut2.hp = 100;
Game.grid[0][5] = nut2;
Game.plants.push(nut2);
const z3 = new Zombie('normal', 0, 620);
Game.zombies.push(z3);
const x0 = z3.x;
step(8);
ok(nut2.dead, '坚果被吃穿');
ok(z3.x < x0 - 30, '吃穿后继续前进', `x ${x0.toFixed(0)} -> ${z3.x.toFixed(0)}`);

/* [7] 割草机 */
boot(0);
const z4 = new Zombie('normal', 1, 150);
Game.zombies.push(z4);
step(6);
ok(Game.mowers[1].used === true, '割草机启动并跑完', `used=${Game.mowers[1].used}`);
ok(z4.dead || z4.state === 'dying', '割草机压死僵尸');

/* [8] 丢车后僵尸进门即失败 */
boot(0);
for (const m of Game.mowers) m.used = true;
const z5 = new Zombie('normal', 3, 70);
Game.zombies.push(z5);
step(3);
ok(Game.state === 'lose', '没有割草机时僵尸进屋 → 失败', `state=${Game.state}`);

/* [9] 全波清空 → 胜利 */
boot(0);
Game.waveIndex = Game.totalWaves;
Game.zombies = [];
Game.spawnQueue = [];
step(0.5);
ok(Game.state === 'win', '最后一波清空 → 胜利', `state=${Game.state}`);

/* [10] 关卡解锁写入存档 */
ok(Progress.data.unlocked >= 1, '通关后解锁下一关', `unlocked=${Progress.data.unlocked}`);

/* [11] 冷却恢复 */
boot(1);
Game.sun = 999;
Game.plantAt(0, 0, 'sunflower');
step(8);
ok(Game.cooldowns.sunflower === 0, '冷却 7.5s 后归零', `cd=${Game.cooldowns.sunflower}`);

/* [12] 全部关卡数据完整（每关植物都有定义） */
let dataOk = true, badKey = '';
for (const lv of LEVELS) {
  for (const k of lv.seeds) {
    if (!PLANTS[k]) { dataOk = false; badKey = `${lv.id}:${k}`; }
  }
  for (const z of lv.pool) {
    if (!ZOMBIES[z]) { dataOk = false; badKey = `${lv.id}:${z}`; }
  }
}
ok(dataOk, '全部关卡引用的植物/僵尸都有定义', badKey);

/* [13] 10 关都能正常开局 */
let bootOk = true, bootErr = '';
try {
  for (let i = 0; i < LEVELS.length; i++) {
    boot(i);
    if (Game.state !== 'game' || Game.sun !== 50) { bootOk = false; bootErr = LEVELS[i].id; }
  }
} catch (e) { bootOk = false; bootErr = String(e); }
ok(bootOk, '1-1 ~ 1-10 全部能开局', bootErr);

/* [14] 长时间模拟：摆满防线，应在有限时间内通关 */
boot(1);
Game.sun = 9999;
for (let c = 0; c < 9; c++) {
  for (let r = 0; r < 5; r++) {
    const k = c <= 1 ? 'sunflower' : (c >= 3 ? 'peashooter' : null);
    if (!k) continue;
    Game.cooldowns[k] = 0;          // 跳过冷却，直接铺满
    Game.plantAt(c, r, k);
  }
}
const plantedCount = Game.plants.length;
ok(plantedCount === 40, '铺满防线 40 株', `实际 ${plantedCount}`);
Game.waveTimer = 1;
let simT = 0;
while (Game.state === 'game' && simT < 600) { Game.update(1 / 60); simT += 1 / 60; }
ok(Game.state === 'win', '1-2 满防线 10 分钟内通关', `state=${Game.state}, 用时 ${simT.toFixed(0)}s`);

/* [15] 场景机制：夜晚 */
boot(10);                                   // 2-1
ok(Game.scene.night === true, '2-1 是夜晚场景');
Game.skySunTimer = 0.05;
step(6);
ok(Game.suns.length === 0, '夜晚天空不掉阳光', `suns=${Game.suns.length}`);
ok(Game.graves.length > 0, '夜晚场上有墓碑', `graves=${Game.graves.length}`);

/* [16] 墓碑格不能种植物 */
const gv0 = Game.graves[0];
Game.sun = 999;
Game.cooldowns.sunflower = 0;
ok(Game.canPlaceAt('sunflower', gv0.col, gv0.row) === false, '墓碑格不能种');

/* [17] 泳池水域限制 */
boot(20);                                   // 3-1
ok(Game.scene.waterRows.length === 2, '泳池有两行水', `waterRows=${Game.scene.waterRows}`);
Game.sun = 9999;
Game.cooldowns.squash = 0; Game.cooldowns.lilypad = 0;
ok(Game.plantAt(3, 2, 'squash') === false, '水里不能种陆生植物');
ok(Game.plantAt(3, 2, 'lilypad') === true, '水里能种睡莲');
ok(Game.plantAt(3, 0, 'lilypad') === false, '陆地不能种睡莲');

/* [18] 共有 50 关，五大关 */
ok(LEVELS.length === 50, '共 50 关', `实际 ${LEVELS.length}`);
ok(new Set(LEVELS.map(l => l.world)).size === 5, '分 5 大关');
ok(LEVELS.filter(l => l.scene === 'night').length === 10, '夜晚关卡 10 关');
ok(LEVELS.filter(l => l.scene === 'pool').length === 10, '泳池关卡 10 关');
ok(LEVELS.filter(l => l.scene === 'roof').length === 10, '屋顶关卡 10 关');

/* [19] 屋顶必须先摆花盆 */
boot(40);                                   // 5-1 屋顶
Game.sun = 9999;
Game.cooldowns.flowerpot = 0;
Game.cooldowns.cabbagepult = 0;
const roofKey = Game.level.seeds.includes('cabbagepult') ? 'cabbagepult' : Game.level.seeds[1];
ok(Game.scene.roof === true, '5-1 是屋顶场景');
ok(Game.canPlaceAt(roofKey, 3, 2) === false, '屋顶上不摆花盆种不了植物');
ok(Game.plantAt(3, 2, 'flowerpot') === true, '屋顶能摆花盆');
ok(Game.plantAt(3, 2, roofKey) === true, '花盆上能种植物');
ok(Game.grid[2][3].potted === true, '植物继承了花盆底座');

/* [20] 南瓜头罩住已有植物，先扣南瓜血 */
boot(2);                                     // 1-3 起带向日葵与坚果，卡组够用
Game.level.seeds = Game.level.seeds.concat(['sunflower', 'pumpkin']);
Game.sun = 9999;
Game.cooldowns.pumpkin = 0;
Game.cooldowns.sunflower = 0;
Game.plantAt(3, 2, 'sunflower');
const host = Game.grid[2][3];
ok(Game.plantAt(3, 2, 'pumpkin') === true, '南瓜头能罩在植物上');
ok(!!host.pumpkin, '宿主植物挂上了南瓜护甲');
const hostHp = host.hp;
host.hurt(200);
ok(host.hp === hostHp && host.pumpkin.hp < PLANTS.pumpkin.hp, '伤害先由南瓜头承受');
host.hurt(9999);
ok(host.pumpkin === null && host.hp === hostHp, '南瓜碎了植物还活着');
Game.cooldowns.pumpkin = 0;
ok(Game.plantAt(3, 2, 'pumpkin') === true, '南瓜碎了能补种');

/* 找一个带这张卡又能种的关卡（避开泳池水路和屋顶花盆） */
function bootWith(key, scene) {
  let idx = LEVELS.findIndex(l => l.seeds.includes(key) && (scene ? l.scene === scene : (l.scene === 'day' || l.scene === 'night')));
  if (idx < 0) idx = LEVELS.findIndex(l => l.seeds.includes(key));
  boot(idx < 0 ? 0 : idx);
  Game.graves.forEach(g => { g.eaten = true; });   // 清掉墓碑占格，方便定点测试
  Game.sun = 9999;
  Game.cooldowns[key] = 0;
  return Game.level.seeds.includes(key);
}

/* [21] 大蒜逼僵尸换行 */
if (bootWith('garlic')) {
  Game.plantAt(2, LR, 'garlic');
  Game.spawnZombie('normal', LR);
  const gz = Game.zombies[Game.zombies.length - 1];
  gz.x = Game.grid[LR][2].x + 14;
  const row0 = gz.row;
  step(0.8);
  ok(gz.row !== row0, '啃到大蒜后僵尸换行', `row ${row0}→${gz.row}`);
}

/* [22] 魅惑菇策反僵尸 */
if (bootWith('hypnoshroom')) {
  Game.graves.forEach(g => { g.eaten = true; });      // 夜晚有墓碑占格，测试前清掉
  const planted = Game.plantAt(2, LR, 'hypnoshroom');
  ok(planted, '魅惑菇能种下');
  const hyp = Game.grid[LR][2];
  if (hyp) {
    Game.spawnZombie('normal', LR);
    const hz = Game.zombies[Game.zombies.length - 1];
    hz.x = hyp.x + 16;
    step(1.2);
    ok(hz.charmed === true, '吃掉魅惑菇的僵尸被策反');
    const x0 = hz.x;
    step(0.6);
    ok(hz.x > x0, '被策反的僵尸掉头往右走', `${x0.toFixed(1)}→${hz.x.toFixed(1)}`);
  }
}

/* [23] 寒冰菇全场冻结 */
if (bootWith('iceshroom')) {
  Game.spawnZombie('normal', 0);
  Game.spawnZombie('normal', 4);
  ok(Game.plantAt(1, LR, 'iceshroom') === true, '寒冰菇能种下');
  step(1.5);
  ok(Game.zombies.length === 2 && Game.zombies.every(z => z.frozenT > 0), '寒冰菇冻住全场僵尸',
    Game.zombies.map(z => z.frozenT.toFixed(1)).join(','));
  const fzx = Game.zombies[0].x;
  step(0.6);
  ok(Math.abs(Game.zombies[0].x - fzx) < 1.5, '被冻住的僵尸原地不动');
}

/* [24] 毁灭菇炸出弹坑，弹坑不能种 */
if (bootWith('doomshroom')) {
  ok(Game.plantAt(4, LR, 'doomshroom') === true, '毁灭菇能种下');
  const dcx = Game.grid[LR][4].x;
  Game.spawnZombie('normal', LR);
  const dz = Game.zombies[Game.zombies.length - 1];
  dz.x = dcx + 12;
  step(1.8);
  ok(Game.craters.length >= 3, '毁灭菇留下弹坑', `弹坑 ${Game.craters.length}`);
  ok(dz.state === 'dying' || dz.dead, '毁灭菇炸死了近处僵尸');
  Game.cooldowns.sunflower = 0;
  ok(Game.plantAt(4, LR, 'sunflower') === false, '弹坑上不能种植物');
}

/* [25] 投手抛物线能砸中僵尸 */
boot(40);                                    // 5-1 屋顶
Game.sun = 9999;
const lobKey = Game.level.seeds.find(k => PLANTS[k] && PLANTS[k].range === 'lob');
if (lobKey) {
  Game.cooldowns.flowerpot = 0;
  Game.cooldowns[lobKey] = 0;
  ok(Game.plantAt(1, LR, 'flowerpot') === true, '屋顶能摆花盆');
  ok(Game.plantAt(1, LR, lobKey) === true, `花盆上能种投手 ${lobKey}`);
  Game.spawnZombie('normal', LR);
  const zl = Game.zombies[Game.zombies.length - 1];
  zl.x = CFG.GRID_X + CFG.CELL_W * 4;
  zl.baseSpeed = 0;
  const lzHp = zl.hp;
  step(4.5);
  ok(zl.hp < lzHp || zl.state === 'dying', '投手把僵尸砸掉血了', `${lzHp}→${zl.hp.toFixed(0)}`);
}

/* [26] 窝瓜压扁靠近的僵尸 */
if (bootWith('squash')) {
  ok(Game.plantAt(3, LR, 'squash') === true, '窝瓜能种下');
  const sqx = Game.grid[LR][3].x;
  Game.spawnZombie('normal', LR);
  const sq = Game.zombies[Game.zombies.length - 1];
  sq.x = sqx + 46;
  sq.baseSpeed = 0;
  step(1.6);
  ok(sq.state === 'dying' || sq.dead, '窝瓜压死了靠近的僵尸');
  ok(Game.grid[LR][3] === null, '窝瓜用过就消失');
}

/* [27] 地刺扎踩过的僵尸 */
if (bootWith('spikeweed')) {
  Game.plantAt(2, LR, 'spikeweed');
  if (Game.grid[LR][2]) {
    Game.spawnZombie('normal', LR);
    const sz = Game.zombies[Game.zombies.length - 1];
    sz.x = Game.grid[LR][2].x + 10;
    sz.baseSpeed = 0;
    const hp1 = sz.hp;
    step(1.6);
    ok(sz.hp < hp1, '地刺对踩过的僵尸造成伤害', `${hp1}→${sz.hp.toFixed(0)}`);
  }
}

/* [28] 火炬树桩点燃豌豆，伤害翻倍 */
if (bootWith('torchwood')) {
  if (!Game.level.seeds.includes('peashooter')) Game.level.seeds.push('peashooter');
  Game.cooldowns.peashooter = 0;
  Game.plantAt(1, LR, 'peashooter');
  Game.plantAt(3, LR, 'torchwood');
  if (Game.grid[LR][3]) {
    Game.spawnZombie('normal', LR);
    const fz = Game.zombies[Game.zombies.length - 1];
    fz.x = CFG.GRID_X + CFG.CELL_W * 6;
    fz.baseSpeed = 0;
    const hp2 = fz.hp;
    step(3.4);
    const dealt = hp2 - fz.hp;
    ok(dealt > 60, '火豌豆伤害高于普通豌豆', `扣血 ${dealt.toFixed(0)}`);
  }
}

/* [29] 香蒲能打其他行 */
boot(20);
Game.sun = 9999;
Game.cooldowns.lilypad = 0;
Game.cooldowns.cattail = 0;
if (Game.level.seeds.includes('cattail')) {
  Game.plantAt(1, LR, 'lilypad');
  ok(Game.plantAt(1, LR, 'cattail') === true, '睡莲上能种香蒲');
  Game.spawnZombie('normal', 4);
  const cz = Game.zombies[Game.zombies.length - 1];
  cz.x = CFG.GRID_X + CFG.CELL_W * 5;
  cz.baseSpeed = 0;
  const hp3 = cz.hp;
  step(3.2);
  ok(cz.hp < hp3, '香蒲跨行打到僵尸', `${hp3}→${cz.hp.toFixed(0)}`);
}

/* [30] 屋顶植物被毁后花盆跟着没了，需要重新摆 */
boot(40);
Game.sun = 9999;
Game.cooldowns.flowerpot = 0;
Game.plantAt(2, LR, 'flowerpot');
Game.cooldowns[lobKey] = 0;
Game.plantAt(2, LR, lobKey);
Game.removeAt(2, LR);
ok(Game.grid[LR][2] === null, '铲掉屋顶植物后格子空了');
ok(Game.plantAt(2, LR, lobKey) === false, '没有花盆不能再种');

/* ---------------- 输出 ---------------- */
console.log('\n================ 植物大战僵尸 · 逻辑自测 ================');
console.log(`通过 ${pass} 项，失败 ${fail} 项`);
if (fail) {
  console.log('\n失败明细：');
  fails.forEach(f => console.log('  ✗ ' + f));
  process.exitCode = 1;
} else {
  console.log('全部通过 ✓');
}
console.log('========================================================\n');
