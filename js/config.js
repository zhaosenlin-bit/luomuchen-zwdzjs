'use strict';

/* ============================================================
   全局配置
   ============================================================ */
const CFG = {
  W: 960,
  H: 560,
  COLS: 9,
  ROWS: 5,
  CELL_W: 88,
  CELL_H: 100,
  GRID_X: 96,
  GRID_Y: 32,
  HOUSE_W: 96,
  MOWER_X: 66,

  START_SUN: 75,
  SKY_SUN_FIRST: 6,
  SKY_SUN_INTERVAL: 9.5,
  SUN_VALUE: 25,
  SUN_LIFETIME: 11,

  PREP_TIME: 16,       // 每关开始前的准备时间
  WAVE_GAP: 5,         // 同关内两波之间的间隔
  SPAWN_BASE: 3.6,     // 刷怪基础间隔

  ZOMBIE_DPS: 100,     // 僵尸每秒啃食伤害
  PEA_DMG: 25,
  MOWER_SPEED: 420,
  LOSE_X: 82,          // 僵尸越过这条线 = 触发小推车 / 失败
};

/* ============================================================
   植物数据表
   ============================================================ */
const PLANTS = {
  sunflower: {
    name: '向日葵', en: 'Sunflower', cost: 50, hp: 300, cd: 6,
    kind: 'producer', interval: 13, sun: 25,
    desc: '每 13 秒生产 25 阳光',
  },
  peashooter: {
    name: '豌豆射手', en: 'Peashooter', cost: 100, hp: 300, cd: 6,
    kind: 'shooter', interval: 1.4, dmg: CFG.PEA_DMG, shots: 1,
    desc: '向前发射豌豆',
  },
  wallnut: {
    name: '坚果墙', en: 'Wall-nut', cost: 50, hp: 4000, cd: 20,
    kind: 'wall', desc: '皮厚肉糙，挡住僵尸',
  },
  potatomine: {
    name: '土豆地雷', en: 'Potato Mine', cost: 25, hp: 300, cd: 20,
    kind: 'mine', arm: 15, dmg: 1800, desc: '15 秒上膛，炸死踩上来的僵尸',
  },
  cherrybomb: {
    name: '樱桃炸弹', en: 'Cherry Bomb', cost: 150, hp: 300, cd: 40,
    kind: 'bomb', dmg: 1800, radius: 1.5, desc: '一次性炸毁 3×3 范围',
  },
  snowpea: {
    name: '寒冰射手', en: 'Snow Pea', cost: 175, hp: 300, cd: 6,
    kind: 'shooter', interval: 1.4, dmg: CFG.PEA_DMG, shots: 1, slow: true,
    desc: '冰豌豆能让僵尸减速',
  },
  repeater: {
    name: '双发射手', en: 'Repeater', cost: 200, hp: 300, cd: 6,
    kind: 'shooter', interval: 1.4, dmg: CFG.PEA_DMG, shots: 2, gap: 0.16,
    desc: '一次发射两颗豌豆',
  },
  chomper: {
    name: '大嘴花', en: 'Chomper', cost: 150, hp: 300, cd: 6,
    kind: 'chomper', chew: 8, desc: '一口吞掉一只僵尸，咀嚼时毫无防备',
  },
  tallnut: {
    name: '高坚果', en: 'Tall-nut', cost: 125, hp: 8000, cd: 25,
    kind: 'wall', tall: true, desc: '更高更硬的坚果',
  },
  melon: {
    name: '西瓜投手', en: 'Melon-pult', cost: 300, hp: 300, cd: 40,
    kind: 'melon', interval: 2.6, dmg: 80, splash: 60,
    desc: '抛射西瓜，落点范围伤害',
  },
};

/* 卡片栏展示顺序 */
const PLANT_ORDER = [
  'sunflower', 'peashooter', 'wallnut', 'potatomine', 'cherrybomb',
  'snowpea', 'repeater', 'chomper', 'tallnut', 'melon',
];

/* ============================================================
   僵尸数据表
   ============================================================ */
const ZOMBIES = {
  normal: {
    name: '普通僵尸', hp: 200, speed: 13, dps: CFG.ZOMBIE_DPS, weight: 10,
  },
  flag: {
    name: '旗帜僵尸', hp: 200, speed: 17, dps: CFG.ZOMBIE_DPS, weight: 0,
  },
  conehead: {
    name: '路障僵尸', hp: 560, speed: 13, dps: CFG.ZOMBIE_DPS, weight: 4,
  },
  buckethead: {
    name: '铁桶僵尸', hp: 1300, speed: 13, dps: CFG.ZOMBIE_DPS, weight: 3,
  },
  polevault: {
    name: '撑杆僵尸', hp: 500, speed: 21, dps: CFG.ZOMBIE_DPS, weight: 3,
  },
  football: {
    name: '橄榄球僵尸', hp: 1600, speed: 26, dps: CFG.ZOMBIE_DPS, weight: 2,
  },
};

/* ============================================================
   关卡
   ============================================================ */
const LEVELS = [
  { id: 1,  waves: 1,  per: 7, types: ['normal'],                                  unlock: 'potatomine' },
  { id: 2,  waves: 2,  per: 9, types: ['normal', 'conehead'],                       unlock: 'cherrybomb' },
  { id: 3,  waves: 3,  per: 10, types: ['normal', 'conehead', 'flag'],              unlock: 'snowpea' },
  { id: 4,  waves: 4,  per: 12, types: ['normal', 'conehead', 'flag', 'polevault'],  unlock: 'repeater' },
  { id: 5,  waves: 5,  per: 13, types: ['normal', 'conehead', 'flag', 'polevault'],  unlock: 'chomper' },
  { id: 6,  waves: 6,  per: 15, types: ['normal', 'conehead', 'flag', 'polevault', 'buckethead'], unlock: 'tallnut' },
  { id: 7,  waves: 7,  per: 16, types: ['normal', 'conehead', 'flag', 'polevault', 'buckethead'], unlock: 'melon' },
  { id: 8,  waves: 8,  per: 18, types: ['normal', 'conehead', 'flag', 'polevault', 'buckethead', 'football'], unlock: null },
  { id: 9,  waves: 9,  per: 19, types: ['normal', 'conehead', 'flag', 'polevault', 'buckethead', 'football'], unlock: null },
  { id: 10, waves: 10, per: 21, types: ['normal', 'conehead', 'flag', 'polevault', 'buckethead', 'football'], unlock: null },
];

/* 初始解锁的植物 */
const START_PLANTS = ['sunflower', 'peashooter', 'wallnut'];
const MAX_CARRY = 6;

/* ============================================================
   生存模式：无尽波次，难度随波数递增
   ============================================================ */
const SURVIVAL = {
  baseCount: 3,        // 第 1 波僵尸数
  growPerWave: 0.6,    // 每波多出的僵尸数（小数累计后取整）
  bigWaveEvery: 5,     // 每 5 波一次「一大波」
  roster: [            // 僵尸种类按波次逐步登场
    { from: 1,  type: 'normal' },
    { from: 4,  type: 'conehead' },
    { from: 7,  type: 'buckethead' },
    { from: 9,  type: 'polevault' },
    { from: 12, type: 'football' },
  ],
};

/* ============================================================
   配色
   ============================================================ */
const COLORS = {
  lawnA: '#77b245',   // 草坪底色
  lawnB: '#83c053',   // 棋盘格浅色
  lawnEdge: '#4e8630',
  house: '#b98a4e',
  houseDark: '#8e6538',
  roof: '#8c3b2e',
  sky: '#0e1a0c',
  sun: '#ffd93b',
  sunGlow: 'rgba(255,217,59,.28)',
};
