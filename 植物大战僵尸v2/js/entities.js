/* =========================================================================
 *  entities.js — 植物 / 僵尸 / 弹道 / 阳光 / 粒子
 * ========================================================================= */
'use strict';

/* ------------------------------------------------------------------ */
/*  植物                                                               */
/* ------------------------------------------------------------------ */
class Plant {
  constructor(key, col, row) {
    const d = PLANTS[key];
    this.key = key;
    this.def = d;
    this.col = col;
    this.row = row;
    const c = cellCenter(col, row);
    this.x = c.x;
    this.y = c.y;

    this.maxHp = d.hp;
    this.hp = d.hp;

    this.t = Math.random() * 3;
    this.fireCd = 0.6;
    this.produceT = d.firstProduce || 7.0;
    this.fuse = d.fuse || 0;
    this.armT = d.armTime || 0;
    this.armed = false;
    this.chewT = 0;
    this.biteT = 0;
    this.recoil = 0;
    this.flash = 0;
    this.pop = 0.35;            // 种植弹出动画
    this.dead = false;
    this.hurtT = 99;
    this.blocking = this.key !== 'potatomine';

    this.pumpkin = null;        // 南瓜头护甲 {hp, maxHp}
    this.grown = false;         // 阳光菇长大
    this.growT = d.growAt || 0;
    this.potted = false;        // 屋顶花盆
    this.padded = false;        // 泳池睡莲托底
    this.smashT = 0;            // 窝瓜起跳
    this.spikeCd = 0;           // 地刺
  }

  get hpRatio() { return this.hp / this.maxHp; }

  /* 南瓜头先挨打 */
  hurt(dmg) {
    if (this.pumpkin && this.pumpkin.hp > 0) {
      this.pumpkin.hp -= dmg;
      this.flash = 0.2;
      if (this.pumpkin.hp <= 0) {
        this.pumpkin = null;
        Game.addParticle(this.x, this.y - 6, 'leaf', 8);
        Audio.armorBreak();
      }
      return;
    }
    this.hp -= dmg;
    this.flash = 0.25;
    this.hurtT = 0;
    if (this.hp <= 0) {
      this.dead = true;
      Game.addParticle(this.x, this.y - 10, 'leaf', 6);
    }
  }

  update(dt, g) {
    this.t += dt;
    this.hurtT += dt;
    if (this.flash > 0) this.flash -= dt * 3;
    if (this.pop > 0) this.pop -= dt * 2.6;
    if (this.recoil > 0) this.recoil -= dt * 7;
    const d = this.def;

    /* ---- 产阳光 ---- */
    if (d.produce) {
      this.produceT -= dt;
      if (this.produceT <= 0) {
        this.produceT = d.produce;
        g.spawnSunFromPlant(this, d.growAt && !this.grown ? 15 : 25);
      }
      // 阳光菇长大
      if (d.growAt && !this.grown) {
        this.growT -= dt;
        if (this.growT <= 0) {
          this.grown = true;
          this.pop = 0.34;
          g.addParticle(this.x, this.y, 'dust', 5);
        }
      }
    }

    /* ---- 射击 ---- */
    if (d.rate && d.range !== 'near' && d.range !== 'ground' && d.range !== 'squash') {
      let target = null;
      if (d.range === 'any') {
        target = g.nearestZombieAny(this.x);
      } else if (d.range === 'lob' || d.range === 'row' || d.range === 'fume') {
        target = g.nearestZombie(this.row, this.x, d.range === 'lob' ? 900 : 900);
      } else if (d.range === 'short') {
        target = g.nearestZombie(this.row, this.x, CFG.CELL_W * 3);
      } else if (d.range === 'three') {
        target = g.rowHasZombie(this.row, this.x - 10) ||
          g.rowHasZombie(this.row - 1, this.x - 10) ||
          g.rowHasZombie(this.row + 1, this.x - 10);
      }

      if (target) {
        this.fireCd -= dt;
        if (this.fireCd <= 0) {
          this.fireCd = d.rate;
          this.recoil = 1;
          if (d.range === 'three') {
            for (const r of [this.row - 1, this.row, this.row + 1]) {
              if (r >= 0 && r < CFG.ROWS && g.rowHasZombie(r, this.x - 10)) {
                g.firePea(this, r, this.x + 22, rowCenterY(r) - 12);
              }
            }
          } else if (d.range === 'lob') {
            g.fireLob(this, target);
          } else if (d.range === 'any') {
            g.firePea(this, target.row, this.x + 20, this.y - 26);
          } else if (d.range === 'fume') {
            g.fumeCloud(this);
          } else {
            const n = d.burst || 1;
            for (let i = 0; i < n; i++) {
              g.firePea(this, this.row, this.x + 22 + i * 20, this.y - 12, i * 0.13);
            }
          }
          Audio.shoot(this.key);
        }
      } else {
        this.fireCd = Math.min(this.fireCd, 0.25);
      }
    }

    /* ---- 窝瓜：跳起来砸最近的僵尸 ---- */
    if (d.range === 'squash') {
      if (this.smashT > 0) {
        this.smashT -= dt;
        if (this.smashT <= 0) {
          g.burst(this.x, this.y, 'dust', 14);
          g.shake = Math.max(g.shake, 8);
          Audio.boom();
          for (const z of g.zombies) {
            if (z.dead || z.state === 'dying' || z.charmed) continue;
            if (Math.abs(z.animX - this.x) < 62 && Math.abs(rowCenterY(z.row) - this.y) < 110) {
              z.hurt(1800, false);
            }
          }
          this.dead = true;
        }
      } else {
        const z = g.nearestZombie(this.row, this.x - 40, 96);
        if (z) this.smashT = 0.45;
      }
    }

    /* ---- 地刺：踩上去就扎 ---- */
    if (d.range === 'ground') {
      this.spikeCd -= dt;
      if (this.spikeCd <= 0) {
        const z = g.zombieOnCell(this.col, this.row) || g.zombieOnCell(this.col + 1, this.row);
        if (z && !z.charmed) {
          z.hurt(d.dmg, false);
          this.spikeCd = d.rate;
        }
      }
    }

    /* ---- 大嘴花 ---- */
    if (this.key === 'chomper') {
      if (this.chewT > 0) {
        this.chewT -= dt;
      } else {
        const z = g.nearestZombie(this.row, this.x, 132);
        if (z) {
          this.biteT = 0.45;
          this.chewT = d.rate;
          z.eaten();
          g.burst(this.x + 26, this.y - 14, 'purple', 10);
          Audio.chomp();
        }
      }
      if (this.biteT > 0) this.biteT -= dt;
    }

    /* ---- 一次性 ---- */
    if (d.fuse) {
      this.fuse -= dt;
      if (this.fuse <= 0) {
        if (d.freezeAll) g.freezeAll();
        else if (d.wholeRow) g.jalapenoAt(this.row, this.x);
        else if (d.boomR) g.doomAt(this.x, this.y, d.boomR);
        else g.cherryBoom(this.x, this.y);
        this.dead = true;
      }
    }

    /* ---- 土豆雷 ---- */
    if (this.key === 'potatomine') {
      if (!this.armed) {
        this.armT -= dt;
        if (this.armT <= 0) {
          this.armed = true;
          Audio.arm();
        }
      } else {
        const z = g.zombieOnCell(this.col, this.row);
        if (z) {
          g.explodeAt(this.x, this.y, 46, 1800);
          this.dead = true;
        }
      }
    }
  }

  draw(ctx) {
    if (!this.key || !PLANTS[this.key]) return;
    let s = 1;
    if (this.pop > 0) s = 1 + Math.sin(this.pop * 5) * this.pop * 0.35;
    if (this.grown) s *= 1.12;

    let alpha = 1;
    if (this.hpRatio < 0.35 && this.hurtT < 0.12) alpha = 0.75;

    // 屋顶花盆
    if (this.potted) {
      Art.drawPlant(ctx, 'flowerpot', this.x, this.y, { t: this.t, scale: s });
    }
    // 睡莲
    if (this.padded) {
      Art.drawPlant(ctx, 'lilypad', this.x, this.y, { t: this.t, scale: s });
    }
    let dy = 0;
    if (this.smashT > 0) {
      const p = 1 - this.smashT / 0.45;
      dy = -Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.6) * 40;
    }

    const o = {
      t: this.t,
      scale: s * (this.key === 'chomper' ? 0.92 : 1),
      alpha,
      hpRatio: this.hpRatio,
      armed: this.armed,
      recoil: this.recoil,
      chewing: this.chewT > 0,
      bite: this.biteT > 0,
      grown: this.grown,
      fuseRatio: this.def.fuse ? 1 - this.fuse / this.def.fuse : 0,
    };
    Art.drawPlant(ctx, this.key, this.x, this.y + dy, o);

    // 南瓜头外壳罩在植物前层
    if (this.pumpkin) {
      Art.drawPlant(ctx, 'pumpkin', this.x, this.y + dy * 0.4, {
        t: this.t, scale: s * 1.06, hpRatio: Math.max(0, this.pumpkin.hp / this.pumpkin.maxHp), shell: true,
      });
    }

    // 受伤闪红
    if (this.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.4, this.flash);
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 16, 26, 32, 0, 0, 7);
      ctx.fillStyle = '#ff6a4a';
      ctx.fill();
      ctx.restore();
    }

    // 血条（低于 60% 才显示，原版没有，但高难度下很有用）
    if (this.hpRatio < 0.6 && this.hpRatio > 0) {
      const w = 40, x = this.x - w / 2, y = this.y + 36;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = this.hpRatio > 0.3 ? '#7ED321' : '#E24B3A';
      ctx.fillRect(x, y, w * this.hpRatio, 4);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  僵尸                                                               */
/* ------------------------------------------------------------------ */
class Zombie {
  constructor(key, row, x) {
    const d = ZOMBIES[key];
    this.key = key;
    this.visKey = key;
    this.def = d;
    this.row = row;
    this.x = x;
    this.y = rowCenterY(row) + 34;

    this.maxHp = d.hp;
    this.hp = d.hp;
    this.maxShield = d.shieldHp || 0;
    this.shieldHp = this.maxShield;

    this.baseSpeed = d.speed;
    this.slowT = 0;
    this.state = 'walk';
    this.eatTarget = null;
    this.t = Math.random() * 10;
    this.phase = Math.random() * 6.28;
    this.flash = 0;
    this.dyingT = 0;
    this.dead = false;
    this.vaulted = false;
    this.armorStage = this.maxShield > 0 ? 2 : 0;

    this.charmed = false;        // 被魅惑菇策反，替玩家打僵尸
    this.frozenT = 0;            // 寒冰菇 / 黄油的定身
    this.garlicCd = 0;
    this.burnT = 0;
  }

  get speed() {
    return this.baseSpeed * (this.slowT > 0 ? 0.5 : 1);
  }

  hurt(dmg, frozen, pierce) {
    if (this.dead || this.state === 'dying') return;
    if (frozen) this.slowT = 4.0;
    this.flash = 0.32;

    if (this.shieldHp > 0 && !pierce) {
      const absorbed = Math.min(this.shieldHp, dmg);
      this.shieldHp -= absorbed;
      dmg -= absorbed;
      if (this.shieldHp <= 0) {
        this.shieldHp = 0;
        this.armorStage = 0;
        this.visKey = 'normal';
        Audio.armorBreak();
      }
      if (dmg <= 0) return;
    }
    this.hp -= dmg;
    if (this.hp <= 0) this.die();
  }

  eaten() {
    // 被大嘴花吞掉
    this.hp = 0;
    this.die(true);
  }

  die(instant) {
    if (this.dead) return;
    this.dead = true;
    this.state = 'dying';
    this.dyingT = instant ? 0.99 : 0;
    Game.addParticle(this.x, this.y - 40, 'head', 1);
    Audio.zombieDie();
  }

  update(dt, g) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt * 2.6;

    if (this.state === 'dying') {
      this.dyingT += dt;
      return;
    }
    if (this.slowT > 0) this.slowT -= dt;
    if (this.garlicCd > 0) this.garlicCd -= dt;

    /* 火焰灼烧 */
    if (this.burnT > 0) {
      this.burnT -= dt;
      this.hp -= 30 * dt;
      if (Math.random() < dt * 5) Game.addParticle(this.x, this.y - 50, 'fire', 1);
      if (this.hp <= 0) { this.die(); return; }
    }

    /* 定身（寒冰菇冻结 / 黄油） */
    if (this.frozenT > 0) {
      this.frozenT -= dt;
      return;
    }

    /* 被策反：转身朝右，咬同类 */
    if (this.charmed) {
      let foe = null, bd = 34;
      for (const z of g.zombies) {
        if (z === this || z.dead || z.state === 'dying' || z.charmed || z.row !== this.row) continue;
        const d = z.animX - this.x;
        if (d > -26 && d < bd) { bd = d; foe = z; }
      }
      if (foe) {
        this.state = 'eat';
        foe.hurt(100 * dt, false);
        if (Math.random() < dt * 1.2) Audio.chomp();
      } else {
        this.state = 'walk';
        this.x += this.speed * dt;
        if (this.x > CFG.W + 90) this.dead = true;
      }
      return;
    }

    /* 撑杆跳 */
    if (this.def.vault && !this.vaulted) {
      const col = colAt(this.x - 20);
      if (col >= 0 && col < CFG.COLS) {
        const p = g.grid[this.row][col];
        if (p && !p.dead && p.blocking) {
          this.vaulted = true;
          this.jumpT = 0.55;
          this.jumpFrom = this.x;
          Audio.vault();
        }
      }
    }
    if (this.jumpT > 0) {
      this.jumpT -= dt;
      this.jumpX = this.jumpFrom - (0.55 - this.jumpT) * 190;
      return;
    }

    /* 找可啃的植物 */
    const frontX = this.x - 18;
    let target = null;
    const col = colAt(frontX);
    if (col >= 0 && col < CFG.COLS) {
      const p = g.grid[this.row][col];
      if (p && !p.dead && p.blocking) target = p;
    }

    if (target && target.key === 'hypnoshroom') {
      // 魅惑菇：吃下去就替玩家作战
      target.hp = 0;
      target.dead = true;
      this.charmed = true;
      this.state = 'walk';
      this.eatTarget = null;
      g.burst(target.x, target.y - 14, 'purple', 14);
      if (Audio.hypno) Audio.hypno();
      return;
    }
    if (target && target.key === 'garlic' && this.garlicCd <= 0) {
      // 大蒜：啃一口就换到相邻行
      target.hurt(70);
      this.garlicCd = 1.8;
      this.x += 16;
      const rows = [this.row - 1, this.row + 1].filter(r => r >= 0 && r < CFG.ROWS);
      if (rows.length) {
        this.row = rows[Math.floor(Math.random() * rows.length)];
        this.y = rowCenterY(this.row) + 34;
      }
      g.burst(this.x, this.y - 30, 'leaf', 6);
      return;
    }

    if (target) {
      if (this.state !== 'eat') {
        this.state = 'eat';
        this.eatTarget = target;
      }
      // 原版：僵尸 DPS 100
      this.eatTarget.hurt(100 * dt);
      this.t += dt * 0.8;
      if (this.eatTarget.dead) {
        this.state = 'walk';
        this.eatTarget = null;
      }
      if (Math.random() < dt * 1.6) Audio.chomp();
    } else {
      if (this.state === 'eat') this.state = 'walk';
      this.x -= this.speed * dt;
    }
  }

  get animX() {
    if (this.jumpT > 0) return this.jumpX;
    return this.x;
  }

  draw(ctx) {
    const t = this.t;
    const eating = this.state === 'eat';
    const o = {
      t,
      phase: this.phase,
      walk: eating ? 0.15 : 1,
      headTilt: eating ? Math.sin(t * 9) * 0.14 : -0.05,
      flash: this.flash,
      frozen: this.slowT > 0 || this.frozenT > 0,
      charmed: this.charmed,
      alpha: 1,
    };

    let dy = 0;
    if (this.jumpT > 0) {
      const p = 1 - this.jumpT / 0.55;
      dy = -Math.sin(p * Math.PI) * 52;
    }

    if (this.state === 'dying') {
      const p = Math.min(1, this.dyingT / 0.9);
      o.alpha = 1 - p;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(-p * 1.1);
      ctx.translate(-this.x, -this.y);
      Art.drawZombie(ctx, this.visKey, this.x, this.y + p * 8, o);
      ctx.restore();
      return;
    }

    ctx.save();
    if (this.charmed) {
      // 朝右走：水平翻过来
      ctx.translate(this.x, 0);
      ctx.scale(-1, 1);
      ctx.translate(-this.x, 0);
    }
    if (this.slowT > 0) {
      ctx.shadowColor = 'rgba(120,220,255,0.75)';
      ctx.shadowBlur = 12;
    }
    Art.drawZombie(ctx, this.visKey, this.animX, this.y + dy, o);
    ctx.restore();

    // 血条
    const ratio = this.hp / this.maxHp;
    if (ratio < 1) {
      const w = 44, x = this.x - w / 2, y = this.y - 108;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = ratio > 0.5 ? '#8FD440' : ratio > 0.22 ? '#F0C040' : '#E24B3A';
      ctx.fillRect(x, y, w * ratio, 4);
      if (this.maxShield > 0) {
        ctx.fillStyle = 'rgba(120,180,255,0.85)';
        ctx.fillRect(x, y - 4, w * (this.shieldHp / this.maxShield), 3);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/*  豌豆弹                                                             */
/* ------------------------------------------------------------------ */
class Projectile {
  constructor(x, y, row, dmg, frozen, delay) {
    this.x = x;
    this.y = y;
    this.row = row;
    this.dmg = dmg;
    this.frozen = !!frozen;
    this.delay = delay || 0;
    this.dead = false;
    this.t = 0;
  }

  update(dt, g) {
    this.t += dt;
    if (this.delay > 0) {
      this.delay -= dt;
      return;
    }
    this.x += CFG.PEA_SPEED * dt;
    if (this.x > CFG.W + 30) {
      this.dead = true;
      return;
    }
    // 穿过火炬树桩 → 火豌豆，伤害翻倍
    if (!this.fire) {
      const col = colAt(this.x);
      if (col >= 0 && col < CFG.COLS) {
        const p = g.grid[this.row][col];
        if (p && !p.dead && p.key === 'torchwood') {
          this.fire = true;
          this.dmg *= 2;
          g.burst(this.x, this.y, 'fire', 4);
        }
      }
    }
    const z = g.zombieHitByPea(this.row, this.x);
    if (z) {
      z.hurt(this.dmg, this.frozen);
      g.burst(this.x, this.y, this.fire ? 'fire' : this.frozen ? 'ice' : 'pea', 5);
      if (this.fire) z.burnT = 1.6;
      this.dead = true;
      Audio.hit();
    }
  }

  draw(ctx) {
    if (this.delay > 0) return;
    Art.drawPea(ctx, this.x, this.y, this.frozen, this.fire);
  }
}

/* ------------------------------------------------------------------ */
/*  投手弹药（抛物线）                                                  */
/* ------------------------------------------------------------------ */
class LobShot {
  constructor(x0, y0, tx, ty, row, dmg, opts = {}) {
    this.x = x0;
    this.y = y0;
    this.x0 = x0;
    this.y0 = y0;
    this.tx = tx;
    this.ty = ty;
    this.row = row;
    this.dmg = dmg;
    this.splash = !!opts.splash;
    this.butter = !!opts.butter;
    this.kind = opts.kind || 'cabbage';
    this.p = 0;
    this.dur = opts.dur || 0.85;
    this.dead = false;
    this.t = 0;
    this.arc = opts.arc || 96;
  }

  update(dt, g) {
    this.t += dt;
    this.p += dt / this.dur;
    const p = Math.min(1, this.p);
    this.x = this.x0 + (this.tx - this.x0) * p;
    this.y = this.y0 + (this.ty - this.y0) * p - Math.sin(p * Math.PI) * this.arc;
    if (this.p < 1) return;

    // 落地
    this.dead = true;
    g.burst(this.x, this.y, this.butter ? 'dust' : 'pea', 7);
    Audio.hit();
    let hit = null;
    for (const z of g.zombies) {
      if (z.dead || z.state === 'dying' || z.charmed) continue;
      if (Math.abs(z.animX - this.x) < 30 && Math.abs(z.row - this.row) <= (this.splash ? 1 : 0)) {
        if (!hit || Math.abs(z.animX - this.x) < Math.abs(hit.animX - this.x)) hit = z;
      }
    }
    if (hit) {
      hit.hurt(this.dmg, false);
      if (this.butter) hit.frozenT = Math.max(hit.frozenT, 4.0);
    }
    if (this.splash) {
      for (const z of g.zombies) {
        if (z === hit || z.dead || z.state === 'dying' || z.charmed) continue;
        if (Math.abs(z.animX - this.x) < 52 && Math.abs(z.row - this.row) <= 1) {
          z.hurt(this.dmg * 0.5, false);
        }
      }
    }
  }

  draw(ctx) {
    const r = this.kind === 'melon' ? 11 : this.kind === 'butter' ? 7 : 8;
    Art.ell(ctx, this.x, this.y, r, r * 0.9);
    if (this.kind === 'melon') {
      Art.ls(ctx, Art.radial(ctx, this.x, this.y, 1, r, '#7FD44A', '#2E6B18'), 1.6);
      ctx.save();
      ctx.strokeStyle = 'rgba(30,80,20,0.55)';
      ctx.lineWidth = 1.6;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, r - 2, -0.8 + i * 0.6, -0.1 + i * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.kind === 'butter') {
      Art.ls(ctx, Art.grad(ctx, this.x - r, this.y, this.x + r, this.y, '#FFF0B0', '#E8C050'), 1.4);
    } else {
      Art.ls(ctx, Art.radial(ctx, this.x - 2, this.y - 2, 1, r, '#C8EC90', '#5E9A2E'), 1.4);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  阳光                                                               */
/* ------------------------------------------------------------------ */
class Sun {
  constructor(x, y, targetY, value, fromSky) {
    this.x = x;
    this.y = y;
    this.targetY = targetY;
    this.value = value;
    this.fromSky = fromSky;
    this.dead = false;
    this.t = Math.random() * 6;
    this.life = CFG.SUN_LIFE;
    this.state = 'fall';
    this.r = 20;
    this.vx = fromSky ? 0 : (Math.random() - 0.5) * 26;
    this.collectT = 0;
  }

  update(dt, g) {
    this.t += dt;
    if (this.state === 'fall') {
      this.y += CFG.SUN_FALL_SPEED * dt;
      this.x += this.vx * dt;
      if (this.y >= this.targetY) {
        this.y = this.targetY;
        this.state = 'idle';
      }
    } else if (this.state === 'idle') {
      this.life -= dt;
      if (this.life <= 0) this.dead = true;
    } else if (this.state === 'collect') {
      this.collectT += dt;
      const p = Math.min(1, this.collectT / 0.42);
      const tx = 64, ty = 46;
      this.x += (tx - this.x) * Math.min(1, p * 0.45);
      this.y += (ty - this.y) * Math.min(1, p * 0.45);
      if (p >= 1) this.dead = true;
    }
  }

  hitTest(mx, my) {
    const dx = mx - this.x, dy = my - this.y;
    return dx * dx + dy * dy < 30 * 30;
  }

  draw(ctx) {
    const fade = this.state === 'idle' && this.life < 2 ? this.life / 2 : 1;
    Art.drawSun(ctx, this.x, this.y, this.state === 'collect' ? this.r * (1 - this.collectT) : this.r, this.t, { alpha: Math.max(0, fade) });
  }
}

/* ------------------------------------------------------------------ */
/*  粒子                                                               */
/* ------------------------------------------------------------------ */
class Particle {
  constructor(x, y, kind, n) {
    this.items = [];
    this.dead = false;
    this.life = 0.55;
    this.age = 0;
    this.kind = kind;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 140;
      this.items.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: 2 + Math.random() * 3.4,
        rot: Math.random() * 6,
      });
    }
  }

  update(dt) {
    this.age += dt;
    for (const p of this.items) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.vx *= 0.96;
    }
    if (this.age > this.life) this.dead = true;
  }

  draw(ctx) {
    const a = Math.max(0, 1 - this.age / this.life);
    ctx.save();
    ctx.globalAlpha = a;
    const colors = {
      pea: '#8FD440', ice: '#A8E8FA', purple: '#B85AA0',
      leaf: '#5FA827', head: '#9BB87A', fire: '#FF8A3C', dust: '#C8B090',
    };
    ctx.fillStyle = colors[this.kind] || '#fff';
    for (const p of this.items) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
}
