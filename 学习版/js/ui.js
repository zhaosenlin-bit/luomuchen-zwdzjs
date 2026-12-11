'use strict';

/* ============================================================
   存档
   ============================================================ */
const Progress = {
  key: 'pvz-clone-progress-v1',
  data: null,

  defaultData() {
    return {
      unlocked: START_PLANTS.slice(),
      cleared: [],
      carry: START_PLANTS.slice(),
      maxLevel: 1,
      survivalBest: 0,
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(this.key);
      this.data = raw ? JSON.parse(raw) : this.defaultData();
      if (!Array.isArray(this.data.unlocked)) this.data.unlocked = START_PLANTS.slice();
      if (!Array.isArray(this.data.cleared)) this.data.cleared = [];
      if (!Array.isArray(this.data.carry) || !this.data.carry.length) this.data.carry = START_PLANTS.slice();
      if (!this.data.maxLevel) this.data.maxLevel = 1;
      if (!this.data.survivalBest) this.data.survivalBest = 0;
    } catch (e) {
      this.data = this.defaultData();
    }
    return this.data;
  },

  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* 忽略 */ }
  },

  unlock(type) {
    if (!this.data.unlocked.includes(type)) {
      this.data.unlocked.push(type);
      this.save();
      return true;
    }
    return false;
  },
  completeLevel(id) {
    if (!this.data.cleared.includes(id)) this.data.cleared.push(id);
    this.data.maxLevel = Math.min(LEVELS.length, Math.max(this.data.maxLevel, id + 1));
    this.save();
  },
  isUnlocked(type) { return this.data.unlocked.includes(type); },
  isCleared(id) { return this.data.cleared.includes(id); },

  // 记录生存模式最高波数，返回是否破纪录
  recordSurvival(wave) {
    if (wave > this.data.survivalBest) {
      this.data.survivalBest = wave;
      this.save();
      return true;
    }
    return false;
  },
};

/* ============================================================
   植物图标
   ============================================================ */
function drawPlantIcon(ctx, type, w, h) {
  ctx.clearRect(0, 0, w, h);
  const def = PLANTS[type];
  // 每种植物从地面往上的大致高度，用来把图标撑满画布
  const ICON_H = {
    sunflower: 66, peashooter: 66, snowpea: 66, repeater: 66,
    wallnut: 48, tallnut: 64, potatomine: 38, cherrybomb: 52,
    chomper: 62, melon: 52,
  };
  const unit = ICON_H[type] || 54;
  const scale = (h * 0.88) / unit;
  ctx.save();
  // 先把原点挪到「地面中心」再缩放，否则植物会被缩放到画布外
  ctx.translate(w / 2, h * 0.95);
  ctx.scale(scale, scale);
  const fake = {
    type, x: 0, y: 0, hp: def.hp, maxHp: def.hp,
    armed: true, armProgress: 1, chewing: 0,
  };
  drawPlant(ctx, fake, 0.8);
  ctx.restore();
}

/* ============================================================
   UI 控制器
   ============================================================ */
const UI = {
  el: {},
  carry: [],
  bannerTimer: null,
  hudTimer: 0,

  init() {
    const ids = [
      'topbar', 'progress-wrap', 'sun-count', 'sun-icon', 'level-label', 'wave-label', 'progress-fill', 'progress-flag',
      'seedbar', 'game', 'banner', 'btn-shovel', 'btn-pause', 'btn-mute', 'mute-icon',
      'screen-load', 'screen-title', 'screen-levels', 'screen-seed', 'screen-help', 'screen-pause',
      'screen-over', 'screen-clear', 'screen-victory',
      'level-grid', 'seed-pool', 'seed-carry',
      'btn-load', 'btn-start', 'btn-survival', 'btn-help', 'btn-levels-back', 'btn-seed-back', 'btn-seed-go',
      'btn-help-back', 'btn-resume', 'btn-restart', 'btn-quit',
      'btn-retry', 'btn-over-menu', 'btn-next', 'btn-clear-menu', 'btn-victory-menu',
      'over-detail', 'clear-detail',
    ];
    for (const id of ids) this.el[id] = document.getElementById(id);

    // 默认携带上次选择的植物
    this.carry = Progress.data.carry
      .filter(t => Progress.isUnlocked(t) && PLANTS[t])
      .slice(0, MAX_CARRY);
    if (!this.carry.length) this.carry = ['sunflower'];

    this.drawSunIcon();
    this.buildLevelGrid();

    // --- 事件 ---
    this.el['btn-load'].addEventListener('click', () => { SFX.click(); this.toTitle(); });
    this.el['btn-start'].addEventListener('click', () => { SFX.click(); this.buildLevelGrid(); this.showScreen('screen-levels'); });
    this.el['btn-survival'].addEventListener('click', () => { SFX.click(); this.openSeedSelect('survival'); });
    for (const el of document.querySelectorAll('.stone-btn.locked')) {
      el.addEventListener('click', () => { SFX.click(); this.toast('该模式正在施工中，敬请期待！'); });
    }
    this.el['btn-help'].addEventListener('click', () => { SFX.click(); this.showScreen('screen-help'); });
    this.el['btn-levels-back'].addEventListener('click', () => { SFX.click(); this.showScreen('screen-title'); });
    this.el['btn-help-back'].addEventListener('click', () => { SFX.click(); this.showScreen('screen-title'); });
    this.el['btn-seed-back'].addEventListener('click', () => {
      SFX.click();
      this.showScreen(this.pendingLevel === 'survival' ? 'screen-title' : 'screen-levels');
    });
    this.el['btn-seed-go'].addEventListener('click', () => {
      SFX.click();
      if (!this.carry.length) return;
      Progress.data.carry = this.carry.slice();
      Progress.save();
      this.hideAllScreens();
      if (this.pendingLevel === 'survival') Game.startSurvival();
      else Game.startLevel(this.pendingLevel);
      this.buildSeedBar();
    });
    this.el['btn-resume'].addEventListener('click', () => { SFX.click(); this.resume(); });
    this.el['btn-restart'].addEventListener('click', () => { SFX.click(); this.hideAllScreens(); Game.restart(); });
    this.el['btn-quit'].addEventListener('click', () => { SFX.click(); this.toTitle(); });
    this.el['btn-retry'].addEventListener('click', () => { SFX.click(); this.hideAllScreens(); Game.restart(); });
    this.el['btn-over-menu'].addEventListener('click', () => { SFX.click(); this.toTitle(); });
    this.el['btn-clear-menu'].addEventListener('click', () => { SFX.click(); this.toTitle(); });
    this.el['btn-victory-menu'].addEventListener('click', () => { SFX.click(); this.toTitle(); });

    this.el['btn-shovel'].addEventListener('click', () => { SFX.click(); this.toggleShovel(); });
    this.el['btn-pause'].addEventListener('click', () => { SFX.click(); this.pause(); });
    this.el['btn-mute'].addEventListener('click', () => {
      const on = SFX.toggle();
      this.el['mute-icon'].textContent = on ? '🔊' : '🔇';
    });

    // --- 画布交互 ---
    const cv = this.el['game'];
    cv.addEventListener('mousemove', (e) => {
      const r = cv.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (CFG.W / r.width);
      const my = (e.clientY - r.top) * (CFG.H / r.height);
      Game.onMove(mx, my);
    });
    cv.addEventListener('mouseleave', () => { Game.hoverCell = null; Game.hoverSun = null; });
    cv.addEventListener('click', (e) => {
      SFX.resume();
      const r = cv.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (CFG.W / r.width);
      const my = (e.clientY - r.top) * (CFG.H / r.height);
      Game.onClick(mx, my);
      this.refreshSeedBar();
    });
    cv.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      Game.selectedSeed = null;
      Game.shovel = false;
      this.refreshSeedBar();
    });

    // --- 键盘 ---
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (Game.state === 'playing') {
          if (Game.selectedSeed || Game.shovel) {
            Game.selectedSeed = null; Game.shovel = false; this.refreshSeedBar();
          } else this.pause();
        }
      } else if (e.key === 'p' || e.key === 'P') {
        if (Game.state === 'playing') this.pause();
        else if (Game.state === 'paused') this.resume();
      } else if (e.key === 's' || e.key === 'S') {
        if (Game.state === 'playing') this.toggleShovel();
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (Game.state === 'playing' && this.carry[idx]) {
          Game.selectedSeed = this.carry[idx];
          Game.shovel = false;
          this.refreshSeedBar();
        }
      }
    });
  },

  /* ---------------- 屏幕切换 ---------------- */
  hideAllScreens() {
    for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
    this.el['seedbar'].style.display = '';
    this.el['topbar'].style.display = '';
    this.el['progress-wrap'].style.display = '';
  },
  showScreen(id) {
    this.hideAllScreens();
    this.el[id].classList.remove('hidden');
    // 主菜单 / 加载页隐藏顶部栏与画布内波次条（原版菜单没有 HUD）
    if (id === 'screen-title' || id === 'screen-load') {
      this.el['topbar'].style.display = 'none';
      this.el['progress-wrap'].style.display = 'none';
    }
    if (id === 'screen-title' || id === 'screen-levels' || id === 'screen-help') {
      this.el['seedbar'].style.display = 'none';
    }
  },
  showLoad() {
    Game.state = 'title';
    this.showScreen('screen-load');
  },
  toTitle() {
    Game.state = 'title';
    this.showScreen('screen-title');
  },

  /* ---------------- Toast 轻提示 ---------------- */
  toast(msg) {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  },

  /* ---------------- 选关 ---------------- */
  buildLevelGrid() {
    const grid = this.el['level-grid'];
    grid.innerHTML = '';
    LEVELS.forEach(lv => {
      const cell = document.createElement('div');
      const unlocked = lv.id <= Progress.data.maxLevel;
      cell.className = 'level-cell' + (unlocked ? '' : ' locked');
      const done = Progress.isCleared(lv.id);
      cell.innerHTML = `<div>${lv.id}${done ? ' ✔' : ''}</div><div class="lv-sub">${lv.waves} 波</div>`;
      if (unlocked) {
        cell.addEventListener('click', () => { SFX.click(); this.openSeedSelect(lv.id); });
      }
      grid.appendChild(cell);
    });
  },

  /* ---------------- 选卡 ---------------- */
  openSeedSelect(levelId) {
    this.pendingLevel = levelId;
    this.carry = Progress.data.carry.filter(t => Progress.isUnlocked(t)).slice(0, MAX_CARRY);
    if (!this.carry.length) this.carry = ['sunflower'];
    this.buildSeedPool();
    this.buildCarry();
    this.showScreen('screen-seed');
  },

  buildSeedPool() {
    const pool = this.el['seed-pool'];
    pool.innerHTML = '';
    PLANT_ORDER.forEach(type => {
      if (!Progress.isUnlocked(type)) return;
      const card = document.createElement('div');
      card.className = 'seed-card';
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      drawPlantIcon(cv.getContext('2d'), type, 64, 64);
      card.appendChild(cv);
      const nm = document.createElement('div');
      nm.className = 'sc-name'; nm.textContent = PLANTS[type].name;
      const ct = document.createElement('div');
      ct.className = 'sc-cost'; ct.textContent = PLANTS[type].cost + ' 阳光';
      card.appendChild(nm); card.appendChild(ct);
      card.addEventListener('click', () => { SFX.click(); this.toggleCarry(type); });
      card.dataset.type = type;
      pool.appendChild(card);
    });
    this.syncCarryUI();
  },

  buildCarry() {
    const box = this.el['seed-carry'];
    box.innerHTML = '';
    this.carry.forEach(type => {
      const card = document.createElement('div');
      card.className = 'seed-card chosen';
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 64;
      drawPlantIcon(cv.getContext('2d'), type, 64, 64);
      card.appendChild(cv);
      const nm = document.createElement('div');
      nm.className = 'sc-name'; nm.textContent = PLANTS[type].name;
      const ct = document.createElement('div');
      ct.className = 'sc-cost'; ct.textContent = PLANTS[type].cost;
      card.appendChild(nm); card.appendChild(ct);
      card.addEventListener('click', () => { SFX.click(); this.toggleCarry(type); });
      card.dataset.type = type;
      box.appendChild(card);
    });
    this.syncCarryUI();
  },

  toggleCarry(type) {
    const i = this.carry.indexOf(type);
    if (i >= 0) {
      this.carry.splice(i, 1);
    } else {
      if (this.carry.length >= MAX_CARRY) return;
      this.carry.push(type);
      // 按 PLANT_ORDER 排序，保持卡片栏顺序稳定
      this.carry.sort((a, b) => PLANT_ORDER.indexOf(a) - PLANT_ORDER.indexOf(b));
    }
    this.buildCarry();
    this.buildSeedPool();
  },

  syncCarryUI() {
    for (const card of this.el['seed-pool'].querySelectorAll('.seed-card')) {
      card.classList.toggle('chosen', this.carry.includes(card.dataset.type));
    }
    this.el['btn-seed-go'].disabled = this.carry.length === 0;
  },

  /* ---------------- 种子卡片栏 ---------------- */
  buildSeedBar() {
    const bar = this.el['seedbar'];
    bar.innerHTML = '';
    this.carry.forEach((type, i) => {
      const def = PLANTS[type];
      const packet = document.createElement('div');
      packet.className = 'packet';
      packet.dataset.type = type;

      const cv = document.createElement('canvas');
      cv.width = 148; cv.height = 116;
      cv.style.width = '74px';
      cv.style.height = '58px';
      drawPlantIcon(cv.getContext('2d'), type, 148, 116);

      const art = document.createElement('div');
      art.className = 'p-art';
      art.appendChild(cv);

      const cd = document.createElement('div');
      cd.className = 'p-cd';
      art.appendChild(cd);
      packet.appendChild(art);

      const nm = document.createElement('div');
      nm.className = 'p-name'; nm.textContent = def.name;
      packet.appendChild(nm);

      const ct = document.createElement('div');
      ct.className = 'p-cost'; ct.textContent = def.cost;
      packet.appendChild(ct);

      packet.title = def.name + ' — ' + def.desc + '  [快捷键 ' + (i + 1) + ']';
      packet.addEventListener('click', () => {
        SFX.click();
        Game.selectedSeed = (Game.selectedSeed === type) ? null : type;
        Game.shovel = false;
        this.refreshSeedBar();
      });
      bar.appendChild(packet);
    });
    this.refreshSeedBar();
  },

  refreshSeedBar() {
    const bar = this.el['seedbar'];
    for (const packet of bar.querySelectorAll('.packet')) {
      const type = packet.dataset.type;
      const def = PLANTS[type];
      packet.classList.toggle('selected', Game.selectedSeed === type);
      packet.classList.toggle('poor', Game.sun < def.cost);
      const cd = packet.querySelector('.p-cd');
      if (cd) {
        const left = Game.seedCooldown[type] || 0;
        cd.style.height = def.cd > 0 ? Math.min(100, (left / def.cd) * 100) + '%' : '0%';
      }
    }
    this.el['btn-shovel'].classList.toggle('active', Game.shovel);
  },

  toggleShovel() {
    Game.shovel = !Game.shovel;
    if (Game.shovel) Game.selectedSeed = null;
    this.refreshSeedBar();
  },

  /* ---------------- 暂停 / 结束 ---------------- */
  pause() {
    if (Game.state !== 'playing') return;
    Game.state = 'paused';
    this.showScreen('screen-pause');
  },
  resume() {
    if (Game.state !== 'paused') return;
    Game.state = 'playing';
    this.hideAllScreens();
    SFX.resume();
  },
  onGameOver() {
    const wave = Math.max(1, Game.wave);
    if (Game.mode === 'survival') {
      const best = Progress.data.survivalBest;
      this.el['over-detail'].textContent = '你在生存模式撑过了 ' + wave + ' 波，最高纪录 ' + best + ' 波。'
        + (wave >= best ? ' 新纪录！' : '');
    } else {
      this.el['over-detail'].textContent = '你撑到了第 ' + wave + ' 波。' + Exercise.statText() + '。';
    }
    setTimeout(() => this.showScreen('screen-over'), 500);
  },
  onLevelClear(lv, bonus) {
    let txt = '你守住了第 ' + lv.id + ' 关的全部 ' + lv.waves + ' 波僵尸。';
    if (bonus) txt += ' 解锁新植物：' + PLANTS[lv.unlock].name + '！';
    txt += ' ' + Exercise.statText() + '。';
    this.el['clear-detail'].textContent = txt;
    const nextBtn = this.el['btn-next'];
    nextBtn.onclick = null;
    if (lv.id >= LEVELS.length) {
      nextBtn.textContent = '查看战绩';
      nextBtn.onclick = () => { SFX.click(); this.hideAllScreens(); this.showScreen('screen-victory'); };
    } else {
      nextBtn.textContent = '下一关 (' + (lv.id + 1) + ')';
      nextBtn.onclick = () => { SFX.click(); this.hideAllScreens(); Game.startLevel(lv.id + 1); };
    }
    setTimeout(() => this.showScreen('screen-clear'), 500);
  },

  /* ---------------- 横幅 ---------------- */
  showBanner(text, danger, dur) {
    const b = this.el['banner'];
    b.textContent = text;
    b.classList.toggle('danger', !!danger);
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), dur * 1000);
  },

  /* ---------------- HUD ---------------- */
  drawSunIcon() {
    const cv = this.el['sun-icon'];
    const ctx = cv.getContext('2d');
    drawSun(ctx, 23, 23, 0, 15);
  },

  updateHud(dt) {
    // 主菜单 / 加载页阶段还没有关卡，直接跳过——否则读 Game.level.waves 会抛异常并杀死帧循环
    if (!Game.level) return;

    this.hudTimer += dt;
    if (this.hudTimer < 0.1) return;
    this.hudTimer = 0;

    this.el['sun-count'].textContent = Math.floor(Game.sun);
    const waveNo = Math.max(1, Game.wave);
    if (Game.mode === 'survival') {
      // 无尽模式没有总波数，隐藏进度条，只显示当前波次
      this.el['level-label'].textContent = '生存';
      this.el['wave-label'].textContent = '第 ' + waveNo + ' 波';
      this.el['progress-wrap'].style.display = 'none';
    } else {
      this.el['level-label'].textContent = Game.levelId + '-' + waveNo;
      this.el['wave-label'].textContent = '第 ' + waveNo + ' 波 / 共 ' + Game.level.waves + ' 波';
      this.el['progress-wrap'].style.display = '';
      const p = Game.totalZombies ? Math.min(1, Game.killed / Game.totalZombies) : 0;
      this.el['progress-fill'].style.width = (p * 100) + '%';
      this.el['progress-flag'].style.left = 'calc(' + (p * 100) + '% - 6px)';
    }
    this.refreshSeedBar();
  },
};
