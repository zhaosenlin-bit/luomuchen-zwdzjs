'use strict';

/* ============================================================
   静态背景预渲染缓存
   草地 / 树篱 / 房屋 / 网格线全部不随时间变化，
   只画一次进离屏画布，之后每帧 drawImage，避免每帧重绘上百个图形。
   ============================================================ */
let _bgCache = null;
function getBackground() {
  if (_bgCache) return _bgCache;
  try {
    const cv = document.createElement('canvas');
    cv.width = CFG.W;
    cv.height = CFG.H;
    const c = cv.getContext('2d');
    drawLawn(c, 0);
    drawHouse(c);
    c.strokeStyle = 'rgba(0,0,0,.16)';
    c.lineWidth = 1;
    for (let col = 0; col <= CFG.COLS; col++) {
      c.beginPath();
      c.moveTo(CFG.GRID_X + col * CFG.CELL_W, CFG.GRID_Y);
      c.lineTo(CFG.GRID_X + col * CFG.CELL_W, CFG.GRID_Y + CFG.ROWS * CFG.CELL_H);
      c.stroke();
    }
    for (let row = 0; row <= CFG.ROWS; row++) {
      c.beginPath();
      c.moveTo(CFG.GRID_X, CFG.GRID_Y + row * CFG.CELL_H);
      c.lineTo(CFG.GRID_X + CFG.COLS * CFG.CELL_W, CFG.GRID_Y + row * CFG.CELL_H);
      c.stroke();
    }
    _bgCache = cv;
    return _bgCache;
  } catch (err) {
    // 缓存构建失败时退回逐帧绘制，保证草坪永远可见
    console.error('[PvZ] 背景缓存构建失败，退回实时绘制', err);
    _bgCache = null;
    return null;
  }
}

/* ============================================================
   游戏主体
   ============================================================ */
const Game = {
  state: 'title',        // title | seedselect | playing | paused | over | clear | victory
  level: null,
  levelId: 1,
  mode: 'adventure',     // adventure | survival

  sun: CFG.START_SUN,
  plants: [],
  zombies: [],
  projectiles: [],
  suns: [],
  particles: [],
  floats: [],
  mowers: [],

  wave: 0,
  phase: 'prep',         // prep | wave | gap
  phaseTimer: 0,
  spawnQueue: [],
  spawnTimer: 0,
  killed: 0,
  totalZombies: 1,
  bigWave: false,

  selectedSeed: null,
  shovel: false,
  seedCooldown: {},
  skySunTimer: CFG.SKY_SUN_FIRST,

  hoverCell: null,
  hoverSun: null,
  time: 0,
  shake: 0,
  lastTime: 0,

  /* ---------------- 生命周期 ---------------- */
  startLevel(id) {
    this.mode = 'adventure';
    this.levelId = id;
    this.level = LEVELS.find(l => l.id === id) || LEVELS[0];
    this.resetRun();

    this.totalZombies = 0;
    for (let w = 1; w <= this.level.waves; w++) {
      this.totalZombies += Math.round(this.level.per * (this.isBigWave(w) ? 1.5 : 1));
    }

    this.state = 'playing';
    UI.showBanner('准备阶段', false, 1.6);
  },

  startSurvival() {
    this.mode = 'survival';
    this.levelId = 0;
    // 无尽模式：waves = Infinity，波数只增不减
    this.level = { id: 0, waves: Infinity, per: 0, types: [] };
    this.resetRun();
    this.totalZombies = 0;

    this.state = 'playing';
    UI.showBanner('生存模式 · 无尽僵尸', false, 2.0);
  },

  resetRun() {
    this.plants = [];
    this.zombies = [];
    this.projectiles = [];
    this.suns = [];
    this.particles = [];
    this.floats = [];
    this.mowers = [];
    for (let i = 0; i < CFG.ROWS; i++) this.mowers.push(new Mower(i));

    this.sun = CFG.START_SUN;
    this.wave = 0;
    this.phase = 'prep';
    this.phaseTimer = CFG.PREP_TIME;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.killed = 0;
    this.selectedSeed = null;
    this.shovel = false;
    this.seedCooldown = {};
    this.skySunTimer = CFG.SKY_SUN_FIRST;
    this.time = 0;
    this.shake = 0;
    this.bigWave = false;
    this.plantQuota = 0;
    this.sunflowerInterval = null;
    Exercise.reset();
  },

  restart() { return this.mode === 'survival' ? this.startSurvival() : this.startLevel(this.levelId); },

  /* ---------------- 查询辅助 ---------------- */
  hasZombieAhead(row, x) {
    for (const z of this.zombies) {
      if (!z.dead && z.row === row && z.x > x + 8) return true;
    }
    return false;
  },
  frontZombie(row, x) {
    let best = null;
    for (const z of this.zombies) {
      if (!z.dead && z.row === row && z.x > x) {
        if (!best || z.x < best.x) best = z;
      }
    }
    return best;
  },
  zombieOverCell(row, col) {
    const left = CFG.GRID_X + col * CFG.CELL_W;
    const right = left + CFG.CELL_W;
    for (const z of this.zombies) {
      if (!z.dead && z.row === row && z.x - 16 >= left && z.x - 16 <= right) return z;
    }
    return null;
  },
  zombieNear(row, x, dist) {
    let best = null;
    for (const z of this.zombies) {
      if (z.dead || z.row !== row) continue;
      if (z.x < x - 12) continue;
      if (Math.abs(z.x - x) <= dist && (!best || z.x < best.x)) best = z;
    }
    return best;
  },
  plantNear(row, x, dist) {
    let best = null;
    for (const p of this.plants) {
      if (p.dead || p.row !== row) continue;
      if (p.x > x - 6 && x - p.x < dist && (!best || p.x > best.x)) best = p;
    }
    return best;
  },
  plantInFront(row, x) {
    let best = null;
    for (const p of this.plants) {
      if (p.dead || p.row !== row) continue;
      if (p.def.kind === 'mine' && !p.armed) continue;   // 未上膛的地雷直接踩过去
      if (p.x <= x + 6 && x - p.x < 42) {
        if (!best || p.x > best.x) best = p;
      }
    }
    return best;
  },
  zombieHitAt(row, x, y, radius) {
    let best = null;
    for (const z of this.zombies) {
      if (z.dead || z.row !== row) continue;
      if (z.x >= x - radius && z.x <= x + radius) {
        if (!best || z.x < best.x) best = z;
      }
    }
    return best;
  },
  plantAt(col, row) {
    for (const p of this.plants) {
      if (!p.dead && p.col === col && p.row === row) return p;
    }
    return null;
  },
  aliveZombies() {
    let n = 0;
    for (const z of this.zombies) if (!z.dead) n++;
    return n;
  },

  /* ---------------- 生成器 ---------------- */
  spawnSun(x, y, value, fromSky) {
    const targetY = fromSky ? y : Math.min(CFG.H - 20, y + 26);
    this.suns.push(new Sun(x, y, targetY, fromSky, value));
  },
  spawnProjectile(type, x, y, row, dmg, opts) {
    this.projectiles.push(new Projectile(type, x, y, row, dmg, opts));
  },
  spawnPuff(x, y, color) {
    for (let i = 0; i < 5; i++) {
      this.particles.push(new Particle(
        x, y,
        (Math.random() - 0.5) * 90,
        (Math.random() - 0.5) * 90 - 30,
        0.35 + Math.random() * 0.25,
        color, 3 + Math.random() * 4, 40
      ));
    }
  },
  floatText(x, y, text, color, size) {
    this.floats.push(new FloatingText(x, y, text, color, size));
  },

  explode(x, y, radiusCells, dmg, sourcePlant) {
    SFX.explode();
    const r = radiusCells * CFG.CELL_W;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 220;
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * sp, Math.sin(a) * sp - 40,
        0.5 + Math.random() * 0.5,
        ['#ffce3f', '#ff7b2e', '#d84a3a'][i % 3],
        4 + Math.random() * 6, 200
      ));
    }
    this.shake = 0.32;
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - x, (z.y - 40) - y);
      if (d <= r) z.damage(dmg);
    }
    if (sourcePlant) {
      sourcePlant.dead = true;
      this.onPlantDestroyed(sourcePlant);
    }
  },

  splashDamage(x, y, radius, dmg) {
    SFX.explode();
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push(new Particle(
        x, y, Math.cos(a) * 120, Math.sin(a) * 120 - 30, 0.4,
        '#5ec23a', 4 + Math.random() * 4, 180
      ));
    }
    for (const z of this.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - x, (z.y - 40) - y);
      if (d <= radius) z.damage(dmg);
    }
  },

  onPlantDestroyed(p) {
    for (let i = 0; i < 10; i++) {
      this.particles.push(new Particle(
        p.x + (Math.random() - 0.5) * 30, p.y - 20 + (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 140, -Math.random() * 160 - 30,
        0.6, '#4fae37', 4 + Math.random() * 4, 320
      ));
    }
  },

  onZombieReachedHouse(z) {
    if (z.reached) return;
    z.reached = true;
    const mower = this.mowers[z.row];
    if (mower && !mower.used) {
      if (!mower.active) {
        mower.active = true;
        SFX.mower();
        this.floatText(mower.x + 20, mower.y - 46, '小推车!', '#ffd93b', 20);
      }
    } else {
      this.lose();
    }
  },

  /* ---------------- 波次 ---------------- */
  survivalTypes(wave) {
    return SURVIVAL.roster.filter(r => wave >= r.from).map(r => r.type);
  },

  pickZombieType(forceFlag) {
    const types = this.mode === 'survival' ? this.survivalTypes(this.wave) : this.level.types;
    if (forceFlag && types.includes('flag')) return 'flag';
    let total = 0;
    for (const t of types) total += (ZOMBIES[t].weight || 0);
    let r = Math.random() * total;
    for (const t of types) {
      r -= (ZOMBIES[t].weight || 0);
      if (r <= 0) return t;
    }
    return types[0];
  },

  beginWave() {
    this.wave++;
    this.bigWave = this.isBigWave(this.wave);
    const count = this.mode === 'survival'
      ? SURVIVAL.baseCount + Math.floor((this.wave - 1) * SURVIVAL.growPerWave)
      : Math.round(this.level.per * (this.bigWave ? 1.5 : 1));

    this.spawnQueue = [];
    for (let i = 0; i < count; i++) {
      const forceFlag = i === 0 && this.wave > 1;
      this.spawnQueue.push(this.pickZombieType(forceFlag));
    }
    // 洗牌，让旗帜僵尸之外顺序随机
    const head = this.spawnQueue.shift();
    for (let i = this.spawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]];
    }
    if (head) this.spawnQueue.unshift(head);

    this.spawnTimer = 0;
    this.phase = 'wave';
    if (this.bigWave) {
      UI.showBanner('一大波僵尸正在接近!', true, 2.6);
    } else if (this.wave > 1) {
      UI.showBanner('第 ' + this.wave + ' 波', false, 1.4);
    }
  },

  spawnInterval() {
    const base = CFG.SPAWN_BASE * (this.bigWave ? 0.55 : 1);
    return base * (0.8 + Math.random() * 0.45);
  },

  // 冒险模式：多波关卡的最后一波；生存模式：每 5 波
  isBigWave(wave) {
    if (this.mode === 'survival') return wave % SURVIVAL.bigWaveEvery === 0;
    return this.level.waves >= 2 && wave === this.level.waves;
  },

  spawnZombie(type) {
    const row = Math.floor(Math.random() * CFG.ROWS);
    const x = CFG.W + 40 + Math.random() * 60;
    this.zombies.push(new Zombie(type, row, x));
  },

  levelClear() {
    this.state = 'clear';
    SFX.win();
    const lv = this.level;
    let bonus = 0;
    if (lv.unlock && Progress.unlock(lv.unlock)) bonus = 1;
    Progress.completeLevel(lv.id);
    UI.onLevelClear(lv, bonus);
  },

  lose() {
    if (this.state !== 'playing') return;
    this.state = 'over';
    SFX.lose();
    if (this.mode === 'survival') Progress.recordSurvival(this.wave);
    UI.onGameOver();
  },

  /* ---------------- 主更新 ---------------- */
  update(dt, t) {
    this.time = t;
    if (this.state !== 'playing') return;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);

    // 冷却
    for (const k in this.seedCooldown) {
      if (this.seedCooldown[k] > 0) this.seedCooldown[k] = Math.max(0, this.seedCooldown[k] - dt);
    }

    // 阶段
    if (this.phase === 'prep' || this.phase === 'gap') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.beginWave();
    } else if (this.phase === 'wave') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.spawnQueue.length > 0) {
        this.spawnZombie(this.spawnQueue.shift());
        this.spawnTimer = this.spawnInterval();
      }
      if (this.spawnQueue.length === 0 && this.aliveZombies() === 0) {
        if (this.wave >= this.level.waves) {
          this.levelClear();
        } else {
          this.phase = 'gap';
          this.phaseTimer = CFG.WAVE_GAP;
        }
      }
    }

    // 天上掉阳光
    this.skySunTimer -= dt;
    if (this.skySunTimer <= 0) {
      this.skySunTimer = CFG.SKY_SUN_INTERVAL;
      const x = CFG.GRID_X + 40 + Math.random() * (CFG.COLS * CFG.CELL_W - 80);
      const targetY = CFG.GRID_Y + 40 + Math.random() * (CFG.ROWS * CFG.CELL_H - 90);
      this.spawnSun(x, -30, CFG.SUN_VALUE, true);
    }

    // 实体
    for (const p of this.plants) {
      if (p.dead) continue;
      p.update(dt, this);
    }
    this.plants = this.plants.filter(p => !p.dead);

    for (const z of this.zombies) {
      z.update(dt, this);
      if (z.dead && !z.counted) {
        z.counted = true;
        this.killed++;
        SFX.zombieDie();
        for (let i = 0; i < 8; i++) {
          this.particles.push(new Particle(
            z.x + (Math.random() - 0.5) * 24, z.y - 50 + (Math.random() - 0.5) * 40,
            (Math.random() - 0.5) * 120, -Math.random() * 120,
            0.55, '#7f9c63', 3 + Math.random() * 4, 280
          ));
        }
      }
    }
    this.zombies = this.zombies.filter(z => !z.dead || z.deathT < 0.9);

    for (const pr of this.projectiles) pr.update(dt, this);
    this.projectiles = this.projectiles.filter(p => !p.dead);

    for (const s of this.suns) s.update(dt, this);
    this.suns = this.suns.filter(s => !s.collectedDone);

    for (const m of this.mowers) m.update(dt, this);

    for (const pa of this.particles) pa.update(dt, this);
    this.particles = this.particles.filter(p => !p.dead);

    for (const f of this.floats) f.update(dt, this);
    this.floats = this.floats.filter(f => !f.dead);
  },

  /* ---------------- 交互 ---------------- */
  cellAt(mx, my) {
    const col = Math.floor((mx - CFG.GRID_X) / CFG.CELL_W);
    const row = Math.floor((my - CFG.GRID_Y) / CFG.CELL_H);
    if (col < 0 || col >= CFG.COLS || row < 0 || row >= CFG.ROWS) return null;
    return { col, row };
  },

  onClick(mx, my) {
    if (this.state !== 'playing') return;

    // 先看是否点到阳光
    for (let i = this.suns.length - 1; i >= 0; i--) {
      const s = this.suns[i];
      if (s.collected) continue;
      const d = Math.hypot(s.x - mx, s.y - my);
      if (d <= s.r + 10) {
        s.collected = true;
        this.sun += s.value;
        SFX.sunGet();
        this.floatText(s.x, s.y - 24, '+' + s.value, '#ffe873', 20);
        return;
      }
    }

    const cell = this.cellAt(mx, my);
    if (!cell) return;

    if (this.shovel) {
      const p = this.plantAt(cell.col, cell.row);
      if (p) {
        this.onPlantDestroyed(p);
        SFX.chompFail();
        this.shovel = false;
        UI.refreshSeedBar();
      }
      return;
    }

    if (!this.selectedSeed) return;
    const type = this.selectedSeed;
    const def = PLANTS[type];
    if (this.plantAt(cell.col, cell.row)) { SFX.chompFail(); return; }
    if ((this.seedCooldown[type] || 0) > 0) { SFX.chompFail(); return; }
    if (this.sun < def.cost) { SFX.chompFail(); return; }
    // 答题门票：额度不足则弹题，本次不种植；答对获得额度后再点一次种下
    if (Exercise.needPlant()) return;

    this.plantQuota--;
    this.sun -= def.cost;
    this.seedCooldown[type] = def.cd;
    const p = new Plant(type, cell.col, cell.row);
    this.plants.push(p);
    SFX.plant();
    UI.refreshSeedBar();
  },

  onMove(mx, my) {
    this.hoverCell = this.cellAt(mx, my);
    this.hoverSun = null;
    for (const s of this.suns) {
      if (s.collected) continue;
      if (Math.hypot(s.x - mx, s.y - my) <= s.r + 10) { this.hoverSun = s; break; }
    }
  },

  /* ---------------- 主页动态场景（原版风格：空草坪 + 偶尔一只僵尸路过） ---------------- */
  initTitleScene() {
    this.titlePlants = [];
    this.titleZombies = [];
    this.titleSpawnTimer = 2.0;   // 开场约 2 秒后第一只僵尸登场
  },

  updateTitleScene(dt) {
    if (!this.titleZombies) this.initTitleScene();

    // 同一时刻草坪上最多 1 只僵尸
    this.titleSpawnTimer -= dt;
    if (this.titleSpawnTimer <= 0 && this.titleZombies.length === 0) {
      const types = ['normal', 'normal', 'conehead', 'buckethead'];
      const type = types[Math.floor(Math.random() * types.length)];
      const row = Math.floor(Math.random() * CFG.ROWS);
      const y = CFG.GRID_Y + row * CFG.CELL_H + CFG.CELL_H - 12;
      this.titleZombies.push({
        type, row, x: CFG.W + 50, y,
        speed: 9 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        slowTimer: 0, flashTimer: 0, eating: false, hasPole: false,
      });
    }
    for (const z of this.titleZombies) z.x -= z.speed * dt;
    this.titleZombies = this.titleZombies.filter(z => z.x > CFG.GRID_X - 70);
    if (this.titleZombies.length === 0 && this.titleSpawnTimer <= 0) {
      this.titleSpawnTimer = 7 + Math.random() * 7;   // 走完后空场 7~14 秒
    }
  },

  renderTitleScene(ctx, t) {
    for (const p of this.titlePlants) drawPlant(ctx, p, t);
    const zs = this.titleZombies.slice().sort((a, b) => b.x - a.x);
    for (const z of zs) drawZombie(ctx, z, t);
  },

  /* ---------------- 渲染 ---------------- */
  render(ctx, t) {
    ctx.clearRect(0, 0, CFG.W, CFG.H);
    ctx.save();
    if (this.shake > 0) {
      const s = this.shake * 10;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // 背景：优先贴预渲染缓存；缓存不可用时退回实时绘制
    const bg = getBackground();
    if (bg) {
      ctx.drawImage(bg, 0, 0);
    } else {
      drawLawn(ctx, t);
      drawHouse(ctx);
      ctx.strokeStyle = 'rgba(0,0,0,.16)';
      ctx.lineWidth = 1;
      for (let col = 0; col <= CFG.COLS; col++) {
        ctx.beginPath();
        ctx.moveTo(CFG.GRID_X + col * CFG.CELL_W, CFG.GRID_Y);
        ctx.lineTo(CFG.GRID_X + col * CFG.CELL_W, CFG.GRID_Y + CFG.ROWS * CFG.CELL_H);
        ctx.stroke();
      }
      for (let row = 0; row <= CFG.ROWS; row++) {
        ctx.beginPath();
        ctx.moveTo(CFG.GRID_X, CFG.GRID_Y + row * CFG.CELL_H);
        ctx.lineTo(CFG.GRID_X + CFG.COLS * CFG.CELL_W, CFG.GRID_Y + row * CFG.CELL_H);
        ctx.stroke();
      }
    }

    // 主页动态场景：摆几株植物，僵尸来回巡逻
    if (this.state === 'title') {
      this.renderTitleScene(ctx, t);
      ctx.restore();
      return;
    }

    // 悬停格
    if (this.state === 'playing' && this.hoverCell) {
      const { col, row } = this.hoverCell;
      const x = CFG.GRID_X + col * CFG.CELL_W;
      const y = CFG.GRID_Y + row * CFG.CELL_H;
      let ok = true;
      if (this.shovel) ok = !!this.plantAt(col, row);
      else if (this.selectedSeed) {
        const def = PLANTS[this.selectedSeed];
        ok = !this.plantAt(col, row) && this.sun >= def.cost && !(this.seedCooldown[this.selectedSeed] > 0);
      }
      ctx.fillStyle = ok ? 'rgba(255,255,255,.22)' : 'rgba(220,60,50,.25)';
      ctx.fillRect(x + 1, y + 1, CFG.CELL_W - 2, CFG.CELL_H - 2);
      ctx.strokeStyle = ok ? 'rgba(255,255,255,.55)' : 'rgba(220,60,50,.6)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, CFG.CELL_W - 4, CFG.CELL_H - 4);
    }

    // 小推车
    for (const m of this.mowers) {
      if (m.used) continue;
      drawMower(ctx, m.x, m.y);
    }

    // 植物
    for (const p of this.plants) drawPlant(ctx, p, t);

    // 僵尸（右边先画，左边的盖在上面）
    const zs = this.zombies.slice().sort((a, b) => b.x - a.x);
    for (const z of zs) {
      if (z.dead) {
        const k = Math.min(1, z.deathT / 0.8);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.translate(z.x, z.y);
        ctx.rotate(k * Math.PI * 0.48);
        ctx.translate(-z.x, -z.y);
        drawZombie(ctx, z, t);
        ctx.restore();
      } else {
        drawZombie(ctx, z, t);
      }
    }

    // 投射物
    for (const p of this.projectiles) {
      if (p.type === 'melon') {
        circ(ctx, p.x, p.y, p.r, '#3f9b3a');
        circ(ctx, p.x - 4, p.y - 4, 4, 'rgba(255,255,255,.4)');
      } else {
        drawPea(ctx, p.x, p.y, p.r, p.slow);
      }
    }

    // 阳光
    for (const s of this.suns) {
      if (s.collected) continue;
      const blink = s.settled && s.life < 3 ? (Math.sin(s.life * 14) > 0 ? 1 : 0.35) : 1;
      withAlpha(ctx, blink, () => drawSun(ctx, s.x, s.y, t, s.r));
    }

    // 放置预览
    if (this.state === 'playing' && this.selectedSeed && this.hoverCell && !this.shovel) {
      const def = PLANTS[this.selectedSeed];
      const px = CFG.GRID_X + this.hoverCell.col * CFG.CELL_W + CFG.CELL_W / 2;
      const py = CFG.GRID_Y + this.hoverCell.row * CFG.CELL_H + CFG.CELL_H - 16;
      ctx.globalAlpha = 0.45;
      drawPlant(ctx, { type: this.selectedSeed, x: px, y: py, hp: def.hp, maxHp: def.hp, armed: true, armProgress: 1, chewing: 0 }, t);
      ctx.globalAlpha = 1;
    }

    // 粒子
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      circ(ctx, p.x, p.y, p.size, p.color);
    }
    ctx.globalAlpha = 1;

    // 飘字
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 0.5));
      drawText(ctx, f.text, f.x, f.y, f.size, f.color);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 准备阶段提示
    if (this.state === 'playing' && (this.phase === 'prep' || this.phase === 'gap')) {
      const txt = (this.phase === 'prep' ? '准备  ' : '下一波  ') + Math.ceil(this.phaseTimer);
      drawText(ctx, txt, CFG.W / 2, CFG.GRID_Y + 26, 26, '#fff3c4');
    }
  },
};
