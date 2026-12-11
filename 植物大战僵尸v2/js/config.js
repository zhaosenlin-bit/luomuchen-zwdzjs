/* =========================================================================
 *  config.js — 原版规格数值表
 *  坐标系统与原版一致：舞台 800x600，草坪 5 行 x 9 列
 *  格子 60x100，草坪起点 (250, 80)
 * ========================================================================= */
'use strict';

const CFG = {
  W: 800,
  H: 600,

  // ---- 草坪网格（房子区收窄：140~797，草坪 657x500，9列x5行）----
  GRID_X: 140,
  GRID_Y: 80,
  CELL_W: 73,
  CELL_H: 100,
  ROWS: 5,
  COLS: 9,

  MOWER_X: 106,

  // ---- 阳光 ----
  SUN_START: 50,
  SUN_VALUE: 25,
  SUN_SKY_FIRST: 4.0,
  SUN_SKY_MIN: 8.0,
  SUN_SKY_MAX: 11.5,
  SUN_FALL_SPEED: 42,
  SUN_LIFE: 9.0,

  // ---- 波次 ----
  WAVE_FIRST: 16.0,
  WAVE_GAP_MIN: 22.0,
  WAVE_GAP_MAX: 30.0,
  FLAG_WAVE_GAP: 16.0,

  MOWER_SPEED: 620,
  PEA_SPEED: 330,

  // ---- 卡槽 ----
  SEED_X0: 104,
  SEED_Y: 8,
  SEED_W: 50,
  SEED_H: 70,
  SEED_STEP: 52,
  SEED_MAX: 10,
  SHOVEL_X: 640,
};

/* ------------------------------------------------------------------ */
/*  场景                                                               */
/* ------------------------------------------------------------------ */
const SCENES = {
  day: {
    key: 'day', name: '白天', skySun: true, night: false,
    waterRows: [], graves: false, roof: false, fog: false, sunOutput: 1,
  },
  night: {
    key: 'night', name: '夜晚', skySun: false, night: true,
    waterRows: [], graves: true, roof: false, fog: false, sunOutput: 2,
  },
  pool: {
    key: 'pool', name: '泳池', skySun: true, night: false,
    waterRows: [2, 3], graves: false, roof: false, fog: false, sunOutput: 1,
  },
  fog: {
    key: 'fog', name: '浓雾', skySun: true, night: false,
    waterRows: [2, 3], graves: false, roof: false, fog: true, sunOutput: 1,
  },
  roof: {
    key: 'roof', name: '屋顶', skySun: true, night: false,
    waterRows: [], graves: false, roof: true, fog: false, sunOutput: 1,
  },
};

/* ------------------------------------------------------------------ */
/*  植物                                                               */
/* ------------------------------------------------------------------ */
const PLANTS = {
  /* --- 白天主线 --- */
  peashooter: {
    key: 'peashooter', name: '豌豆射手', cost: 100, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'row', desc: '向前发射豌豆',
  },
  sunflower: {
    key: 'sunflower', name: '向日葵', cost: 50, cd: 7.5, hp: 300,
    produce: 16, firstProduce: 5.0, desc: '生产阳光',
  },
  cherrybomb: {
    key: 'cherrybomb', name: '樱桃炸弹', cost: 150, cd: 50, hp: 300,
    fuse: 1.2, boomDmg: 1800, desc: '3x3 范围爆炸',
  },
  wallnut: {
    key: 'wallnut', name: '坚果墙', cost: 50, cd: 30, hp: 4000, desc: '耐啃，用来拖延',
  },
  potatomine: {
    key: 'potatomine', name: '土豆雷', cost: 25, cd: 30, hp: 300,
    armTime: 14, boomDmg: 1800, desc: '14 秒后武装，踩中即炸',
  },
  snowpea: {
    key: 'snowpea', name: '寒冰射手', cost: 175, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'row', slow: 0.5, desc: '豌豆附带减速',
  },
  chomper: {
    key: 'chomper', name: '大嘴花', cost: 150, cd: 30, hp: 300,
    dmg: 1800, rate: 42, range: 'near', desc: '一口吞掉近处僵尸',
  },
  repeater: {
    key: 'repeater', name: '双发射手', cost: 200, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, burst: 2, desc: '一次两颗豌豆',
  },

  /* --- 夜晚 --- */
  puffshroom: {
    key: 'puffshroom', name: '小喷菇', cost: 0, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'short', desc: '免费，只打三格内',
  },
  sunshroom: {
    key: 'sunshroom', name: '阳光菇', cost: 25, cd: 7.5, hp: 300,
    produce: 15, firstProduce: 6.0, growAt: 24, growTo: 25, desc: '夜间产阳光，会长大',
  },
  fumeshroom: {
    key: 'fumeshroom', name: '大喷菇', cost: 75, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'fume', desc: '孢子穿透铁门与梯子',
  },
  gravesbuster: {
    key: 'gravesbuster', name: '墓碑吞噬者', cost: 75, cd: 7.5, hp: 300,
    desc: '吃掉墓碑腾出格子',
  },
  hypnoshroom: {
    key: 'hypnoshroom', name: '魅惑菇', cost: 75, cd: 30, hp: 300,
    desc: '吃下它的僵尸会为你作战',
  },
  iceshroom: {
    key: 'iceshroom', name: '寒冰菇', cost: 75, cd: 50, hp: 300,
    fuse: 1.0, freezeAll: true, desc: '冻住全场僵尸',
  },
  doomshroom: {
    key: 'doomshroom', name: '毁灭菇', cost: 125, cd: 50, hp: 300,
    fuse: 1.2, boomDmg: 1800, boomR: 2.6, desc: '大范围毁灭',
  },

  /* --- 通用 / 水池 --- */
  lilypad: {
    key: 'lilypad', name: '睡莲', cost: 25, cd: 7.5, hp: 300, waterOnly: true,
    desc: '在水面提供种植位',
  },
  squash: {
    key: 'squash', name: '窝瓜', cost: 50, cd: 30, hp: 300,
    dmg: 1800, range: 'squash', desc: '压扁靠近的僵尸',
  },
  threepeater: {
    key: 'threepeater', name: '三线射手', cost: 325, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'three', desc: '同时打三行',
  },
  jalapeno: {
    key: 'jalapeno', name: '火爆辣椒', cost: 125, cd: 50, hp: 300,
    fuse: 1.2, boomDmg: 1800, wholeRow: true, desc: '烧光一整行',
  },
  spikeweed: {
    key: 'spikeweed', name: '地刺', cost: 100, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.0, range: 'ground', desc: '扎伤踩过的僵尸',
  },
  torchwood: {
    key: 'torchwood', name: '火炬树桩', cost: 175, cd: 7.5, hp: 300,
    desc: '点燃穿过的豌豆，伤害翻倍',
  },
  tallnut: {
    key: 'tallnut', name: '高坚果', cost: 125, cd: 30, hp: 8000, desc: '撑杆跳不过的高坚果',
  },
  cattail: {
    key: 'cattail', name: '香蒲', cost: 225, cd: 7.5, hp: 300,
    dmg: 20, rate: 1.4, range: 'any', desc: '攻击任意行的僵尸',
  },
  plantern: {
    key: 'plantern', name: '路灯花', cost: 25, cd: 30, hp: 300, desc: '照亮周围浓雾',
  },
  pumpkin: {
    key: 'pumpkin', name: '南瓜头', cost: 125, cd: 30, hp: 4000, desc: '罩住植物抵挡伤害',
  },

  /* --- 屋顶 / 投手 --- */
  flowerpot: {
    key: 'flowerpot', name: '花盆', cost: 25, cd: 7.5, hp: 300, roofOnly: true,
    desc: '屋顶上提供种植位',
  },
  cabbagepult: {
    key: 'cabbagepult', name: '卷心菜投手', cost: 100, cd: 7.5, hp: 300,
    dmg: 40, rate: 3.0, range: 'lob', desc: '抛物线砸向僵尸',
  },
  kernelpult: {
    key: 'kernelpult', name: '玉米投手', cost: 100, cd: 7.5, hp: 300,
    dmg: 20, rate: 3.0, range: 'lob', butter: true, desc: '玉米粒，偶尔黄油定身',
  },
  melonpult: {
    key: 'melonpult', name: '西瓜投手', cost: 300, cd: 7.5, hp: 300,
    dmg: 80, rate: 3.0, range: 'lob', splash: true, desc: '溅射伤害',
  },
  garlic: {
    key: 'garlic', name: '大蒜', cost: 50, cd: 7.5, hp: 400, desc: '逼僵尸换行',
  },
  marigold: {
    key: 'marigold', name: '金盏花', cost: 50, cd: 7.5, hp: 300,
    produce: 25, firstProduce: 8.0, desc: '产出额外阳光',
  },
};

/* ------------------------------------------------------------------ */
/*  僵尸                                                               */
/* ------------------------------------------------------------------ */
const ZOMBIES = {
  normal: { key: 'normal', name: '普通僵尸', hp: 270, speed: 15, dmg: 100 },
  flag: { key: 'flag', name: '旗帜僵尸', hp: 270, speed: 18, dmg: 100, flag: true },
  cone: { key: 'cone', name: '路障僵尸', hp: 640, speed: 15, dmg: 100, shield: 'cone', shieldHp: 370 },
  bucket: { key: 'bucket', name: '铁桶僵尸', hp: 1370, speed: 15, dmg: 100, shield: 'bucket', shieldHp: 1100 },
  pole: { key: 'pole', name: '撑杆僵尸', hp: 500, speed: 22, dmg: 100, vault: true },
  football: { key: 'football', name: '橄榄球僵尸', hp: 1670, speed: 30, dmg: 100, shield: 'helmet', shieldHp: 1400 },

  news: { key: 'news', name: '读报僵尸', hp: 300, speed: 15, dmg: 100, shield: 'paper', shieldHp: 150, rage: true },
  door: { key: 'door', name: '铁门僵尸', hp: 1100, speed: 15, dmg: 100, shield: 'door', shieldHp: 830 },
  ladder: { key: 'ladder', name: '梯子僵尸', hp: 500, speed: 15, dmg: 100, shield: 'ladder', shieldHp: 300 },
  pogo: { key: 'pogo', name: '跳跳僵尸', hp: 500, speed: 24, dmg: 100, hop: true },
  balloon: { key: 'balloon', name: '气球僵尸', hp: 300, speed: 26, dmg: 100, fly: true },
  jackbox: { key: 'jackbox', name: '小丑僵尸', hp: 500, speed: 18, dmg: 100, explode: 3.0 },
  snokel: { key: 'snokel', name: '潜水僵尸', hp: 300, speed: 18, dmg: 100, dive: true },
  duck: { key: 'duck', name: '鸭子僵尸', hp: 300, speed: 16, dmg: 100 },
  dolphin: { key: 'dolphin', name: '海豚骑士', hp: 500, speed: 26, dmg: 100, vault: true },
  zomboni: { key: 'zomboni', name: '冰车僵尸', hp: 1350, speed: 20, dmg: 200, crush: true },
  catapult: { key: 'catapult', name: '投石车僵尸', hp: 850, speed: 12, dmg: 100, lob: true },
  gargantuar: { key: 'gargantuar', name: '巨人僵尸', hp: 3000, speed: 10, dmg: 500, smash: true },
  imp: { key: 'imp', name: '小鬼僵尸', hp: 270, speed: 26, dmg: 100 },
  bungee: { key: 'bungee', name: '蹦极僵尸', hp: 300, speed: 30, dmg: 100, bungee: true },
  dancer: { key: 'dancer', name: '舞王僵尸', hp: 500, speed: 18, dmg: 100, summon: true },
};

/* ------------------------------------------------------------------ */
/*  植物解锁链（按原版冒险模式顺序）                                    */
/* ------------------------------------------------------------------ */
const UNLOCK_ORDER = [
  'peashooter', 'sunflower', 'cherrybomb', 'wallnut', 'potatomine',
  'snowpea', 'chomper', 'repeater', 'puffshroom', 'sunshroom',
  'fumeshroom', 'hypnoshroom', 'iceshroom', 'doomshroom', 'lilypad',
  'squash', 'threepeater', 'jalapeno', 'spikeweed', 'torchwood',
  'tallnut', 'cattail', 'plantern', 'pumpkin', 'garlic',
  'flowerpot', 'cabbagepult', 'kernelpult', 'melonpult', 'marigold',
];

/* ------------------------------------------------------------------ */
/*  五大关 → 50 关                                                     */
/* ------------------------------------------------------------------ */
const WORLD_DEF = [
  { world: 1, scene: 'day', waves: 8, title: '白天庭院',
    pool: ['normal', 'cone', 'bucket', 'pole'] },
  { world: 2, scene: 'night', waves: 10, title: '夜色墓地',
    pool: ['normal', 'cone', 'bucket', 'pole', 'news', 'door'] },
  { world: 3, scene: 'pool', waves: 12, title: '后院泳池',
    pool: ['normal', 'cone', 'bucket', 'duck', 'snokel', 'dolphin'] },
  { world: 4, scene: 'fog', waves: 14, title: '浓雾之夜',
    pool: ['normal', 'cone', 'bucket', 'duck', 'snokel', 'news', 'door', 'ladder'] },
  { world: 5, scene: 'roof', waves: 16, title: '屋顶决战',
    pool: ['normal', 'cone', 'bucket', 'ladder', 'catapult', 'gargantuar', 'imp'] },
];

const LEVELS = (() => {
  const out = [];
  let order = 0;
  for (const w of WORLD_DEF) {
    for (let i = 1; i <= 10; i++) {
      let unlocked = UNLOCK_ORDER.slice(0, Math.min(order + 1, UNLOCK_ORDER.length));
      // 1-1 开局就带向日葵（原版要捡了才有，这里直接给）
      if (order === 0) unlocked = ['peashooter', 'sunflower'];
      const seeds = unlocked.slice(-CFG.SEED_MAX);
      const per = 1 + (w.world - 1) * 0.10 + (i - 1) * 0.02;
      const poolSize = Math.max(1, Math.ceil((i / 10) * w.pool.length));
      const pool = w.pool.slice(0, poolSize);

      out.push({
        id: `${w.world}-${i}`,
        world: w.world,
        index: i,
        scene: w.scene,
        title: w.title,
        waves: w.waves + Math.floor((i - 1) * 0.7),
        pool,
        per,
        sun: 50,
        seeds,
        unlocked,               // 本关可选的全部植物（供选卡界面用）
        reward: UNLOCK_ORDER[order] || null,
      });
      order++;
    }
  }
  return out;
})();

/* ------------------------------------------------------------------ */
/*  坐标工具                                                           */
/* ------------------------------------------------------------------ */
function cellCenter(col, row) {
  return {
    x: CFG.GRID_X + col * CFG.CELL_W + CFG.CELL_W / 2,
    y: CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H / 2,
  };
}

function rowCenterY(row) {
  return CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H / 2;
}

function colAt(x) {
  return Math.floor((x - CFG.GRID_X) / CFG.CELL_W);
}

function rowAt(y) {
  return Math.floor((y - CFG.GRID_Y) / CFG.CELL_H);
}

function inGrid(col, row) {
  return col >= 0 && col < CFG.COLS && row >= 0 && row < CFG.ROWS;
}

/* =========================================================================
 *  全局手感调节（想再调，只改这两个系数）
 * ========================================================================= */
const PLANT_HP_SCALE = 1.5;    // 植物血量倍率（1.5 = 加厚 50%）
const ZOMBIE_SPEED_SCALE = 0.55; // 僵尸移速倍率（0.55 = 比原速慢 45%）

for (const k in PLANTS) {
  if (typeof PLANTS[k].hp === 'number') PLANTS[k].hp = Math.round(PLANTS[k].hp * PLANT_HP_SCALE);
}
for (const k in ZOMBIES) {
  if (typeof ZOMBIES[k].speed === 'number') ZOMBIES[k].speed = Math.round(ZOMBIES[k].speed * ZOMBIE_SPEED_SCALE * 10) / 10;
}
