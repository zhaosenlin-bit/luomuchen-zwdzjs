/* =========================================================================
 *  game.js — 对局核心：草坪、波次、种植、割草机、渲染
 * ========================================================================= */
'use strict';

const Game = {
  canvas: null,
  ctx: null,
  bg: null,

  state: 'title',        // title | game | paused | win | lose
  level: null,
  levelIndex: 0,

  grid: [],
  plants: [],
  zombies: [],
  peas: [],
  suns: [],
  particles: [],
  mowers: [],

  sun: 0,
  sunFly: [],            // 飞向天空的产出动画

  waveIndex: 0,
  waveTimer: 0,
  spawnQueue: [],
  totalWaves: 0,
  killed: 0,
  spawned: 0,

  selected: null,        // 选中的植物 key
  shovel: false,
  hover: { col: -1, row: -1 },
  mouse: { x: -99, y: -99, in: false },

  time: 0,
  banner: { text: '', t: 0, sub: '' },
  shake: 0,
  flashScreen: 0,
  killedTotal: 0,

  cooldowns: {},

  /* ---------------------------------------------------------------- */
  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bgCache = {};
    this.bg = this.getBg('day');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // 容器尺寸变化（如内嵌面板）也触发重算
    if (window.ResizeObserver) {
      new ResizeObserver(() => this.resize()).observe(document.body);
    }
    this.bindInput();
  },

  resize() {
    const app = document.getElementById('app');
    // 用 documentElement 的可视尺寸，比 innerWidth 更抗 iframe/滚动条干扰
    const doc = document.documentElement;
    const w = (doc && doc.clientWidth) || window.innerWidth;
    const h = (doc && doc.clientHeight) || window.innerHeight;
    const scale = Math.min(w / CFG.W, h / CFG.H);
    const s = Math.max(0.3, scale);          // 不设上限，屏幕多大就铺多大（保持 4:3）
    app.style.transform = `scale(${s})`;
    this.scale = s;
  },

  /* -------------------- 背景（离屏缓存） -------------------- */
  getBg(sceneKey) {
    if (!this.bgCache) this.bgCache = {};
    if (!this.bgCache[sceneKey]) this.bgCache[sceneKey] = this.buildBackground(sceneKey);
    return this.bgCache[sceneKey];
  },

  buildBackground(scene = 'day') {
    const c = document.createElement('canvas');
    c.width = CFG.W;
    c.height = CFG.H;
    const g = c.getContext('2d');

    // 底色
    g.fillStyle = '#3E6B22';
    g.fillRect(0, 0, CFG.W, CFG.H);

    // 左侧庭院泥地（房子外墙 0~56 + 门前土地）
    const dirt = g.createLinearGradient(56, 0, CFG.GRID_X, 0);
    dirt.addColorStop(0, '#6B5233');
    dirt.addColorStop(0.5, '#84683F');
    dirt.addColorStop(1, '#8E7248');
    g.fillStyle = dirt;
    g.fillRect(56, 0, CFG.GRID_X - 56, CFG.H);
    g.fillStyle = '#6B5233';
    g.fillRect(0, 0, 56, CFG.H);

    // 泥地斑驳（大小不一的土块）
    for (let i = 0; i < 260; i++) {
      const bx = 56 + Math.random() * (CFG.GRID_X - 60);
      const by = Math.random() * CFG.H;
      const bw = 4 + Math.random() * 22;
      const bh = 3 + Math.random() * 12;
      g.beginPath();
      g.ellipse(bx, by, bw, bh, Math.random() * 3, 0, 7);
      g.fillStyle = Math.random() > 0.5
        ? `rgba(150,122,84,${0.05 + Math.random() * 0.10})`
        : `rgba(58,40,22,${0.05 + Math.random() * 0.10})`;
      g.fill();
    }
    // 小石子
    for (let i = 0; i < 90; i++) {
      const sx = 60 + Math.random() * (CFG.GRID_X - 74);
      const sy = Math.random() * CFG.H;
      g.beginPath();
      g.ellipse(sx, sy, 1.2 + Math.random() * 1.8, 0.8 + Math.random() * 1.2, 0, 0, 7);
      g.fillStyle = `rgba(196,178,150,${0.20 + Math.random() * 0.30})`;
      g.fill();
      g.beginPath();
      g.ellipse(sx + 0.6, sy + 0.8, 1.6, 1.1, 0, 0, 7);
      g.fillStyle = 'rgba(40,26,12,0.14)';
      g.fill();
    }

    // 泥地砖纹
    g.strokeStyle = 'rgba(56,38,18,0.20)';
    g.lineWidth = 1.6;
    for (let y = 40; y < CFG.H; y += 34) {
      g.beginPath();
      g.moveTo(56, y);
      g.lineTo(CFG.GRID_X, y);
      g.stroke();
      const off = 56 + (((y / 34) | 0) % 2 ? 40 : 0);
      for (let x = off; x < CFG.GRID_X; x += 80) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 34);
        g.stroke();
      }
    }
    // 砖缝高光（下沿一道浅色，形成立体砖）
    g.strokeStyle = 'rgba(255,236,190,0.06)';
    g.lineWidth = 1;
    for (let y = 41; y < CFG.H; y += 34) {
      g.beginPath();
      g.moveTo(56, y);
      g.lineTo(CFG.GRID_X, y);
      g.stroke();
    }
    // 泥地边缘高光
    g.fillStyle = 'rgba(255,240,200,0.07)';
    g.fillRect(CFG.GRID_X - 10, 0, 10, CFG.H);

    /* ---------------- 房子外墙（左侧） ---------------- */
    // 墙体底色：米色墙板（原版房子是浅色木质外墙，不是深绿篱笆）
    const wall = g.createLinearGradient(0, 0, 56, 0);
    wall.addColorStop(0, '#A88E66');
    wall.addColorStop(0.28, '#D8C29C');
    wall.addColorStop(0.75, '#C2A87F');
    wall.addColorStop(1, '#9C8259');
    g.fillStyle = wall;
    g.fillRect(0, 0, 56, CFG.H);
    // 横向墙板缝（每 15px 一道，带下沿高光，形成木板层叠）
    for (let y = 82; y < CFG.H; y += 15) {
      g.fillStyle = 'rgba(104,80,50,0.28)';
      g.fillRect(0, y, 56, 1.3);
      g.fillStyle = 'rgba(255,246,220,0.22)';
      g.fillRect(0, y + 1.3, 56, 1.2);
    }
    // 窗：白框 + 深色玻璃 + 窗台
    const wx = 7, wy = 150, ww = 42, wh = 62;
    g.fillStyle = 'rgba(60,44,26,0.35)';
    g.fillRect(wx + 2, wy + 3, ww, wh);
    g.fillStyle = '#EDE2C8';
    g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    const glass = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
    glass.addColorStop(0, '#4C6472');
    glass.addColorStop(0.5, '#6E8A96');
    glass.addColorStop(1, '#3C505C');
    g.fillStyle = glass;
    g.fillRect(wx, wy, ww, wh);
    // 玻璃反光
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.moveTo(wx + 4, wy + wh - 6);
    g.lineTo(wx + ww * 0.55, wy + 4);
    g.lineTo(wx + ww * 0.78, wy + 4);
    g.lineTo(wx + 4, wy + wh - 22);
    g.closePath();
    g.fill();
    // 十字窗棂
    g.fillStyle = '#EDE2C8';
    g.fillRect(wx + ww / 2 - 1.6, wy, 3.2, wh);
    g.fillRect(wx, wy + wh / 2 - 1.6, ww, 3.2);
    // 窗台
    g.fillStyle = '#E3D6B8';
    g.fillRect(wx - 5, wy + wh + 3, ww + 10, 4);
    g.fillStyle = 'rgba(80,58,32,0.35)';
    g.fillRect(wx - 5, wy + wh + 7, ww + 10, 2);
    // 墙基（石砌）
    g.fillStyle = '#8A7350';
    g.fillRect(0, CFG.H - 16, 56, 16);
    for (let x = 0; x < 56; x += 14) {
      g.strokeStyle = 'rgba(58,44,24,0.5)';
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, CFG.H - 16, 13, 15);
    }
    g.fillStyle = 'rgba(255,240,200,0.14)';
    g.fillRect(0, CFG.H - 16, 56, 1.6);
    // 墙体投影落在门前土地上
    const wallShadow = g.createLinearGradient(56, 0, 92, 0);
    wallShadow.addColorStop(0, 'rgba(20,26,10,0.45)');
    wallShadow.addColorStop(1, 'rgba(20,26,10,0)');
    g.fillStyle = wallShadow;
    g.fillRect(56, 78, 36, CFG.H - 78);
    // 墙边高光
    g.fillStyle = 'rgba(255,244,214,0.22)';
    g.fillRect(55, 0, 1.6, CFG.H);


    // 草坪棋盘（最后一列可能不满宽，延伸到画布右缘）
    const LW = CFG.W - CFG.GRID_X;           // 草坪总宽
    for (let r = 0; r < CFG.ROWS; r++) {
      for (let col = 0; col <= CFG.COLS; col++) {
        const x = CFG.GRID_X + col * CFG.CELL_W;
        if (x >= CFG.W) break;
        const y = CFG.GRID_Y + r * CFG.CELL_H;
        const w = Math.min(CFG.CELL_W, CFG.W - x);
        const dark = (r + col) % 2 === 0;
        const grd = g.createLinearGradient(x, y, x, y + CFG.CELL_H);
        if (dark) {
          grd.addColorStop(0, '#77A63E');
          grd.addColorStop(1, '#6B9835');
        } else {
          grd.addColorStop(0, '#93C056');
          grd.addColorStop(1, '#87B34B');
        }
        g.fillStyle = grd;
        g.fillRect(x, y, w, CFG.CELL_H);

        // 格线：原版靠方块色差分格，只留一道极淡的暗边
        g.strokeStyle = 'rgba(32,62,12,0.11)';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, w - 1, CFG.CELL_H - 1);
      }
    }

    // 草地纹理噪点（原版表面很干净，只留少量颗粒）
    for (let i = 0; i < 1400; i++) {
      const x = CFG.GRID_X + Math.random() * LW;
      const y = CFG.GRID_Y + Math.random() * (CFG.CELL_H * CFG.ROWS);
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,60,0,0.035)';
      g.fillRect(x, y, 2, 2 + Math.random() * 2);
    }

    // 细草叶（每一株两三根短弧线，放大后才有细节）
    for (let i = 0; i < 420; i++) {
      const x = CFG.GRID_X + Math.random() * LW;
      const y = CFG.GRID_Y + Math.random() * (CFG.CELL_H * CFG.ROWS);
      const len = 3 + Math.random() * 4;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (Math.random() - 0.5) * 3, y - len * 0.6, x + (Math.random() - 0.5) * 2.4, y - len);
      g.lineWidth = 1;
      g.strokeStyle = Math.random() > 0.45
        ? `rgba(180,225,120,${0.12 + Math.random() * 0.14})`
        : `rgba(58,100,26,${0.10 + Math.random() * 0.12})`;
      g.stroke();
    }

    // 草坪左边缘阴影
    const shadow = g.createLinearGradient(CFG.GRID_X - 6, 0, CFG.GRID_X + 14, 0);
    shadow.addColorStop(0, 'rgba(20,40,10,0.35)');
    shadow.addColorStop(1, 'rgba(20,40,10,0)');
    g.fillStyle = shadow;
    g.fillRect(CFG.GRID_X - 6, CFG.GRID_Y, 20, CFG.CELL_H * CFG.ROWS);

    // 草坪右边缘暗角
    const rs = g.createLinearGradient(CFG.W - 30, 0, CFG.W, 0);
    rs.addColorStop(0, 'rgba(10,30,5,0)');
    rs.addColorStop(1, 'rgba(10,30,5,0.45)');
    g.fillStyle = rs;
    g.fillRect(CFG.W - 30, CFG.GRID_Y, 30, CFG.CELL_H * CFG.ROWS);

    // 草坪四周深绿描边（原版的场地边框感）
    g.fillStyle = 'rgba(46,84,26,0.55)';
    g.fillRect(CFG.W - 3, CFG.GRID_Y, 3, CFG.CELL_H * CFG.ROWS);
    g.fillRect(CFG.GRID_X, CFG.H - 4, CFG.W - CFG.GRID_X, 4);
    // 底边草茬
    for (let x = CFG.GRID_X; x < CFG.W; x += 5) {
      const h = 3 + Math.random() * 5;
      g.beginPath();
      g.moveTo(x, CFG.H - 4);
      g.quadraticCurveTo(x + 1.6, CFG.H - 4 - h * 0.6, x + 3, CFG.H - 4 - h);
      g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(52,96,28,0.75)';
      g.stroke();
    }

    // 顶部木栏底板（原版是深棕色的整块木板，颜色明显比卡片深）
    const wood = g.createLinearGradient(0, 0, 0, 78);
    wood.addColorStop(0, '#A97642');
    wood.addColorStop(0.16, '#905F31');
    wood.addColorStop(0.6, '#754C25');
    wood.addColorStop(1, '#543414');
    g.fillStyle = wood;
    g.fillRect(0, 0, CFG.W, 78);
    // 木纹（长短不一的横向纹路）
    for (let i = 0; i < 18; i++) {
      const y = 4 + i * 4.2;
      g.strokeStyle = `rgba(48,26,8,${0.10 + Math.random() * 0.10})`;
      g.lineWidth = 0.8 + Math.random() * 0.9;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(180, y + 1.8, 520, y - 1.8, CFG.W, y + 0.8);
      g.stroke();
      g.strokeStyle = 'rgba(255,220,170,0.05)';
      g.beginPath();
      g.moveTo(0, y + 1.4);
      g.bezierCurveTo(180, y + 3.2, 520, y - 0.4, CFG.W, y + 2.2);
      g.stroke();
    }
    // 木节
    for (const kx of [120, 470, 690]) {
      const ky = 22 + (kx % 40);
      for (let i = 3; i >= 1; i--) {
        g.beginPath();
        g.ellipse(kx, ky, i * 3.4, i * 1.9, 0.1, 0, 7);
        g.strokeStyle = `rgba(42,22,6,${0.10 + i * 0.04})`;
        g.lineWidth = 1;
        g.stroke();
      }
    }
    // 顶部暗包边 + 下沿亮边
    g.fillStyle = 'rgba(38,20,6,0.55)';
    g.fillRect(0, 0, CFG.W, 4);
    g.fillStyle = 'rgba(255,226,176,0.28)';
    g.fillRect(0, 4, CFG.W, 1.5);
    // 四角铆钉
    for (const [rx, ry] of [[9, 9], [CFG.W - 9, 9], [9, 69], [CFG.W - 9, 69]]) {
      const rg = g.createRadialGradient(rx - 1.4, ry - 1.4, 0.5, rx, ry, 5);
      rg.addColorStop(0, '#FFE9BE');
      rg.addColorStop(0.55, '#B0803F');
      rg.addColorStop(1, '#5E3C12');
      g.beginPath();
      g.arc(rx, ry, 4.4, 0, 7);
      g.fillStyle = rg;
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(44,24,6,0.7)';
      g.stroke();
    }
    // 下沿高光 + 阴影
    g.fillStyle = 'rgba(255,228,180,0.34)';
    g.fillRect(0, 73.5, CFG.W, 2);
    g.fillStyle = 'rgba(38,20,6,0.5)';
    g.fillRect(0, 76, CFG.W, 4);
    // 木栏投在草坪上的柔和阴影
    const barShadow = g.createLinearGradient(0, 80, 0, 98);
    barShadow.addColorStop(0, 'rgba(20,40,8,0.34)');
    barShadow.addColorStop(1, 'rgba(20,40,8,0)');
    g.fillStyle = barShadow;
    g.fillRect(0, 80, CFG.W, 18);


    // ---- 场景覆写 ----
    if (scene === 'night') return this.paintNight(c);
    if (scene === 'pool') return this.paintPool(c, false);
    if (scene === 'fog') return this.paintPool(c, true);
    if (scene === 'roof') return this.paintRoof(c);

    return c;
  },

  /* ---------------- 夜晚 ---------------- */
  paintNight(c) {
    const g = c.getContext('2d');
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#4A5AA0';
    g.fillRect(0, 0, CFG.W, CFG.H);
    g.restore();

    g.fillStyle = 'rgba(18,26,64,0.34)';
    g.fillRect(0, CFG.GRID_Y, CFG.W, CFG.CELL_H * CFG.ROWS);

    // 月亮
    const mx = 700, my = 44;
    const halo = g.createRadialGradient(mx, my, 6, mx, my, 78);
    halo.addColorStop(0, 'rgba(230,235,255,0.5)');
    halo.addColorStop(1, 'rgba(230,235,255,0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(mx, my, 78, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(mx, my, 20, 0, 7);
    g.fillStyle = '#F2F0DC';
    g.fill();

    // 星星
    for (let i = 0; i < 42; i++) {
      const sx = Math.random() * CFG.W;
      const sy = 20 + Math.random() * 50;
      g.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.5})`;
      g.fillRect(sx, sy, 1.6, 1.6);
    }

    // 暗角
    const vig = g.createRadialGradient(CFG.W / 2, CFG.H / 2, 180, CFG.W / 2, CFG.H / 2, 560);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,4,20,0.55)');
    g.fillStyle = vig;
    g.fillRect(0, 0, CFG.W, CFG.H);
    return c;
  },

  /* ---------------- 泳池 / 浓雾 ---------------- */
  paintPool(c, fog) {
    const g = c.getContext('2d');
    const rows = SCENES.pool.waterRows;
    for (const r of rows) {
      const y = CFG.GRID_Y + r * CFG.CELL_H;
      const grd = g.createLinearGradient(0, y, 0, y + CFG.CELL_H);
      grd.addColorStop(0, '#2F86AE');
      grd.addColorStop(0.45, '#256E92');
      grd.addColorStop(1, '#1B5878');
      g.fillStyle = grd;
      g.fillRect(CFG.GRID_X, y, CFG.CELL_W * CFG.COLS, CFG.CELL_H);

      // 水面波纹
      for (let i = 0; i < 14; i++) {
        const wy = y + 8 + Math.random() * (CFG.CELL_H - 16);
        const wx = CFG.GRID_X + Math.random() * (CFG.CELL_W * CFG.COLS - 60);
        g.strokeStyle = `rgba(190,235,255,${0.06 + Math.random() * 0.12})`;
        g.lineWidth = 1.4 + Math.random();
        g.beginPath();
        g.moveTo(wx, wy);
        g.quadraticCurveTo(wx + 18, wy - 4, wx + 40, wy);
        g.stroke();
      }
      // 池壁
      g.fillStyle = 'rgba(230,245,250,0.5)';
      g.fillRect(CFG.GRID_X, y, CFG.CELL_W * CFG.COLS, 3);
      g.fillRect(CFG.GRID_X, y + CFG.CELL_H - 3, CFG.CELL_W * CFG.COLS, 3);
    }
    // 池边瓷砖亮线
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.fillRect(CFG.GRID_X, CFG.GRID_Y + 2 * CFG.CELL_H - 8, CFG.CELL_W * CFG.COLS, 4);

    if (fog) {
      g.fillStyle = 'rgba(190,205,195,0.13)';
      g.fillRect(0, CFG.GRID_Y, CFG.W, CFG.CELL_H * CFG.ROWS);
    }
    return c;
  },

  /* ---------------- 屋顶 ---------------- */
  paintRoof(c) {
    const g = c.getContext('2d');
    // 覆盖草坪区域为瓦片
    g.fillStyle = '#8A5A3C';
    g.fillRect(CFG.GRID_X, CFG.GRID_Y, CFG.CELL_W * CFG.COLS, CFG.CELL_H * CFG.ROWS);

    // 斜向瓦片
    for (let r = 0; r < CFG.ROWS; r++) {
      for (let col = 0; col < CFG.COLS; col++) {
        const x = CFG.GRID_X + col * CFG.CELL_W;
        const y = CFG.GRID_Y + r * CFG.CELL_H;
        const shade = (r + col) % 2 === 0;
        g.fillStyle = shade ? '#A86A46' : '#965A3A';
        g.fillRect(x, y, CFG.CELL_W, CFG.CELL_H);
        // 瓦缝
        g.strokeStyle = 'rgba(60,32,18,0.28)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(x, y + CFG.CELL_H);
        g.lineTo(x + CFG.CELL_W, y + CFG.CELL_H);
        g.stroke();
      }
    }

    // 屋檐（顶部）
    const eave = g.createLinearGradient(0, CFG.GRID_Y - 18, 0, CFG.GRID_Y + 6);
    eave.addColorStop(0, '#B9C4CC');
    eave.addColorStop(1, '#7A858E');
    g.fillStyle = eave;
    g.fillRect(CFG.GRID_X - 10, CFG.GRID_Y - 16, CFG.CELL_W * CFG.COLS + 20, 20);
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fillRect(CFG.GRID_X - 10, CFG.GRID_Y - 16, CFG.CELL_W * CFG.COLS + 20, 3);

    // 底部墙面
    g.fillStyle = '#6E4A32';
    g.fillRect(CFG.GRID_X, CFG.GRID_Y + CFG.CELL_H * CFG.ROWS, CFG.CELL_W * CFG.COLS, 22);

    return c;
  },

  /* -------------------- 关卡 -------------------- */
  startLevel(index, seedOverride) {
    const def = LEVELS[index];
    if (!def) return;
    this.levelIndex = index;
    // 选卡界面传入的携带列表优先；否则用关卡默认携带
    this.level = (seedOverride && seedOverride.length)
      ? Object.assign({}, def, { seeds: seedOverride.slice() })
      : def;
    this.state = 'game';
    this.scene = SCENES[def.scene] || SCENES.day;
    this.bg = this.getBg(def.scene);

    this.grid = [];
    for (let r = 0; r < CFG.ROWS; r++) this.grid.push(new Array(CFG.COLS).fill(null));
    this.plants = [];
    this.zombies = [];
    this.peas = [];
    this.lobs = [];
    this.craters = [];
    this.suns = [];
    this.particles = [];
    this.sunFly = [];
    this.graves = [];

    // 夜晚墓碑：占住若干格子，稍后冒出僵尸
    if (this.scene.graves) {
      const n = 3 + Math.floor(Math.random() * 3);
      const used = new Set();
      for (let i = 0; i < n; i++) {
        let c, r, guard = 0;
        do {
          c = 1 + Math.floor(Math.random() * (CFG.COLS - 2));
          r = Math.floor(Math.random() * CFG.ROWS);
          guard++;
        } while ((used.has(r * 9 + c) || c < 2) && guard < 40);
        used.add(r * 9 + c);
        this.graves.push({
          col: c, row: r,
          x: cellCenter(c, r).x, y: cellCenter(c, r).y,
          spawnAt: 12 + Math.random() * 26,
          spawned: false,
          eaten: false,
        });
      }
    }

    this.mowers = [];
    for (let r = 0; r < CFG.ROWS; r++) {
      this.mowers.push({ row: r, x: CFG.MOWER_X, active: false, used: false });
    }

    this.sun = def.sun;
    this.waveIndex = 0;
    this.waveTimer = CFG.WAVE_FIRST;
    this.spawnQueue = [];
    this.totalWaves = def.waves;
    this.killed = 0;
    this.spawned = 0;
    this.selected = null;
    this.shovel = false;
    this.time = 0;
    this.shake = 0;
    this.flashScreen = 0;
    this.skySunTimer = CFG.SUN_SKY_FIRST;
    this.fogPhase = 0;
    this.banner = { text: '', t: 0, sub: '' };

    this.cooldowns = {};
    for (const k of def.seeds) this.cooldowns[k] = 0;

    UI.buildSeedBar();
    UI.showGame();
    Audio.startMusic();
    this.banner = {
      text: def.id,
      t: 2.2,
      sub: `${def.title}　准备好你的植物`,
    };
  },

  backToMenu() {
    this.state = 'title';
    this.level = null;
    UI.showMenu();
    Audio.stopMusic();
  },

  /* -------------------- 波次 -------------------- */
  nextWave() {
    this.waveIndex++;
    const w = this.waveIndex;
    const total = this.totalWaves;
    const isFlag = w === Math.ceil(total * 0.5) || w === total;

    let count = Math.max(1, Math.round(this.level.per * (1 + w * 0.085)));
    if (isFlag) count = Math.round(count * 1.9);

    // 分布到各行
    const rows = [];
    for (let i = 0; i < count; i++) {
      let r = Math.floor(Math.random() * CFG.ROWS);
      // 避免连续 3 只同一行
      if (rows.length >= 2 && rows[rows.length - 1] === r && rows[rows.length - 2] === r) {
        r = (r + 1 + Math.floor(Math.random() * (CFG.ROWS - 1))) % CFG.ROWS;
      }
      rows.push(r);
    }

    let delay = 0;
    for (let i = 0; i < count; i++) {
      delay += 0.7 + Math.random() * 1.5;
      const type = this.pickZombieType();
      this.spawnQueue.push({ t: delay, key: type, row: rows[i] });
    }

    if (isFlag) {
      // 旗帜僵尸打头
      this.spawnQueue.push({ t: 0.3, key: 'flag', row: Math.floor(Math.random() * CFG.ROWS) });
      this.banner = {
        text: w === total ? '最后一波！' : '一大波僵尸正在接近！',
        t: 2.6, sub: '',
      };
      Audio.horde();
      this.waveTimer = CFG.FLAG_WAVE_GAP + count * 1.1;
    } else {
      const span = CFG.WAVE_GAP_MIN + Math.random() * (CFG.WAVE_GAP_MAX - CFG.WAVE_GAP_MIN);
      this.waveTimer = span + count * 0.9;
    }
  },

  pickZombieType() {
    const pool = this.level.pool;
    // 后期关卡提高硬怪权重
    const w = this.waveIndex / this.totalWaves;
    const weighted = [];
    for (const k of pool) {
      let weight = 1;
      if (k === 'cone') weight = 1 + w * 1.4;
      if (k === 'bucket') weight = 0.5 + w * 1.6;
      if (k === 'pole') weight = 0.6 + w * 1.2;
      if (k === 'football') weight = 0.3 + w * 1.1;
      for (let i = 0; i < Math.round(weight * 3); i++) weighted.push(k);
    }
    return weighted[Math.floor(Math.random() * weighted.length)];
  },

  updateWaves(dt) {
    // 出场队列
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const s = this.spawnQueue[i];
      s.t -= dt;
      if (s.t <= 0) {
        this.spawnZombie(s.key, s.row);
        this.spawnQueue.splice(i, 1);
      }
    }

    const alive = this.zombies.filter(z => z.state !== 'dying' && !z.dead).length;
    const pending = this.spawnQueue.length;

    // 全部波次打完且场上清空 → 胜利
    if (this.waveIndex >= this.totalWaves && alive === 0 && pending === 0) {
      this.win();
      return;
    }

    if (this.waveIndex < this.totalWaves) {
      this.waveTimer -= dt;
      // 场上清空就提前催下一波
      if (alive === 0 && pending === 0 && this.waveTimer > 2.5) this.waveTimer = 2.5;
      if (this.waveTimer <= 0) this.nextWave();
    }
  },

  spawnZombie(key, row) {
    const z = new Zombie(key, row, CFG.W + 24 + Math.random() * 50);
    this.zombies.push(z);
    this.spawned++;
  },

  /* -------------------- 阳光 -------------------- */
  spawnSkySun() {
    const x = CFG.GRID_X + 40 + Math.random() * (CFG.CELL_W * CFG.COLS - 80);
    const y = CFG.GRID_Y - 20;
    const target = CFG.GRID_Y + 40 + Math.random() * (CFG.CELL_H * CFG.ROWS - 80);
    this.suns.push(new Sun(x, y, target, CFG.SUN_VALUE, true));
  },

  spawnSunFromPlant(p, value) {
    const s = new Sun(p.x + (Math.random() - 0.5) * 16, p.y - 20, p.y + 18, value || CFG.SUN_VALUE, false);
    s.vx = (Math.random() - 0.5) * 40;
    this.suns.push(s);
  },

  collectSun(s) {
    if (s.state === 'collect') return;
    s.state = 'collect';
    s.collectT = 0;
    this.sun += s.value;
    Audio.sun();
    UI.pulseSun();
  },

  /* -------------------- 种植 -------------------- */
  isWater(row) {
    return !!(this.scene && this.scene.waterRows.includes(row));
  },

  graveAt(col, row) {
    return this.graves.find(g => g.col === col && g.row === row && !g.eaten);
  },

  /* 毁灭菇留下的弹坑，一段时间内不能种 */
  craterAt(col, row) {
    return (this.craters || []).find(c => c.col === col && c.row === row && c.t > 0);
  },

  /* 该格是否允许种这种植物 */
  canPlaceAt(key, col, row) {
    const d = PLANTS[key];
    if (!d || !inGrid(col, row)) return false;
    if (this.craterAt(col, row)) return false;
    if (key === 'gravesbuster') return !!this.graveAt(col, row);
    if (this.graveAt(col, row)) return false;

    const here = this.grid[row][col];
    const water = this.isWater(row);
    const roof = !!this.scene.roof;

    /* 底座类 */
    if (key === 'flowerpot') return roof && !here;
    if (key === 'lilypad') return water && !here;

    /* 南瓜头：可以罩在已有植物外面 */
    if (key === 'pumpkin') {
      if (water) return false;
      if (here) return !here.pumpkin && here.key !== 'pumpkin';
      return !roof;
    }

    /* 其他植物：必须有合适的底座 */
    if (water) return !!here && here.key === 'lilypad';   // 水上要睡莲
    if (roof) return !!here && here.key === 'flowerpot';  // 屋顶要花盆
    return !here;
  },

  canPlant(key) {
    if (!key) return false;
    const d = PLANTS[key];
    if (!d) return false;
    if (this.level && !this.level.seeds.includes(key)) return false;   // 本关没带这张卡
    if ((this.cooldowns[key] || 0) > 0) return false;
    return this.sun >= d.cost;
  },

  plantAt(col, row, key) {
    if (!this.canPlant(key)) return false;
    if (!this.canPlaceAt(key, col, row)) return false;
    const here = this.grid[row][col];

    // 墓碑吞噬者：吃掉墓碑，不吃格子
    if (key === 'gravesbuster') {
      const gv = this.graveAt(col, row);
      if (gv) {
        gv.eaten = true;
        this.addParticle(gv.x, gv.y, 'dust', 12);
      }
      this.sun -= PLANTS[key].cost;
      this.cooldowns[key] = PLANTS[key].cd;
      Audio.plant();
      return true;
    }

    // 南瓜头罩在已有植物上
    if (key === 'pumpkin' && here) {
      here.pumpkin = { hp: PLANTS.pumpkin.hp, maxHp: PLANTS.pumpkin.hp };
      this.sun -= PLANTS[key].cost;
      this.cooldowns[key] = PLANTS[key].cd;
      Audio.plant();
      this.addParticle(here.x, here.y, 'dust', 6);
      return true;
    }

    const p = new Plant(key, col, row);
    if (here && here.key === 'flowerpot') p.potted = true;
    if (here && here.key === 'lilypad') p.padded = true;
    this.grid[row][col] = p;
    this.plants.push(p);
    this.sun -= PLANTS[key].cost;
    this.cooldowns[key] = PLANTS[key].cd;
    Audio.plant();
    this.addParticle(p.x, p.y + 20, 'dust', 7);
    return true;
  },

  removeAt(col, row) {
    if (!inGrid(col, row)) return;
    // 铲墓碑 = 清掉墓碑
    const gv = this.graveAt(col, row);
    if (gv) {
      gv.eaten = true;
      this.addParticle(gv.x, gv.y, 'dust', 10);
      Audio.shovel();
      return;
    }
    const p = this.grid[row][col];
    if (!p) return;
    // 先铲掉南瓜头，植物还在
    if (p.pumpkin) {
      p.pumpkin = null;
      this.addParticle(p.x, p.y - 4, 'leaf', 6);
      Audio.shovel();
      return;
    }
    p.dead = true;
    this.grid[row][col] = null;
    Audio.shovel();
  },

  /* -------------------- 查询 -------------------- */
  rowHasZombie(row, fromX) {
    for (const z of this.zombies) {
      if (z.row === row && !z.dead && !z.charmed && z.state !== 'dying' && z.animX > fromX - 20) return true;
    }
    return false;
  },

  zombieHitByPea(row, x) {
    for (const z of this.zombies) {
      if (z.row !== row || z.dead || z.charmed || z.state === 'dying') continue;
      const zx = z.animX;
      if (x > zx - 26 && x < zx + 22) return z;
    }
    return null;
  },

  nearestZombie(row, x, maxDist) {
    let best = null, bd = maxDist;
    for (const z of this.zombies) {
      if (z.row !== row || z.dead || z.charmed || z.state === 'dying') continue;
      const d = z.animX - x;
      if (d > -20 && d < bd) { bd = d; best = z; }
    }
    return best;
  },

  /* 香蒲用：不限行，找最近的僵尸 */
  nearestZombieAny(x) {
    let best = null, bd = 1e9;
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      const d = z.animX - x;
      if (d > -20 && d < bd) { bd = d; best = z; }
    }
    return best;
  },

  zombieOnCell(col, row) {
    for (const z of this.zombies) {
      if (z.row !== row || z.dead || z.charmed || z.state === 'dying') continue;
      const c = colAt(z.animX - 12);
      if (c === col) return z;
    }
    return null;
  },

  /* -------------------- 战斗效果 -------------------- */
  firePea(src, row, x, y, delay) {
    const d = src.def;
    this.peas.push(new Projectile(x, y, row, d.dmg, !!d.slow, delay));
  },

  /* 投手抛射 */
  fireLob(src, target) {
    const d = src.def;
    const dur = 0.8;
    const tx = target.animX - (target.state === 'walk' ? target.speed * dur : 0);
    const butter = !!d.butter && Math.random() < 0.25;
    this.lobs.push(new LobShot(
      src.x + 6, src.y - 36, tx, rowCenterY(target.row) + 4, target.row, d.dmg,
      {
        splash: !!d.splash,
        butter,
        kind: d.splash ? 'melon' : butter ? 'butter' : 'cabbage',
        dur,
        arc: d.splash ? 110 : 92,
      },
    ));
  },

  /* 大喷菇：孢子云穿透护甲 */
  fumeCloud(src) {
    const d = src.def;
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      if (z.row !== src.row) continue;
      const dx = z.animX - src.x;
      if (dx > -30 && dx < CFG.CELL_W * 3.4) z.hurt(d.dmg, false, true);
    }
    this.burst(src.x + 62, src.y - 14, 'purple', 6);
  },

  /* 寒冰菇：全场冻结 */
  freezeAll() {
    this.flashScreen = 0.30;
    this.shake = Math.max(this.shake, 5);
    if (Audio.freeze) Audio.freeze();
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      z.frozenT = 8;
      z.slowT = 8;
      this.burst(z.animX, z.y - 40, 'ice', 4);
    }
  },

  /* 毁灭菇：大范围爆炸 + 弹坑 */
  doomAt(x, y, rCells) {
    const r = CFG.CELL_W * rCells;
    this.burst(x, y, 'fire', 40);
    this.shake = Math.max(this.shake, 16);
    this.flashScreen = 0.46;
    Audio.boom();
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      if (Math.abs(z.animX - x) < r && Math.abs(rowCenterY(z.row) - y) < r * 0.9) z.hurt(2400, false);
    }
    for (const p of this.plants) {
      if (p.dead) continue;
      if (Math.abs(p.x - x) < r * 0.8 && Math.abs(p.y - y) < r * 0.8) p.hurt(9999);
    }
    const c0 = colAt(x), r0 = Math.floor((y - CFG.GRID_Y) / CFG.CELL_H);
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        const c = c0 + dc, rr = r0 + dr;
        if (inGrid(c, rr)) this.craters.push({ col: c, row: rr, t: 45, x: cellCenter(c, rr).x, y: cellCenter(c, rr).y });
      }
    }
  },

  addParticle(x, y, kind, n) {
    this.particles.push(new Particle(x, y, kind, n));
  },

  burst(x, y, kind, n) {
    this.addParticle(x, y, kind, n);
  },

  explodeAt(x, y, radius, dmg) {
    this.burst(x, y, 'fire', 26);
    this.shake = Math.max(this.shake, 9);
    this.flashScreen = 0.28;
    Audio.boom();
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      const dx = z.animX - x, dy = (rowCenterY(z.row)) - y;
      if (Math.abs(dx) < radius + 26 && Math.abs(dy) < radius + 40) {
        z.hurt(dmg, false);
      }
    }
  },

  cherryBoom(x, y) {
    this.explodeAt(x, y, CFG.CELL_W * 1.5, 1800);
  },

  jalapenoAt(row, x) {
    this.burst(x, rowCenterY(row), 'fire', 30);
    this.shake = Math.max(this.shake, 11);
    this.flashScreen = 0.34;
    Audio.boom();
    for (const z of this.zombies) {
      if (z.row === row && !z.dead && !z.charmed) z.hurt(1800, false);
    }
    // 同行僵尸全灭，植物保留（原版行为）
  },

  /* -------------------- 结算 -------------------- */
  win() {
    if (this.state !== 'game') return;
    this.state = 'win';
    Audio.stopMusic();
    Audio.win();
    Progress.clear(this.level.id);
    Progress.unlock(this.levelIndex + 1);
    this.killedTotal += this.killed;
    UI.showResult(true, this.level, this.killed);
  },

  lose() {
    if (this.state !== 'game') return;
    this.state = 'lose';
    Audio.stopMusic();
    Audio.lose();
    UI.showResult(false, this.level, this.killed);
  },

  /* -------------------- 主更新 -------------------- */
  update(dt) {
    if (this.state !== 'game') {
      this.time += dt;
      return;
    }
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.flashScreen > 0) this.flashScreen -= dt * 1.6;
    if (this.banner.t > 0) this.banner.t -= dt;

    // 冷却
    for (const k in this.cooldowns) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }

    // 天空阳光（夜晚不掉）
    if (this.scene.skySun) {
      this.skySunTimer -= dt;
      if (this.skySunTimer <= 0) {
        this.spawnSkySun();
        this.skySunTimer = CFG.SUN_SKY_MIN + Math.random() * (CFG.SUN_SKY_MAX - CFG.SUN_SKY_MIN);
      }
    }

    // 墓碑冒僵尸
    for (const gv of this.graves) {
      if (gv.eaten || gv.spawned) continue;
      gv.spawnAt -= dt;
      if (gv.spawnAt <= 0) {
        gv.spawned = true;
        this.spawnZombie('normal', gv.row);
        const z = this.zombies[this.zombies.length - 1];
        if (z) z.x = gv.x + 6;
        this.addParticle(gv.x, gv.y, 'dust', 9);
        Audio.zombieDie();
      }
    }

    this.updateWaves(dt);

    for (const p of this.plants) {
      if (p.dead) continue;
      p.update(dt, this);
      if (p.dead && this.grid[p.row][p.col] === p) this.grid[p.row][p.col] = null;
    }
    for (const z of this.zombies) {
      if (z.state !== 'dying') z.update(dt, this);
      else z.dyingT += dt;
    }
    for (const pr of this.peas) pr.update(dt, this);
    for (const lb of this.lobs) lb.update(dt, this);
    for (const s of this.suns) s.update(dt, this);
    for (const pa of this.particles) pa.update(dt);

    // 弹坑消退
    for (const c of this.craters) {
      if (c.t > 0) c.t -= dt;
    }

    // 割草机
    for (const m of this.mowers) {
      if (m.used) continue;
      if (!m.active) {
        for (const z of this.zombies) {
          if (z.row !== m.row || z.dead || z.charmed || z.state === 'dying') continue;
          if (z.animX < CFG.GRID_X - 8) {
            m.active = true;
            Audio.mower();
            break;
          }
        }
      } else {
        m.x += CFG.MOWER_SPEED * dt;
        for (const z of this.zombies) {
          if (z.row !== m.row || z.dead || z.charmed || z.state === 'dying') continue;
          if (z.animX < m.x + 34 && z.animX > m.x - 60) z.hurt(9999, false);
        }
        if (m.x > CFG.W + 40) {
          m.active = false;
          m.used = true;
        }
      }
    }

    // 失败判定（被策反的僵尸不算）
    for (const z of this.zombies) {
      if (z.dead || z.charmed || z.state === 'dying') continue;
      if (z.animX < 62) {
        const m = this.mowers.find(mm => mm.row === z.row && !mm.used);
        if (!m) { this.lose(); return; }
      }
    }

    // 清理
    this.plants = this.plants.filter(p => !p.dead);
    this.zombies = this.zombies.filter(z => {
      if (z.state === 'dying' && z.dyingT > 0.95) {
        this.killed++;
        return false;
      }
      return !(z.dead && z.state !== 'dying');
    });
    this.peas = this.peas.filter(p => !p.dead);
    this.lobs = this.lobs.filter(l => !l.dead);
    this.craters = this.craters.filter(c => c.t > 0);
    this.suns = this.suns.filter(s => !s.dead);
    this.particles = this.particles.filter(p => !p.dead);
  },

  /* -------------------- 渲染 -------------------- */
  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    ctx.drawImage(this.bg, 0, 0);

    if (this.state !== 'title' && this.level) {
      this.drawMowers(ctx);
      this.drawGraves(ctx);
      this.drawCraters(ctx);
      this.drawGridHighlight(ctx);
      this.drawPlants(ctx);
      this.drawZombies(ctx);
      this.drawPeas(ctx);
      this.drawLobs(ctx);
      this.drawSuns(ctx);
      this.drawParticles(ctx);
      this.drawNightTint(ctx);
      this.drawFogLayer(ctx);
      this.drawPlantPreview(ctx);
      this.drawPostFx(ctx);
      UI.drawTopBar(ctx);
      UI.drawWaveProgress(ctx);
      this.drawSceneTag(ctx);
      this.drawBanner(ctx);
    }
    ctx.restore();

    if (this.flashScreen > 0) {
      ctx.fillStyle = `rgba(255,240,200,${Math.min(0.5, this.flashScreen)})`;
      ctx.fillRect(0, 0, CFG.W, CFG.H);
    }
  },

  /* -------------------- 后期：暖光 + 暗角 + 颗粒 -------------------- */
  getOverlay() {
    if (this.overlay) return this.overlay;
    const c = document.createElement('canvas');
    c.width = CFG.W;
    c.height = CFG.H;
    const g = c.getContext('2d');

    // 左上暖阳光
    const sun = g.createRadialGradient(CFG.GRID_X + 90, CFG.GRID_Y + 40, 20, CFG.GRID_X + 150, CFG.GRID_Y + 120, 640);
    sun.addColorStop(0, 'rgba(255,246,190,0.16)');
    sun.addColorStop(0.45, 'rgba(255,240,170,0.05)');
    sun.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, CFG.W, CFG.H);

    // 四周暗角
    const vig = g.createRadialGradient(CFG.W / 2, CFG.H * 0.55, 220, CFG.W / 2, CFG.H * 0.55, 620);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.72, 'rgba(10,24,4,0.10)');
    vig.addColorStop(1, 'rgba(8,20,4,0.34)');
    g.fillStyle = vig;
    g.fillRect(0, 0, CFG.W, CFG.H);

    // 极轻颗粒，避免大面积纯色发假
    const img = g.getImageData(0, 0, CFG.W, CFG.H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 10;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
    g.putImageData(img, 0, 0);

    this.overlay = c;
    return c;
  },

  drawPostFx(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 78, CFG.W, CFG.H - 78);      // 顶栏另外处理，不吃暗角
    ctx.clip();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(this.getOverlay(), 0, 0);
    ctx.restore();
  },

  drawGraves(ctx) {
    if (!this.graves || !this.graves.length) return;
    for (const gv of this.graves) {
      if (gv.eaten) continue;
      ctx.save();
      ctx.translate(gv.x, gv.y + 30);
      // 土堆
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 9, 0, 0, 7);
      ctx.fillStyle = 'rgba(40,26,12,0.5)';
      ctx.fill();
      // 石碑
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(-17, -30);
      ctx.arc(0, -30, 17, Math.PI, 0);
      ctx.lineTo(17, 0);
      ctx.closePath();
      const stone = ctx.createLinearGradient(-17, -46, 17, 0);
      stone.addColorStop(0, '#A8AEB4');
      stone.addColorStop(1, '#5E666C');
      ctx.fillStyle = stone;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(28,22,12,0.55)';
      ctx.stroke();
      // 十字
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(0, -16);
      ctx.moveTo(-7, -31);
      ctx.lineTo(7, -31);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(40,46,52,0.5)';
      ctx.lineCap = 'round';
      ctx.stroke();
      // 裂缝
      ctx.beginPath();
      ctx.moveTo(-9, -12);
      ctx.lineTo(-4, -6);
      ctx.lineTo(-8, 0);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(30,34,38,0.45)';
      ctx.stroke();
      ctx.restore();
    }
  },

  drawNightTint(ctx) {
    if (!this.scene || !this.scene.night) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(128,148,208,0.62)';
    ctx.fillRect(0, CFG.GRID_Y, CFG.W, CFG.CELL_H * CFG.ROWS);
    ctx.restore();
  },

  drawFogLayer(ctx) {
    if (!this.scene || !this.scene.fog) return;
    ctx.save();
    // 基础雾：只盖草坪，左侧约两列可见，向右渐浓（原版行为）
    const fx0 = CFG.GRID_X + CFG.CELL_W * 2.2;
    const base = ctx.createLinearGradient(fx0 - 110, 0, fx0 + 240, 0);
    base.addColorStop(0, 'rgba(228,234,228,0)');
    base.addColorStop(0.45, 'rgba(236,242,236,0.42)');
    base.addColorStop(1, 'rgba(244,248,244,0.66)');
    ctx.fillStyle = base;
    ctx.fillRect(fx0 - 110, CFG.GRID_Y, CFG.W - fx0 + 110, CFG.CELL_H * CFG.ROWS);

    // 飘动的雾团（裁剪在草坪内，不飘到顶栏和房子上）
    ctx.beginPath();
    ctx.rect(CFG.GRID_X, CFG.GRID_Y, CFG.W - CFG.GRID_X, CFG.CELL_H * CFG.ROWS);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      const x = ((this.time * 14 + i * 190) % 1100) - 140 + CFG.GRID_X;
      const y = 120 + i * 92 + Math.sin(this.time * 0.6 + i) * 16;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 165);
      g.addColorStop(0, 'rgba(240,244,238,0.30)');
      g.addColorStop(1, 'rgba(240,244,238,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 165, 0, 7);
      ctx.fill();
    }
    ctx.restore();

    // 路灯花照亮（在雾裁剪之外单独挖亮，圆光可以照到雾的边界）
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const p of this.plants) {
      if (p.key !== 'plantern' || p.dead) continue;
      const g = ctx.createRadialGradient(p.x, p.y - 20, 8, p.x, p.y - 20, 120);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 20, 120, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  },

  drawSceneTag(ctx) {
    if (!this.scene) return;
    ctx.save();
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,250,230,0.72)';
    ctx.fillText(`${this.scene.name} · ${this.level.id}`, 12, 566);
    ctx.restore();
  },

  drawMowers(ctx) {
    for (const m of this.mowers) {
      if (m.used) continue;
      Art.drawMower(ctx, m.x, rowCenterY(m.row) + 24, {
        t: this.time, spin: m.active,
      });
    }
  },

  drawGridHighlight(ctx) {
    if (!this.selected && !this.shovel) return;
    const { col, row } = this.hover;
    if (!inGrid(col, row)) return;
    const x = CFG.GRID_X + col * CFG.CELL_W;
    const y = CFG.GRID_Y + row * CFG.CELL_H;
    const occupied = !!this.grid[row][col] || !!this.graveAt(col, row);
    ctx.save();
    ctx.fillStyle = this.shovel
      ? (occupied ? 'rgba(255,120,80,0.28)' : 'rgba(255,255,255,0.08)')
      : (occupied ? 'rgba(255,80,60,0.22)' : 'rgba(255,255,255,0.26)');
    ctx.fillRect(x, y, CFG.CELL_W, CFG.CELL_H);
    ctx.strokeStyle = occupied ? 'rgba(255,90,70,0.8)' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, CFG.CELL_W - 2, CFG.CELL_H - 2);
    ctx.restore();
  },

  drawPlants(ctx) {
    // 按行排序，下面的行盖住上面的行
    const list = this.plants.slice().sort((a, b) => a.row - b.row);
    for (const p of list) p.draw(ctx);
  },

  drawZombies(ctx) {
    const list = this.zombies.slice().sort((a, b) => a.row - b.row || b.animX - a.animX);
    for (const z of list) z.draw(ctx);
  },

  drawPeas(ctx) {
    for (const p of this.peas) p.draw(ctx);
  },

  drawLobs(ctx) {
    for (const l of this.lobs) l.draw(ctx);
  },

  /* 毁灭菇留下的焦土弹坑 */
  drawCraters(ctx) {
    if (!this.craters || !this.craters.length) return;
    for (const c of this.craters) {
      if (c.t <= 0) continue;
      const fade = Math.min(1, c.t / 3);
      ctx.save();
      ctx.globalAlpha = 0.5 * fade;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 26, 30, 13, 0, 0, 7);
      ctx.fillStyle = '#2A1E12';
      ctx.fill();
      ctx.globalAlpha = 0.28 * fade;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 26, 20, 8, 0, 0, 7);
      ctx.fillStyle = '#000';
      ctx.fill();
      ctx.restore();
    }
  },

  drawSuns(ctx) {
    for (const s of this.suns) s.draw(ctx);
  },

  drawParticles(ctx) {
    for (const p of this.particles) p.draw(ctx);
  },

  drawPlantPreview(ctx) {
    if (!this.selected) return;
    const { col, row } = this.hover;
    if (!inGrid(col, row)) return;
    const ok = this.canPlant(this.selected) && this.canPlaceAt(this.selected, col, row);
    if (this.grid[row][col] || this.graveAt(col, row)) return;
    const c = cellCenter(col, row);
    Art.drawPlant(ctx, this.selected, c.x, c.y, {
      t: this.time, alpha: ok ? 0.62 : 0.28, scale: 0.95,
    });
  },

  drawBanner(ctx) {
    if (this.banner.t <= 0) return;
    const a = Math.min(1, this.banner.t / 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 描边大字
    ctx.font = 'bold 42px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(30,60,10,0.85)';
    ctx.strokeText(this.banner.text, CFG.W / 2, 258);
    const grd = ctx.createLinearGradient(0, 228, 0, 288);
    grd.addColorStop(0, '#FFE97A');
    grd.addColorStop(1, '#F5A623');
    ctx.fillStyle = grd;
    ctx.fillText(this.banner.text, CFG.W / 2, 258);

    if (this.banner.sub) {
      ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(30,60,10,0.8)';
      ctx.strokeText(this.banner.sub, CFG.W / 2, 300);
      ctx.fillStyle = '#FFF6D8';
      ctx.fillText(this.banner.sub, CFG.W / 2, 300);
    }
    ctx.restore();
  },

  /* -------------------- 输入 -------------------- */
  toCanvas(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * CFG.W;
    const y = (e.clientY - rect.top) / rect.height * CFG.H;
    return { x, y };
  },

  bindInput() {
    const cv = this.canvas;

    cv.addEventListener('mousemove', (e) => {
      const { x, y } = this.toCanvas(e);
      this.mouse.x = x; this.mouse.y = y; this.mouse.in = true;
      this.hover.col = colAt(x);
      this.hover.row = rowAt(y);

      // 卡片悬停
      UI.hoverSeed = -1;
      if (y < 80) {
        for (let i = 0; i < UI.seedRects.length; i++) {
          const r = UI.seedRects[i];
          if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
            UI.hoverSeed = i;
            break;
          }
        }
      }
    });
    cv.addEventListener('mouseleave', () => {
      this.mouse.in = false;
      this.hover.col = -1; this.hover.row = -1;
      UI.hoverSeed = -1;
    });

    cv.addEventListener('click', (e) => {
      const { x, y } = this.toCanvas(e);
      if (this.state !== 'game') return;

      // 1) 收阳光（优先）
      for (let i = this.suns.length - 1; i >= 0; i--) {
        if (this.suns[i].hitTest(x, y) && this.suns[i].state !== 'collect') {
          this.collectSun(this.suns[i]);
          return;
        }
      }

      // 2) UI 区
      if (y < 80) { UI.clickTopBar(x, y); return; }

      // 3) 草坪操作
      const col = colAt(x), row = rowAt(y);
      if (!inGrid(col, row)) return;

      if (this.shovel) {
        this.removeAt(col, row);
        this.shovel = false;
        return;
      }
      if (this.selected) {
        if (this.plantAt(col, row, this.selected)) {
          this.selected = null;
        } else {
          if (this.grid[row][col]) Audio.deny();
        }
      }
    });

    // 右键取消选择
    cv.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.selected = null;
      this.shovel = false;
    });

    // 键盘
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.state === 'game') UI.togglePause();
        else if (this.state === 'paused') UI.togglePause();
      }
      if (this.state !== 'game') return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 9 && this.level) {
        const k = this.level.seeds[n - 1];
        if (k) { this.selected = this.canPlant(k) ? k : null; this.shovel = false; }
      }
      if (e.key === '0' && this.level) {
        const k = this.level.seeds[9];
        if (k) { this.selected = this.canPlant(k) ? k : null; this.shovel = false; }
      }
    });
  },
};
