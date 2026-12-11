/* =========================================================================
 *  ui.js — 顶栏卡槽 / 阳光计数 / 波次进度 / 菜单与结算
 * ========================================================================= */
'use strict';

/* ------------------------------------------------------------------ */
/*  存档                                                               */
/* ------------------------------------------------------------------ */
const Progress = {
  KEY: 'pvz2_save_v1',
  data: { unlocked: 0, cleared: {}, best: {} },

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const d = JSON.parse(raw);
        this.data = Object.assign(this.data, d);
      }
    } catch (e) { /* ignore */ }
    return this.data;
  },
  save() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* ignore */ }
  },
  unlock(i) {
    if (i > this.data.unlocked) {
      this.data.unlocked = Math.min(i, LEVELS.length - 1);
      this.save();
    }
  },
  clear(id) {
    this.data.cleared[id] = true;
    this.save();
  },
  isCleared(id) { return !!this.data.cleared[id]; },
  /* 每关记住上次携带的植物卡（选卡界面预填） */
  getLoadout(id) { return this.data.loadouts ? this.data.loadouts[id] : null; },
  setLoadout(id, keys) {
    if (!this.data.loadouts) this.data.loadouts = {};
    this.data.loadouts[id] = keys;
    this.save();
  },
  reset() {
    this.data = { unlocked: 0, cleared: {}, best: {}, loadouts: {} };
    this.save();
  },
};

/* 卡片图标的缩放与上移（矮小植物放大并上移，避免被价格条裁掉） */
const ICON_SIZE = {
  _default: 0.56,
  lilypad: 0.85, spikeweed: 1.0, potatomine: 0.95, flowerpot: 1.0,
  puffshroom: 1.05, sunshroom: 1.0, hypnoshroom: 1.05,
  iceshroom: 1.05, doomshroom: 0.9, fumeshroom: 0.78,
  gravesbuster: 0.85, squash: 0.95, garlic: 1.0,
  pumpkin: 0.75, marigold: 0.95, chomper: 0.82, cherrybomb: 0.9,
  tallnut: 0.5, threepeater: 0.5, torchwood: 0.6,
  cabbagepult: 0.72, kernelpult: 0.72, melonpult: 0.62,
  cattail: 0.85, plantern: 0.9, jalapeno: 0.8,
};
const ICON_LIFT = { lilypad: 6, spikeweed: 6, potatomine: 8, flowerpot: 2 };

/* ------------------------------------------------------------------ */
/*  UI                                                                 */
/* ------------------------------------------------------------------ */
const UI = {
  seedRects: [],
  shovelRect: { x: 640, y: 8, w: 46, h: 70 },
  sunDisplay: 0,
  sunPulse: 0,
  hoverSeed: -1,
  paused: false,

  init() {
    Progress.load();
    this.buildLevelList();
    this.bindSeedSelect();
  },

  /* -------------------- 卡槽布局 -------------------- */
  buildSeedBar() {
    this.seedRects = [];
    const seeds = Game.level ? Game.level.seeds : [];
    for (let i = 0; i < seeds.length; i++) {
      this.seedRects.push({
        x: CFG.SEED_X0 + i * CFG.SEED_STEP,
        y: CFG.SEED_Y,
        w: CFG.SEED_W,
        h: CFG.SEED_H,
        key: seeds[i],
      });
    }
    // 铲子紧跟卡槽（原版行为）
    this.shovelRect = {
      x: CFG.SEED_X0 + seeds.length * CFG.SEED_STEP + 10,
      y: CFG.SEED_Y, w: 46, h: 70,
    };
    this.sunDisplay = Game.sun;
  },

  pulseSun() {
    this.sunPulse = 1;
  },

  /* -------------------- 顶栏 -------------------- */
  drawTopBar(ctx) {
    this.drawSunCounter(ctx);
    this.drawSeedRail(ctx);
    for (let i = 0; i < this.seedRects.length; i++) this.drawSeed(ctx, this.seedRects[i], i);
    this.drawShovel(ctx);
  },

  /* 卡槽底下的深色凹槽，卡片像插在木板的槽里 */
  drawSeedRail(ctx) {
    if (!this.seedRects.length) return;
    const first = this.seedRects[0];
    const last = this.seedRects[this.seedRects.length - 1];
    const x0 = first.x - 6;
    const x1 = this.shovelRect.x + this.shovelRect.w + 5;
    const y = last.y + last.h - 8;
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + 9);
    g.addColorStop(0, '#33200C');
    g.addColorStop(0.5, '#4E3115');
    g.addColorStop(1, '#6A4522');
    ctx.fillStyle = g;
    ctx.beginPath();
    this.roundRect(ctx, x0, y, x1 - x0, 9, 4);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(24,12,2,0.7)';
    ctx.stroke();
    // 槽口高光（卡片坐进去的那道亮边）
    ctx.fillStyle = 'rgba(255,214,150,0.20)';
    ctx.fillRect(x0 + 3, y + 6.6, x1 - x0 - 6, 1.4);
    ctx.restore();
  },

  drawSunCounter(ctx) {
    const target = Game.sun;
    this.sunDisplay += (target - this.sunDisplay) * 0.22;
    if (Math.abs(target - this.sunDisplay) < 0.6) this.sunDisplay = target;

    const x = 10, y = 6, w = 86, h = 68;
    ctx.save();
    // 投影
    ctx.beginPath();
    this.roundRect(ctx, x + 1, y + 2, w, h, 12);
    ctx.fillStyle = 'rgba(48,28,8,0.35)';
    ctx.fill();
    // 木牌主体
    ctx.beginPath();
    this.roundRect(ctx, x, y, w, h, 12);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#FBEED0');
    g.addColorStop(0.45, '#EBD5A8');
    g.addColorStop(1, '#C9A771');
    ctx.fillStyle = g;
    ctx.fill();
    // 内圈高光
    ctx.beginPath();
    this.roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 9);
    ctx.strokeStyle = 'rgba(255,255,240,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 外描边
    ctx.beginPath();
    this.roundRect(ctx, x, y, w, h, 12);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#6B4A22';
    ctx.stroke();
    ctx.beginPath();
    this.roundRect(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 10.4);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(255,244,210,0.35)';
    ctx.stroke();

    // 阳光图标
    const p = this.sunPulse;
    ctx.save();
    ctx.shadowColor = 'rgba(255,220,90,0.75)';
    ctx.shadowBlur = 10 + p * 14;
    Art.drawSun(ctx, x + 30, y + 27, 15 * (1 + p * 0.22), Game.time, {});
    ctx.restore();
    if (this.sunPulse > 0) this.sunPulse = Math.max(0, this.sunPulse - 0.06);

    // 数字（原版是深棕色数字）
    ctx.font = 'bold 25px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,250,230,0.75)';
    ctx.strokeText(String(Math.round(this.sunDisplay)), x + 30, y + 54);
    ctx.fillStyle = '#4A3210';
    ctx.fillText(String(Math.round(this.sunDisplay)), x + 30, y + 54);
    ctx.restore();
  },

  drawSeed(ctx, r, idx) {
    const key = r.key;
    if (!key) return;
    const d = PLANTS[key];
    const idleKey = Game.canPlant(key);
    const cdLeft = Game.cooldowns[key] || 0;
    const cdRatio = Math.min(1, cdLeft / d.cd);
    const sel = Game.selected === key;
    const hov = idx !== undefined && this.hoverSeed === idx;

    ctx.save();
    const oy = sel ? -6 : (hov ? -2 : 0);

    // 投影
    ctx.beginPath();
    this.roundRect(ctx, r.x + 1, r.y + oy + 2.5, r.w, r.h, 7);
    ctx.fillStyle = 'rgba(52,32,10,0.32)';
    ctx.fill();

    // 卡片纸底
    ctx.beginPath();
    this.roundRect(ctx, r.x, r.y + oy, r.w, r.h, 7);
    const g = ctx.createLinearGradient(0, r.y + oy, 0, r.y + oy + r.h);
    g.addColorStop(0, sel ? '#FBF0D4' : '#F2E2BE');
    g.addColorStop(0.45, '#DFC795');
    g.addColorStop(1, '#BA9A64');
    ctx.fillStyle = g;
    ctx.fill();

    // 纸面纹理（横向极淡条纹）
    ctx.save();
    ctx.beginPath();
    this.roundRect(ctx, r.x, r.y + oy, r.w, r.h, 7);
    ctx.clip();
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(120,92,50,0.035)';
      ctx.fillRect(r.x, r.y + oy + i * 4, r.w, 2);
    }
    ctx.restore();

    // 内圈高光边（原版的金线）
    ctx.beginPath();
    this.roundRect(ctx, r.x + 2.2, r.y + oy + 2.2, r.w - 4.4, r.h - 4.4, 5.6);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(255,238,178,0.85)';
    ctx.stroke();

    // 外描边
    ctx.beginPath();
    this.roundRect(ctx, r.x, r.y + oy, r.w, r.h, 7);
    ctx.lineWidth = sel ? 2.8 : 2;
    ctx.strokeStyle = sel ? '#FFD34D' : '#7A5426';
    ctx.stroke();

    // 选中光晕
    if (sel) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,214,74,0.95)';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = 'rgba(255,226,110,0.95)';
      ctx.stroke();
      ctx.restore();
    } else if (hov) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,240,180,0.55)';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = 'rgba(255,248,214,0.7)';
      ctx.stroke();
      ctx.restore();
    }

    // 植物图标（裁剪在卡片内，矮小植物用专属缩放）
    ctx.save();
    ctx.beginPath();
    this.roundRect(ctx, r.x + 2, r.y + oy + 2, r.w - 4, r.h - 19, 5);
    ctx.clip();
    const s = ICON_SIZE[key] || ICON_SIZE._default;
    const lift = ICON_LIFT[key] || 0;
    Art.drawPlant(ctx, key, r.x + r.w / 2, r.y + oy + 52 - lift - 38 * s, {
      t: Game.time, scale: s * (sel ? 1.04 : 1),
    });
    ctx.restore();

    // 价格区（原版样式：米色底 + 深棕数字，不用黑条）
    const barY = r.y + oy + r.h - 17;
    ctx.beginPath();
    this.roundRect(ctx, r.x + 2.5, barY, r.w - 5, 14, 3.5);
    const bg = ctx.createLinearGradient(0, barY, 0, barY + 14);
    bg.addColorStop(0, '#FCF3DC');
    bg.addColorStop(1, '#E7D3A8');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = 'rgba(122,84,38,0.5)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,86,40,0.16)';
    ctx.fillRect(r.x + 3.4, barY + 0.7, r.w - 6.8, 1.4);
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = idleKey ? '#4A3814' : '#9A3222';
    ctx.fillText(String(d.cost), r.x + r.w / 2, barY + 7.5);

    // 冷却遮罩
    if (cdRatio > 0) {
      const hh = (r.h - 2) * cdRatio;
      ctx.save();
      ctx.beginPath();
      this.roundRect(ctx, r.x + 1, r.y + oy + 1, r.w - 2, r.h - 2, 6);
      ctx.clip();
      ctx.fillStyle = 'rgba(20,30,40,0.55)';
      ctx.fillRect(r.x, r.y + oy + 1, r.w, hh);
      ctx.restore();

      // 剩余秒数
      ctx.font = 'bold 15px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(Math.ceil(cdLeft), r.x + r.w / 2, r.y + oy + r.h / 2);
      ctx.fillStyle = '#fff';
      ctx.fillText(Math.ceil(cdLeft), r.x + r.w / 2, r.y + oy + r.h / 2);
    } else if (!idleKey) {
      // 阳光不足：整体压暗
      ctx.save();
      ctx.beginPath();
      this.roundRect(ctx, r.x + 1, r.y + oy + 1, r.w - 2, r.h - 2, 6);
      ctx.clip();
      ctx.fillStyle = 'rgba(20,20,30,0.42)';
      ctx.fillRect(r.x, r.y + oy, r.w, r.h);
      ctx.restore();
    }
    ctx.restore();
  },

  drawShovel(ctx) {
    const r = this.shovelRect;
    const sel = Game.shovel;
    ctx.save();
    ctx.beginPath();
    this.roundRect(ctx, r.x, r.y, r.w, r.h, 7);
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, '#F2E3C2');
    g.addColorStop(1, '#C9AC7C');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = sel ? 3 : 2;
    ctx.strokeStyle = sel ? '#FFD34D' : '#6B4A22';
    ctx.stroke();

    // 铲子图标
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2 - 2);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(-2, -20);
    ctx.lineTo(2, -20);
    ctx.lineTo(2, 2);
    ctx.lineTo(-2, 2);
    ctx.closePath();
    ctx.fillStyle = '#9A6B3A';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#5A3A18';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.quadraticCurveTo(0, 22, 9, 2);
    ctx.closePath();
    ctx.fillStyle = '#C8CDD4';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -20);
    ctx.lineTo(6, -20);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7A5228';
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  },

  clickTopBar(x, y) {
    // 铲子
    const sr = this.shovelRect;
    if (x > sr.x && x < sr.x + sr.w && y > sr.y && y < sr.y + sr.h) {
      Game.shovel = !Game.shovel;
      Game.selected = null;
      return;
    }
    for (const r of this.seedRects) {
      if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) {
        if (Game.canPlant(r.key)) {
          Game.selected = Game.selected === r.key ? null : r.key;
          Game.shovel = false;
          Audio.tone(700, 0.06, 'sine', 0.07, 900);
        } else {
          Audio.deny();
        }
        return;
      }
    }
  },

  /* -------------------- 波次进度条 -------------------- */
  drawWaveProgress(ctx) {
    if (!Game.level) return;
    const total = Game.totalWaves;
    const cur = Math.min(Game.waveIndex, total);
    const x = 596, y = 566, w = 186, h = 14;
    ctx.save();
    // 底槽
    ctx.beginPath();
    this.roundRect(ctx, x, y, w, h, 7);
    ctx.fillStyle = 'rgba(30,50,15,0.55)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,240,200,0.55)';
    ctx.stroke();

    // 进度
    const p = total ? cur / total : 0;
    if (p > 0) {
      ctx.beginPath();
      this.roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * p), h - 4, 5);
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, '#8ED44B');
      g.addColorStop(1, '#4FA020');
      ctx.fillStyle = g;
      ctx.fill();
    }
    // 旗帜标记
    for (const frac of [0.5, 1]) {
      const fx = x + w * frac;
      ctx.beginPath();
      ctx.moveTo(fx, y - 9);
      ctx.lineTo(fx, y + 1);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FFE9A8';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(fx, y - 9);
      ctx.lineTo(fx + 10, y - 6);
      ctx.lineTo(fx, y - 2);
      ctx.closePath();
      ctx.fillStyle = frac === 1 ? '#E24B3A' : '#E8A33A';
      ctx.fill();
    }

    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(255,250,230,0.92)';
    ctx.fillText(`第 ${cur} / ${total} 波`, x + w, y - 12);
    ctx.restore();
  },

  /* -------------------- 工具 -------------------- */
  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },

  /* -------------------- DOM 面板 -------------------- */
  el(id) { return document.getElementById(id); },

  showMenu() {
    this.el('menu').classList.remove('hidden');
    this.el('seed-select').classList.add('hidden');
    this.el('panel').classList.add('hidden');
    this.el('menu-title').textContent = '植物大战僵尸';
    this.buildLevelList();
    document.body.classList.add('in-menu');
    document.body.classList.remove('in-game');
  },

  showGame() {
    this.el('menu').classList.add('hidden');
    this.el('panel').classList.add('hidden');
    document.body.classList.remove('in-menu');
    document.body.classList.add('in-game');
    this.paused = false;
  },

  buildLevelList() {
    const wrap = this.el('level-list');
    if (!wrap) return;
    wrap.innerHTML = '';

    const worlds = [...new Set(LEVELS.map(l => l.world))];
    for (const w of worlds) {
      const list = LEVELS.map((lv, i) => ({ lv, i })).filter(o => o.lv.world === w);

      const row = document.createElement('div');
      row.className = 'world-row';

      const name = document.createElement('div');
      name.className = 'world-name';
      name.textContent = list[0].lv.title;
      row.appendChild(name);

      const grid = document.createElement('div');
      grid.className = 'world-grid';

      for (const { lv, i } of list) {
        const unlocked = i <= Progress.data.unlocked;
        const btn = document.createElement('button');
        btn.className = 'level-btn' + (unlocked ? '' : ' locked') + (Progress.isCleared(lv.id) ? ' cleared' : '');
        btn.innerHTML = `<span class="lv-id">${lv.id}</span><span class="lv-st">${Progress.isCleared(lv.id) ? '✓' : unlocked ? '' : '锁'}</span>`;
        btn.title = `${lv.title} ${lv.id}`;
        if (unlocked) {
          btn.onclick = () => {
            Audio.init();
            Audio.resume();
            this.showSeedSelect(i);
          };
        }
        grid.appendChild(btn);
      }
      row.appendChild(grid);
      wrap.appendChild(row);
    }

    const startBtn = this.el('btn-adventure');
    if (startBtn) {
      startBtn.onclick = () => {
        Audio.init();
        Audio.resume();
        const i = Math.min(Progress.data.unlocked, LEVELS.length - 1);
        this.showSeedSelect(i);
      };
    }
  },

  /* -------------------- 选择植物卡片 -------------------- */
  seedSel: { lvIndex: -1, picked: [], slots: 0, unlocked: [] },

  /* 画一枚独立的植物小图标（DOM canvas，供选卡界面用） */
  makePlantIcon(key, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const s = ICON_SIZE[key] || ICON_SIZE._default;
    const lift = ICON_LIFT[key] || 0;
    g.save();
    g.translate(w / 2, h * 0.62 - lift - 38 * s);
    g.scale(s * 1.15, s * 1.15);
    Art.drawPlant(g, key, 0, 0, { t: 0 });
    g.restore();
    return c;
  },

  showSeedSelect(levelIndex) {
    const lv = LEVELS[levelIndex];
    if (!lv) return;
    const unlocked = lv.unlocked && lv.unlocked.length ? lv.unlocked : lv.seeds.slice();
    const slots = Math.min(CFG.SEED_MAX, unlocked.length);

    // 预填：上次本关的携带 → 没有则用推荐携带
    let saved = (Progress.getLoadout(lv.id) || [])
      .filter(k => PLANTS[k] && unlocked.includes(k))
      .slice(0, slots);
    if (!saved.length) saved = lv.seeds.slice(0, slots);

    this.seedSel = { lvIndex: levelIndex, picked: saved, slots, unlocked };
    document.body.classList.remove('in-game');  // 隐藏暂停/全屏按钮
    this.el('menu').classList.add('hidden');
    this.el('panel').classList.add('hidden');
    this.el('seed-select').classList.remove('hidden');
    this.el('ss-title').textContent = '选择你的植物';
    this.el('ss-sub').textContent = `${lv.id} · ${lv.title} · 卡槽 ${slots} 格`;
    this.renderSeedSelect();
  },

  renderSeedSelect() {
    const { picked, slots, unlocked } = this.seedSel;
    const lv = LEVELS[this.seedSel.lvIndex];

    /* --- 上方携带槽 --- */
    const slotWrap = this.el('ss-slots');
    slotWrap.innerHTML = '';
    for (let i = 0; i < slots; i++) {
      const slot = document.createElement('div');
      slot.className = 'ss-slot' + (picked[i] ? ' filled' : '');
      if (picked[i]) {
        const icon = this.makePlantIcon(picked[i], 46, 44);
        slot.appendChild(icon);
        const cost = document.createElement('span');
        cost.className = 'ss-cost';
        cost.textContent = PLANTS[picked[i]].cost;
        slot.appendChild(cost);
        slot.title = `${PLANTS[picked[i]].name}（点击取出）`;
        slot.onclick = () => {
          picked.splice(i, 1);
          this.renderSeedSelect();
        };
      }
      slotWrap.appendChild(slot);
    }

    /* --- 下方可选植物网格 --- */
    const grid = this.el('ss-grid');
    grid.innerHTML = '';
    for (const key of unlocked) {
      const d = PLANTS[key];
      const inSlot = picked.includes(key);
      const card = document.createElement('div');
      card.className = 'ss-card' + (inSlot ? ' used' : '');
      card.appendChild(this.makePlantIcon(key, 62, 56));
      const nm = document.createElement('div');
      nm.className = 'ss-name';
      nm.textContent = d.name;
      card.appendChild(nm);
      const cost = document.createElement('div');
      cost.className = 'ss-cost2';
      cost.textContent = `☀${d.cost}`;
      card.appendChild(cost);
      card.title = `${d.name} · ${d.cost} 阳光 · ${d.desc || ''}`;
      card.onclick = () => {
        if (inSlot) {
          picked.splice(picked.indexOf(key), 1);
        } else if (picked.length < slots) {
          picked.push(key);
        } else {
          // 槽满了：顶掉最早放入的一张
          picked.shift();
          picked.push(key);
        }
        this.renderSeedSelect();
      };
      grid.appendChild(card);
    }

    /* --- 开始按钮状态 --- */
    const start = this.el('ss-start');
    start.textContent = picked.length ? `开始战斗（${picked.length}/${slots}）` : '至少选择 1 张卡片';
    start.disabled = !picked.length;
    start.classList.toggle('disabled', !picked.length);
  },

  bindSeedSelect() {
    this.el('ss-auto').onclick = () => {
      const lv = LEVELS[this.seedSel.lvIndex];
      if (!lv) return;
      this.seedSel.picked = lv.seeds.slice(0, this.seedSel.slots);
      this.renderSeedSelect();
    };
    this.el('ss-clear').onclick = () => {
      this.seedSel.picked = [];
      this.renderSeedSelect();
    };
    this.el('ss-start').onclick = () => {
      if (!this.seedSel.picked.length) return;
      const lv = LEVELS[this.seedSel.lvIndex];
      if (lv) Progress.setLoadout(lv.id, this.seedSel.picked.slice());
      this.el('seed-select').classList.add('hidden');
      Game.startLevel(this.seedSel.lvIndex, this.seedSel.picked.slice());
    };
    this.el('ss-back').onclick = () => {
      this.el('seed-select').classList.add('hidden');
      this.showMenu();
    };
  },

  togglePause() {
    if (Game.state === 'game') {
      Game.state = 'paused';
      this.paused = true;
      this.showPanel('暂停', [
        ['继续游戏', () => { Game.state = 'game'; this.hidePanel(); }],
        ['重新开始', () => { this.hidePanel(); Game.startLevel(Game.levelIndex, Game.level.seeds.slice()); }],
        ['返回主菜单', () => { this.hidePanel(); Game.backToMenu(); }],
      ]);
      Audio.stopMusic();
    } else if (Game.state === 'paused') {
      Game.state = 'game';
      this.hidePanel();
      Audio.startMusic();
    }
  },

  showPanel(title, buttons) {
    const p = this.el('panel');
    p.classList.remove('hidden');
    this.el('panel-title').textContent = title;
    const bw = this.el('panel-buttons');
    bw.innerHTML = '';
    for (const [label, fn] of buttons) {
      const b = document.createElement('button');
      b.className = 'menu-btn';
      b.textContent = label;
      b.onclick = fn;
      bw.appendChild(b);
    }
  },

  hidePanel() {
    this.el('panel').classList.add('hidden');
  },

  showResult(win, level, killed) {
    const title = win ? '关卡完成！' : '僵尸吃掉了你的脑子';
    const reward = level.reward;
    const sub = win
      ? `消灭僵尸 ${killed} 只${reward ? '　解锁植物：' + PLANTS[reward].name : ''}`
      : '再来一次吧';
    const p = this.el('panel');
    p.classList.remove('hidden');
    this.el('panel-title').textContent = title;
    this.el('panel-sub').textContent = sub;
    this.el('panel-sub').style.display = 'block';
    const bw = this.el('panel-buttons');
    bw.innerHTML = '';

    if (win) {
      const nextIdx = Game.levelIndex + 1;
      if (nextIdx < LEVELS.length) {
        const b = document.createElement('button');
        b.className = 'menu-btn primary';
        b.textContent = '下一关';
        b.onclick = () => { this.hidePanel(); this.el('panel-sub').style.display = 'none'; this.showSeedSelect(nextIdx); };
        bw.appendChild(b);
      }
      const b2 = document.createElement('button');
      b2.className = 'menu-btn';
      b2.textContent = '返回主菜单';
      b2.onclick = () => { this.hidePanel(); this.el('panel-sub').style.display = 'none'; Game.backToMenu(); };
      bw.appendChild(b2);
    } else {
      const b = document.createElement('button');
      b.className = 'menu-btn primary';
        b.textContent = '重新挑战';
        b.onclick = () => { this.hidePanel(); this.el('panel-sub').style.display = 'none'; this.showSeedSelect(Game.levelIndex); };
      bw.appendChild(b);
      const b2 = document.createElement('button');
      b2.className = 'menu-btn';
      b2.textContent = '返回主菜单';
      b2.onclick = () => { this.hidePanel(); this.el('panel-sub').style.display = 'none'; Game.backToMenu(); };
      bw.appendChild(b2);
    }
  },
};
