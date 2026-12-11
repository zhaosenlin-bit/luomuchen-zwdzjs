/* ============================================================
   无头冒烟测试：用最小 DOM/Canvas 桩跑通游戏逻辑
   用法： node tools/smoke-test.mjs
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let failures = 0;
function check(name, cond, extra = '') {
  if (cond) console.log(`  ✓ ${name}`);
  else { failures++; console.log(`  ✗ ${name} ${extra}`); }
}

/* ---------------- Canvas 2D 桩 ---------------- */
function makeCtx() {
  const target = {
    canvas: { width: 960, height: 560 },
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 10 }),
    globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1,
    font: '', textAlign: 'left', textBaseline: 'top',
  };
  return new Proxy(target, {
    get(t, prop) { return prop in t ? t[prop] : () => undefined; },
    set(t, prop, v) { t[prop] = v; return true; },
  });
}

/* ---------------- DOM 桩 ---------------- */
function makeEl(tag = 'div', id = '') {
  return {
    tagName: tag.toUpperCase(), id, className: '', textContent: '', innerHTML: '',
    style: new Proxy({}, { get: (t, p) => t[p] ?? '', set: (t, p, v) => { t[p] = v; return true; } }),
    dataset: {}, children: [], disabled: false,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach(x => this._s.add(x)); },
      remove(...c) { c.forEach(x => this._s.delete(x)); },
      toggle(c, force) { if (force === undefined) force = !this._s.has(c); force ? this._s.add(c) : this._s.delete(c); return force; },
      contains(c) { return this._s.has(c); },
    },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {},
    getContext() { return makeCtx(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 560, x: 0, y: 0 }; },
  };
}
const registry = new Map();
const documentStub = {
  getElementById(id) { if (!registry.has(id)) registry.set(id, makeEl('div', id)); return registry.get(id); },
  createElement(tag) { return makeEl(tag); },
  querySelectorAll(sel) {
    if (sel === '.screen') return ['screen-title', 'screen-levels', 'screen-seed', 'screen-help', 'screen-pause', 'screen-over', 'screen-clear', 'screen-victory'].map(id => documentStub.getElementById(id));
    return [];
  },
  addEventListener() {},
};

/* ---------------- localStorage / 时间 / rAF 桩 ---------------- */
const store = new Map();
const localStorageStub = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};
let now = 0;
let rafCb = null;
const sandbox = {
  console, document: documentStub, localStorage: localStorageStub,
  performance: { now: () => now },
  requestAnimationFrame(cb) { rafCb = cb; return 1; },
  cancelAnimationFrame() {},
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: t => clearTimeout(t),
  Math, Date, JSON, Object, Array, String, Number, Boolean, isNaN, parseInt, parseFloat,
  URLSearchParams,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.window.addEventListener = () => {};

const ctx = vm.createContext(sandbox);
const FILES = ['config.js', 'audio.js', 'sprites.js', 'entities.js', 'game.js', 'ui.js', 'main.js'];
console.log('载入脚本…');
for (const f of FILES) {
  try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), ctx, { filename: 'js/' + f });
  } catch (e) { failures++; console.log(`  ✗ ${f} 载入失败: ${e.message}`); }
}
check('所有脚本载入无异常', failures === 0);

// 顶层 const 在 context 的全局词法作用域里，用 runInContext 取出来
const G = vm.runInContext('Game', ctx);
const CFG = vm.runInContext('CFG', ctx);
const LEVELS = vm.runInContext('LEVELS', ctx);
const PLANTS = vm.runInContext('PLANTS', ctx);
const Zombie = vm.runInContext('Zombie', ctx);
const Plant = vm.runInContext('Plant', ctx);
const Progress = vm.runInContext('Progress', ctx);
const SURVIVAL = vm.runInContext('SURVIVAL', ctx);

function step(seconds, dt = 1 / 60) {
  const frames = Math.round(seconds / dt);
  for (let i = 0; i < frames; i++) {
    now += dt * 1000;
    const cb = rafCb; rafCb = null;
    if (!cb) break;
    cb(now);
  }
}
// 把战场清空成「不会自动推进波次」的状态
function reset() {
  G.state = 'playing';
  G.plants = []; G.zombies = []; G.projectiles = []; G.suns = [];
  G.particles = []; G.floats = [];
  G.spawnQueue = [];
  G.phase = 'idle';
  G.phaseTimer = 9999;
  G.wave = 0;
  G.selectedSeed = null;
  G.seedCooldown = {};
  G.mowers.forEach(m => { m.used = false; m.active = false; m.x = CFG.MOWER_X; });
}
const cellCenter = (col, row) => ({
  x: CFG.GRID_X + col * CFG.CELL_W + CFG.CELL_W / 2,
  y: CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H / 2,
});

/* ================= 测试用例 ================= */
console.log('\n[1] 启动与主菜单');
check('初始状态为 title', G.state === 'title');
check('关卡表有 10 关', LEVELS.length === 10);
check('10 种植物已定义', Object.keys(PLANTS).length === 10);

console.log('\n[2] 进入第 1 关');
G.startLevel(1);
check('状态为 playing', G.state === 'playing');
check('初始阳光 75', G.sun === 75);
check('5 行小推车就位', G.mowers.length === 5);
const lv1Total = LEVELS[0].waves === 1 ? LEVELS[0].per : Math.round(LEVELS[0].per * 1.5);
check('第 1 关僵尸总数符合配置', G.totalZombies === lv1Total, `实际 ${G.totalZombies}，期望 ${lv1Total}`);

console.log('\n[3] 跑 20 秒，僵尸应当出现');
step(20);
check('已生成僵尸', G.zombies.length > 0, `zombies=${G.zombies.length}`);
check('开始第 1 波', G.wave === 1, `wave=${G.wave}`);
check('僵尸落在 5 行之内', G.zombies.every(z => z.row >= 0 && z.row < 5));
check('仍在游戏中', G.state === 'playing');

console.log('\n[4] 种植植物');
reset();
G.sun = 1000;
G.selectedSeed = 'sunflower';
G.onClick(cellCenter(0, 0).x, cellCenter(0, 0).y);
check('向日葵已种下', G.plants.length === 1 && G.plants[0].type === 'sunflower');
check('阳光已扣除 50', G.sun === 950, `sun=${G.sun}`);
G.onClick(cellCenter(0, 0).x, cellCenter(0, 0).y);
check('同格不能重复种植', G.plants.length === 1);
check('冷却已开始', (G.seedCooldown['sunflower'] || 0) > 0);

console.log('\n[5] 阳光产出与收集');
G.seedCooldown['sunflower'] = 0;
const before = G.suns.length;
step(12);
check('向日葵产出了阳光', G.suns.length > before, `suns=${G.suns.length}`);
const s = G.suns[0];
const sunBefore = G.sun;
G.onClick(s.x, s.y);
check('点击可收集阳光', G.sun === sunBefore + 25, `sun=${G.sun}`);

console.log('\n[6] 种植豌豆射手并射击');
reset();
G.sun = 1000;
G.selectedSeed = 'peashooter';
G.onClick(cellCenter(1, 0).x, cellCenter(1, 0).y);
check('豌豆射手已种下', G.plants.some(p => p.type === 'peashooter'));
G.zombies.push(new Zombie('normal', 0, 700));
const peaBefore = G.projectiles.length;
step(3);
check('豌豆射手发射了子弹', G.projectiles.length > peaBefore, `proj=${G.projectiles.length}`);

console.log('\n[7] 僵尸啃食植物');
reset();
G.zombies.push(new Zombie('normal', 0, cellCenter(0, 0).x + 30));
G.plants.push(new Plant('wallnut', 0, 0));
const wallHp = G.plants[0].hp;
step(1);
check('僵尸开始啃食坚果', G.plants[0].hp < wallHp, `hp ${G.plants[0].hp}/${wallHp}`);

console.log('\n[8] 炸弹范围伤害');
reset();
for (let i = 0; i < 4; i++) G.zombies.push(new Zombie('normal', 1, CFG.GRID_X + 100 + i * 40));
G.sun = 1000;
G.selectedSeed = 'cherrybomb';
G.onClick(cellCenter(1, 1).x, cellCenter(1, 1).y);
step(2);
check('樱桃炸弹清掉了范围内僵尸', G.zombies.every(z => z.dead), `剩余 ${G.zombies.filter(z => !z.dead).length}`);

console.log('\n[9] 小推车触发');
reset();
G.zombies.push(new Zombie('normal', 2, CFG.LOSE_X + 2));
step(0.4);
check('小推车被触发', G.mowers[2].active === true);
check('还没有判定失败', G.state === 'playing');

console.log('\n[10] 阳光用尽时不能种植');
reset();
G.sun = 10;
G.selectedSeed = 'peashooter';
G.onClick(cellCenter(4, 0).x, cellCenter(4, 0).y);
check('阳光不足时拒绝种植', G.plants.length === 0);

console.log('\n[11] 波次推进');
reset();
G.level = LEVELS[2]; G.levelId = 3; G.totalZombies = 60;
G.wave = 1; G.phase = 'wave'; G.spawnQueue = [];
G.zombies.push(new Zombie('normal', 0, 500));
step(0.5);
G.zombies.forEach(z => { z.hp = 0; z.dead = true; });
step(1.5);
check('清光后进入下一波间隔', G.phase === 'gap', `phase=${G.phase}`);
step(5.5);
check('进入第 2 波', G.wave === 2, `wave=${G.wave}`);
check('第 2 波开始刷怪', G.zombies.length > 0 || G.spawnQueue.length > 0);

console.log('\n[12] 失败流程');
reset();
G.mowers.forEach(m => { m.used = true; m.active = false; });
G.zombies.push(new Zombie('normal', 3, CFG.LOSE_X - 5));
step(0.3);
check('僵尸到家且无小推车 → 失败', G.state === 'over', `state=${G.state}`);

console.log('\n[13] 过关与解锁');
G.startLevel(1);
reset();
G.level = LEVELS[0]; G.levelId = 1; G.wave = 1; G.phase = 'wave'; G.spawnQueue = [];
G.levelClear();
check('状态为 clear', G.state === 'clear', `state=${G.state}`);
check('第 1 关已记录通关', Progress.isCleared(1));
check('解锁了土豆地雷', Progress.isUnlocked('potatomine'));
check('下一关已开放', Progress.data.maxLevel >= 2);

console.log('\n[14] 存档读写');
Progress.load();
check('进度对象可用', !!Progress.data);
Progress.unlock('repeater');
check('解锁已写入 localStorage', JSON.parse(store.get(Progress.key)).unlocked.includes('repeater'));

console.log('\n[15] 长时间稳定性（60 秒随机对局）');
G.startLevel(3);
G.sun = 9999;
let planted = 0;
for (let t = 0; t < 60; t += 1.5) {
  const col = Math.floor(Math.random() * CFG.COLS);
  const row = Math.floor(Math.random() * CFG.ROWS);
  G.selectedSeed = ['sunflower', 'peashooter', 'wallnut', 'snowpea'][Math.floor(Math.random() * 4)];
  G.seedCooldown[G.selectedSeed] = 0;
  G.onClick(cellCenter(col, row).x, cellCenter(col, row).y);
  planted++;
  step(1.5);
}
check('60 秒对局无崩溃', true);
console.log(`     （种了 ${planted} 次，僵尸 ${G.zombies.length}，植物 ${G.plants.length}，状态 ${G.state}）`);

console.log('\n[16] 生存模式');
G.startSurvival();
check('模式切换为 survival', G.mode === 'survival');
check('生存模式无总波数', G.level.waves === Infinity);
check('初始状态为 playing', G.state === 'playing', `state=${G.state}`);

G.phase = 'prep'; G.phaseTimer = 0.05;
step(0.2);
check('第 1 波已开始', G.wave === 1, `wave=${G.wave}`);
check('第 1 波只有普通僵尸', G.spawnQueue.every(t => t === 'normal'), G.spawnQueue.join(','));

// 清光当前波不会判定通关，而是进入下一波
G.spawnQueue = []; G.zombies = [];
step(0.1);
check('清光后进入波次间隔', G.phase === 'gap', `phase=${G.phase}`);
check('生存模式不会判定通关', G.state === 'playing', `state=${G.state}`);

// 僵尸数量随波数递增
G.wave = 10;
G.phase = 'wave'; G.spawnQueue = [];
G.beginWave();
const expected = SURVIVAL.baseCount + Math.floor(10 * SURVIVAL.growPerWave);
check('第 11 波僵尸数按公式递增', G.spawnQueue.length === expected, `n=${G.spawnQueue.length} 期望 ${expected}`);

// 每 5 波一次「一大波」
G.wave = 4; G.beginWave();
check('第 5 波为一大波', G.bigWave === true);

// 失败时记录最高波数
G.wave = 7;
G.mowers.forEach(m => { m.used = true; m.active = false; });
G.zombies = [new Zombie('normal', 0, CFG.LOSE_X - 5)];
G.state = 'playing';
step(0.3);
check('生存模式失败', G.state === 'over', `state=${G.state}`);
check('记录最高波数', Progress.data.survivalBest >= 7, `best=${Progress.data.survivalBest}`);

console.log('\n' + (failures === 0 ? '全部通过 ✅' : `${failures} 项失败 ❌`));
process.exit(failures === 0 ? 0 : 1);
